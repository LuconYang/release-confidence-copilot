import test from 'node:test';
import assert from 'node:assert/strict';
import { listPolicyPresets, resolvePolicy } from '../src/core/policy.js';
import {
  buildEnrichedDescriptionAdf,
  buildRemediationCommentAdf,
  computeGovernanceLabels,
  computeSnapshotTrend,
  evaluateIssueReadiness,
  extractPlainTextFromDescription,
  extractProjectKeyFromIssueKey,
  isHighPriorityName,
  mergeSnapshots,
  normalizeIssueKey,
  normalizeMaxResults,
  normalizeProjectKey,
  summarizeProjectReadiness
} from '../src/core/readiness.js';

const FIXED_NOW = new Date('2026-12-05T12:00:00.000Z');

function buildAdf(text) {
  return {
    type: 'doc',
    version: 1,
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text }]
      }
    ]
  };
}

test('normalizeIssueKey, normalizeProjectKey, and extractProjectKeyFromIssueKey validate inputs', () => {
  assert.equal(normalizeIssueKey(' proj-42 '), 'PROJ-42');
  assert.equal(normalizeProjectKey(' eng_1 '), 'ENG_1');
  assert.equal(extractProjectKeyFromIssueKey('plat-1'), 'PLAT');
  assert.throws(() => normalizeIssueKey('invalid key'));
  assert.throws(() => normalizeIssueKey('PROJ-1; DROP TABLE'));
  assert.throws(() => normalizeProjectKey('123'));
  assert.equal(normalizeMaxResults(undefined), 10);
  assert.equal(normalizeMaxResults(999), 25);
  assert.equal(normalizeMaxResults(0), 1);
});

test('isHighPriorityName supports both English and localized Chinese Jira priorities', () => {
  assert.equal(isHighPriorityName('Highest'), true);
  assert.equal(isHighPriorityName('Critical'), true);
  assert.equal(isHighPriorityName('P0'), true);
  assert.equal(isHighPriorityName('严重'), true);
  assert.equal(isHighPriorityName('最高'), true);
  assert.equal(isHighPriorityName('高'), true);
  assert.equal(isHighPriorityName('Medium'), false);
  assert.equal(isHighPriorityName('Low'), false);
});

test('resolvePolicy returns valid presets and safely falls back to standard', () => {
  assert.equal(listPolicyPresets().length, 3);
  assert.equal(resolvePolicy('strict').requireLinkedDocs, true);
  assert.equal(resolvePolicy('rapid').requireFixVersion, false);
  assert.equal(resolvePolicy('unknown-preset').id, 'standard');
  assert.equal(resolvePolicy(null).id, 'standard');
});

test('extractPlainTextFromDescription handles ADF documents and empty values', () => {
  assert.equal(extractPlainTextFromDescription(null), '');
  assert.equal(
    extractPlainTextFromDescription(buildAdf('Acceptance criteria: verify rollback plan.')),
    'Acceptance criteria: verify rollback plan.'
  );
});

test('evaluateIssueReadiness returns READY for a well-governed issue with connected docs', () => {
  const issue = {
    key: 'REL-101',
    fields: {
      summary: 'Ship checkout telemetry v2',
      status: { name: 'In Review', statusCategory: { key: 'indeterminate' } },
      priority: { name: 'Medium' },
      issuetype: { name: 'Story' },
      assignee: { displayName: 'Alex Chen' },
      description: buildAdf(
        'Scope: add structured latency metrics. Verification: unit tests and staging QA passed; rollback via feature flag.'
      ),
      labels: ['release-2.4'],
      fixVersions: [{ name: 'v2.4.0' }],
      issuelinks: [],
      subtasks: [{ key: 'REL-102', fields: { status: { name: 'Done', statusCategory: { key: 'done' } } } }],
      comment: { total: 3 },
      updated: '2026-12-04T10:00:00.000Z'
    }
  };

  const contextDocs = {
    confluenceAvailable: true,
    links: [{ title: 'PR #42', url: 'https://github.com/org/repo/pull/42', kind: 'Code / PR' }],
    confluencePages: [{ id: '123', title: 'Checkout Telemetry Runbook', space: 'ENG', url: '/wiki/spaces/ENG/pages/123' }],
    totalDocsCount: 2
  };

  const report = evaluateIssueReadiness(issue, FIXED_NOW, { policy: 'strict', contextDocs });
  assert.equal(report.score, 100);
  assert.equal(report.verdict, 'READY');
  assert.equal(report.recommendedLabel, 'release-ready');
  assert.equal(report.signals.length, 0);
  assert.ok(report.passedChecks.some((c) => c.includes('2 Confluence/PR')));
});

