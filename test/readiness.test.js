import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateIssueReadiness,
  extractPlainTextFromDescription,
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

test('normalizeIssueKey and normalizeProjectKey validate and uppercase inputs', () => {
  assert.equal(normalizeIssueKey(' proj-42 '), 'PROJ-42');
  assert.equal(normalizeProjectKey(' eng_1 '), 'ENG_1');
  assert.throws(() => normalizeIssueKey('invalid key'));
  assert.throws(() => normalizeIssueKey('PROJ-1; DROP TABLE'));
  assert.throws(() => normalizeProjectKey('123'));
  assert.equal(normalizeMaxResults(undefined), 10);
  assert.equal(normalizeMaxResults(999), 25);
  assert.equal(normalizeMaxResults(0), 1);
});

test('extractPlainTextFromDescription handles ADF documents and empty values', () => {
  assert.equal(extractPlainTextFromDescription(null), '');
  assert.equal(
    extractPlainTextFromDescription(buildAdf('Acceptance criteria: verify rollback plan.')),
    'Acceptance criteria: verify rollback plan.'
  );
});

test('evaluateIssueReadiness returns READY for a well-governed issue', () => {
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

  const report = evaluateIssueReadiness(issue, FIXED_NOW);
  assert.equal(report.score, 100);
  assert.equal(report.verdict, 'READY');
  assert.equal(report.signals.length, 0);
  assert.equal(report.metadata.assignee, 'Alex Chen');
  assert.equal(report.metadata.subtaskSummary, '1/1 done');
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
            fields: { summary: 'Rotate signing key', status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } } }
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
  assert.ok(report.score < 50);
  assert.deepEqual(report.metadata.openBlockerKeys, ['SEC-9']);
  assert.ok(report.signals.some((s) => s.id === 'open-blockers'));
  assert.ok(report.signals.some((s) => s.id === 'missing-assignee'));
  assert.ok(report.signals.some((s) => s.id === 'stale-issue'));
});

test('summarizeProjectReadiness aggregates counts and sorts lowest scores first', () => {
  const ready = {
    issueKey: 'APP-1',
    score: 95,
    verdict: 'READY',
    metadata: { summary: 'Clean item', status: 'In Review', priority: 'Low', assignee: 'Sam' },
    signals: []
  };
  const blocked = {
    issueKey: 'APP-2',
    score: 30,
    verdict: 'BLOCKED',
    metadata: { summary: 'Risky item', status: 'To Do', priority: 'High', assignee: 'Unassigned' },
    signals: [{ title: 'Unresolved blocking dependencies' }]
  };

  const summary = summarizeProjectReadiness('APP', [ready, blocked]);
  assert.equal(summary.projectKey, 'APP');
  assert.equal(summary.totalScanned, 2);
  assert.equal(summary.averageScore, 63);
  assert.equal(summary.verdict, 'BLOCKED');
  assert.deepEqual(summary.breakdown, { READY: 1, CAUTION: 0, BLOCKED: 1 });
  assert.equal(summary.topRisks[0].issueKey, 'APP-2');
});