test('evaluateIssueReadiness flags Chinese localized high priority and strict missing docs', () => {
  const issue = {
    key: 'PLAT-33505',
    fields: {
      summary: 'Notifications upgrade',
      status: { name: '待办', statusCategory: { key: 'new' } },
      priority: { name: '严重' },
      issuetype: { name: 'Story' },
      assignee: { displayName: 'Alana Grant' },
      description: buildAdf('Upgrade platform notification fanout service across regions with zero downtime migration steps.'),
      labels: [],
      fixVersions: [{ name: 'v3.0' }],
      issuelinks: [],
      subtasks: [],
      comment: { total: 0 },
      updated: '2026-12-04T10:00:00.000Z'
    }
  };

  const emptyDocs = { confluenceAvailable: true, links: [], confluencePages: [], totalDocsCount: 0 };
  const report = evaluateIssueReadiness(issue, FIXED_NOW, { policy: 'strict', contextDocs: emptyDocs });
  assert.ok(report.signals.some((s) => s.id === 'high-priority-not-started'));
  assert.ok(report.signals.some((s) => s.id === 'missing-linked-docs'));
  assert.equal(report.verdict, 'CAUTION');
});

test('evaluateIssueReadiness flags BLOCKED when an open blocker link exists', () => {
  const issue = {
    key: 'REL-202',
    fields: {
      summary: 'Migrate auth tokens',
      status: { name: 'To Do', statusCategory: { key: 'new' } },
      priority: { name: 'Highest' },
      issuetype: { name: 'Task' },
      assignee: null,
      description: buildAdf('Short note'),
      labels: [],
      fixVersions: [],
      issuelinks: [
        {
          type: { inward: 'is blocked by' },
          inwardIssue: {
            key: 'SEC-9',
            fields: {
              summary: 'Rotate signing key',
              status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } }
            }
          }
        }
      ],
      subtasks: [{ key: 'REL-203', fields: { status: { name: 'To Do', statusCategory: { key: 'new' } } } }],
      comment: { total: 0 },
      updated: '2026-11-01T10:00:00.000Z'
    }
  };

  const report = evaluateIssueReadiness(issue, FIXED_NOW);
  assert.equal(report.verdict, 'BLOCKED');
  assert.equal(report.recommendedLabel, 'release-blocked');
  assert.ok(report.score < 50);
  assert.deepEqual(report.metadata.openBlockerKeys, ['SEC-9']);
  assert.ok(report.signals.some((s) => s.id === 'open-blockers'));
  assert.ok(report.signals.some((s) => s.id === 'missing-assignee'));
  assert.ok(report.signals.some((s) => s.id === 'stale-issue'));
});

test('computeGovernanceLabels replaces only release-* gate labels and stays idempotent', () => {
  const first = computeGovernanceLabels(['payments', 'backend', 'release-blocked'], 'CAUTION');
  assert.equal(first.changed, true);
  assert.equal(first.appliedLabel, 'release-caution');
  assert.deepEqual(first.nextLabels, ['payments', 'backend', 'release-caution']);

  const second = computeGovernanceLabels(first.nextLabels, 'CAUTION');
  assert.equal(second.changed, false);
  assert.deepEqual(second.nextLabels, ['payments', 'backend', 'release-caution']);
});

test('buildRemediationCommentAdf renders bullet list for risky issues and clean stamp for ready issues', () => {
  const riskyAdf = buildRemediationCommentAdf({
    issueKey: 'PLAT-1',
    score: 65,
    verdict: 'CAUTION',
    policy: { id: 'standard', name: 'Standard Engineering' },
    metadata: { status: 'To Do', priority: 'Medium', assignee: 'Mitch Davis' },
    signals: [
      {
        id: 'thin-description',
        severity: 'medium',
        title: 'Release context missing in description',
        detail: 'Description has 0 characters.',
        recommendation: 'Add scope and rollback notes.'
      }
    ],
    evaluatedAt: '2026-12-05T12:00:00.000Z'
  });

  assert.equal(riskyAdf.type, 'doc');
  assert.ok(riskyAdf.content.some((node) => node.type === 'bulletList'));

  const readyAdf = buildRemediationCommentAdf({
    issueKey: 'PLAT-2',
    score: 100,
    verdict: 'READY',
    policy: { id: 'standard', name: 'Standard Engineering' },
    metadata: { status: 'In Review', priority: 'Low', assignee: 'Sam' },
    signals: [],
    evaluatedAt: '2026-12-05T12:00:00.000Z'
  });

  assert.equal(readyAdf.type, 'doc');
  assert.equal(readyAdf.content.some((node) => node.type === 'bulletList'), false);
});

test('computeSnapshotTrend detects BASELINE, IMPROVING, and DECLINING trends', () => {
  assert.equal(computeSnapshotTrend([]).direction, 'NONE');
  assert.equal(
    computeSnapshotTrend([{ capturedAt: 't1', averageScore: 60, breakdown: { READY: 2, CAUTION: 3, BLOCKED: 1 } }]).direction,
    'BASELINE'
  );

  const improving = computeSnapshotTrend([
    { capturedAt: 't1', averageScore: 60, breakdown: { READY: 2, CAUTION: 3, BLOCKED: 2 } },
    { capturedAt: 't2', averageScore: 74, breakdown: { READY: 4, CAUTION: 2, BLOCKED: 0 } }
  ]);
  assert.equal(improving.direction, 'IMPROVING');
  assert.equal(improving.scoreDelta, 14);
  assert.equal(improving.blockedDelta, -2);

  const declining = computeSnapshotTrend([
    { capturedAt: 't1', averageScore: 82, breakdown: { READY: 8, CAUTION: 2, BLOCKED: 0 } },
    { capturedAt: 't2', averageScore: 70, breakdown: { READY: 5, CAUTION: 4, BLOCKED: 1 } }
  ]);
  assert.equal(declining.direction, 'DECLINING');
  assert.equal(declining.scoreDelta, -12);
  assert.equal(declining.blockedDelta, 1);
});

test('summarizeProjectReadiness aggregates metrics, counts, and sorts lowest scores first', () => {
  const ready = {
    issueKey: 'APP-1',
    score: 95,
    verdict: 'READY',
    recommendedLabel: 'release-ready',
    metadata: {
      summary: 'Clean item',
      status: 'In Review',
      priority: 'Low',
      assignee: 'Sam',
      fixVersions: ['v1.0'],
      labels: [],
      openBlockerKeys: []
    },
    signals: []
  };
  const blocked = {
    issueKey: 'APP-2',
    score: 30,
    verdict: 'BLOCKED',
    recommendedLabel: 'release-blocked',
    metadata: {
      summary: 'Risky item',
      status: 'To Do',
      priority: 'High',
      assignee: 'Unassigned',
      fixVersions: [],
      labels: [],
      openBlockerKeys: ['SEC-1']
    },
    signals: [{ title: 'Unresolved blocking dependencies' }]
  };

  const summary = summarizeProjectReadiness('APP', [ready, blocked], 'strict');
  assert.equal(summary.projectKey, 'APP');
  assert.equal(summary.policy.id, 'strict');
  assert.equal(summary.totalScanned, 2);
  assert.equal(summary.averageScore, 63);
  assert.equal(summary.verdict, 'BLOCKED');
  assert.deepEqual(summary.breakdown, { READY: 1, CAUTION: 0, BLOCKED: 1 });
  assert.equal(summary.metrics.assignedPct, 50);
  assert.equal(summary.metrics.fixVersionPct, 50);
  assert.equal(summary.metrics.totalBlockers, 1);
  assert.equal(summary.metrics.commonSignals[0].title, 'Unresolved blocking dependencies');
  assert.equal(summary.topRisks[0].issueKey, 'APP-2');
  assert.equal(summary.issues.length, 2);
});

test('mergeSnapshots deduplicates, sorts chronologically, prefers primary, and respects limit', () => {
  const kvsSnaps = [
    { id: 's1', capturedAt: '2026-12-05T10:00:00.000Z', averageScore: 60 },
    { id: 's2', capturedAt: '2026-12-05T11:00:00.000Z', averageScore: 65 }
  ];
  const propSnaps = [
    { id: 's2', capturedAt: '2026-12-05T11:00:00.000Z', averageScore: 70 },
    { id: 's3', capturedAt: '2026-12-05T12:00:00.000Z', averageScore: 80 }
  ];

  const merged = mergeSnapshots(propSnaps, kvsSnaps, 2);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 's2');
  assert.equal(merged[0].averageScore, 70);
  assert.equal(merged[1].id, 's3');
});

test('buildEnrichedDescriptionAdf appends verification & rollback block idempotently and improves score to READY', () => {
  const issue = {
    key: 'REL-2',
    fields: {
      summary: 'Rotate production signing keys for checkout API',
      status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
      priority: { name: 'High' },
      issuetype: { name: 'Task' },
      assignee: { displayName: 'Heron Bai' },
      description: buildAdf('Rotate RS256 checkout signing keys'),
      labels: [],
      fixVersions: [],
      issuelinks: [],
      subtasks: [],
      comment: { total: 0 },
      updated: '2026-12-05T10:00:00.000Z'
    }
  };
  const contextDocs = {
    confluenceAvailable: true,
    links: [{ title: 'Checkout Platform v2.4 -- Release Runbook & Rollback Guide', url: 'https://example.atlassian.net/wiki/1', kind: 'Confluence' }],
    confluencePages: [],
    totalDocsCount: 1
  };

  const before = evaluateIssueReadiness(issue, FIXED_NOW, { contextDocs });
  assert.equal(before.score, 75);
  assert.equal(before.verdict, 'CAUTION');

  const first = buildEnrichedDescriptionAdf(issue.fields.description, before);
  assert.equal(first.appended, true);
  assert.ok(extractPlainTextFromDescription(first.adf).includes('Checkout Platform v2.4 -- Release Runbook & Rollback Guide'));

  const updatedIssue = { ...issue, fields: { ...issue.fields, description: first.adf } };
  const after = evaluateIssueReadiness(updatedIssue, FIXED_NOW, { contextDocs });
  assert.equal(after.score, 90);
  assert.equal(after.verdict, 'READY');

  const second = buildEnrichedDescriptionAdf(first.adf, after);
  assert.equal(second.appended, false);
});
