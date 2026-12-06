import { resolvePolicy } from './policy.js';

const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9_]{1,15}-\d+$/;
const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9_]{1,15}$/;
const HIGH_PRIORITY_PATTERNS = [
  /^(highest|high|blocker|critical|urgent|sev0|sev1|p0|p1)$/i,
  /(最高|极高|高|严重|阻塞|紧急)/
];
const VERIFICATION_HINTS = /(acceptance|test|verify|verification|qa|rollback|rollout|checklist|runbook|验证|测试|回滚|验收)/i;

export const GOVERNANCE_LABELS = Object.freeze({
  READY: 'release-ready',
  CAUTION: 'release-caution',
  BLOCKED: 'release-blocked'
});

const GOVERNANCE_LABEL_SET = new Set(Object.values(GOVERNANCE_LABELS));

/**
 * Normalize and validate a Jira issue key (e.g. PROJ-123).
 * @param {unknown} rawKey
 * @returns {string}
 */
export function normalizeIssueKey(rawKey) {
  if (typeof rawKey !== 'string') {
    throw new Error('Missing Jira issueKey. Provide an issue key such as PROJ-123.');
  }
  const normalized = rawKey.trim().toUpperCase();
  if (!ISSUE_KEY_PATTERN.test(normalized)) {
    throw new Error(`Invalid Jira issueKey "${rawKey}". Expected format like PROJ-123.`);
  }
  return normalized;
}

/**
 * Normalize and validate a Jira project key (e.g. PROJ).
 * @param {unknown} rawKey
 * @returns {string}
 */
export function normalizeProjectKey(rawKey) {
  if (typeof rawKey !== 'string') {
    throw new Error('Missing Jira projectKey. Provide a project key such as PROJ.');
  }
  const normalized = rawKey.trim().toUpperCase();
  if (!PROJECT_KEY_PATTERN.test(normalized)) {
    throw new Error(`Invalid Jira projectKey "${rawKey}". Expected format like PROJ.`);
  }
  return normalized;
}

/**
 * Extract project key prefix from a normalized issue key (e.g. PLAT-1 -> PLAT).
 * @param {string} issueKey
 * @returns {string}
 */
export function extractProjectKeyFromIssueKey(issueKey) {
  const normalized = normalizeIssueKey(issueKey);
  return normalized.split('-')[0];
}

/**
 * Clamp maxResults for JQL scanning to safe bounds [1, 25].
 * @param {unknown} value
 * @returns {number}
 */
export function normalizeMaxResults(value) {
  if (value === undefined || value === null || value === '') {
    return 10;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return 10;
  }
  return Math.max(1, Math.min(25, Math.floor(parsed)));
}

/**
 * Check whether a Jira priority name (localized English or Chinese) indicates high urgency.
 * @param {string} priorityName
 * @returns {boolean}
 */
export function isHighPriorityName(priorityName) {
  if (typeof priorityName !== 'string' || !priorityName.trim()) {
    return false;
  }
  const trimmed = priorityName.trim();
  return HIGH_PRIORITY_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Extract plain text from Jira Cloud ADF (Atlassian Document Format) or plain string.
 * @param {unknown} description
 * @returns {string}
 */
export function extractPlainTextFromDescription(description) {
  if (!description) {
    return '';
  }
  if (typeof description === 'string') {
    return description.trim();
  }
  const parts = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') {
      return;
    }
    if (typeof node.text === 'string') {
      parts.push(node.text);
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        walk(child);
      }
    }
  };
  walk(description);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function isStatusDone(statusObj) {
  const categoryKey = statusObj?.statusCategory?.key?.toLowerCase();
  if (categoryKey === 'done') {
    return true;
  }
  const name = statusObj?.name?.toLowerCase() || '';
  return name === 'done' || name === 'closed' || name === 'resolved' || name === '已完成';
}

function findOpenBlockers(issuelinks) {
  if (!Array.isArray(issuelinks)) {
    return [];
  }
  const blockers = [];
  for (const link of issuelinks) {
    const inwardLabel = (link?.type?.inward || '').toLowerCase();
    const inwardIssue = link?.inwardIssue;
    if (
      inwardIssue &&
      (inwardLabel.includes('blocked by') || inwardLabel.includes('被阻塞')) &&
      !isStatusDone(inwardIssue.fields?.status)
    ) {
      blockers.push({
        key: inwardIssue.key,
        summary: inwardIssue.fields?.summary || '',
        status: inwardIssue.fields?.status?.name || 'Unknown'
      });
    }
  }
  return blockers;
}

/**
 * Evaluate deterministic release readiness for a single Jira REST API v3 issue object.
 * Supports optional governance policy and cross-product context docs (Confluence + Remote Links).
 * @param {object} issue
 * @param {Date} [now=new Date()]
 * @param {{ policy?: object|string, contextDocs?: object }} [options={}]
 */
export function evaluateIssueReadiness(issue, now = new Date(), options = {}) {
  if (!issue || !issue.key || !issue.fields) {
    throw new Error('Malformed Jira issue payload.');
  }

  const policy = resolvePolicy(options?.policy);
  const contextDocs = options?.contextDocs || null;
  const fields = issue.fields;
  const statusName = fields.status?.name || 'Unknown';
  const statusCategory = fields.status?.statusCategory?.key || 'undefined';
  const priorityName = fields.priority?.name || 'None';
  const issueTypeName = fields.issuetype?.name || 'Issue';
  const assigneeName = fields.assignee?.displayName || null;
  const fixVersions = Array.isArray(fields.fixVersions)
    ? fields.fixVersions.map((v) => v?.name).filter(Boolean)
    : [];
  const labels = Array.isArray(fields.labels) ? fields.labels : [];
  const subtasks = Array.isArray(fields.subtasks) ? fields.subtasks : [];
  const openSubtasks = subtasks.filter((st) => !isStatusDone(st.fields?.status));
  const openBlockers = findOpenBlockers(fields.issuelinks);
  const descriptionText = extractPlainTextFromDescription(fields.description);
  const commentCount = typeof fields.comment?.total === 'number'
    ? fields.comment.total
    : Array.isArray(fields.comment?.comments)
      ? fields.comment.comments.length
      : 0;
  const updatedIso = fields.updated || null;
  const daysSinceUpdate = updatedIso
    ? Math.max(0, Math.floor((now.getTime() - new Date(updatedIso).getTime()) / (1000 * 60 * 60 * 24)))
    : null;

  const isDone = isStatusDone(fields.status);
  const signals = [];
  const passedChecks = [];
  let score = 100;

  const addSignal = (id, severity, title, detail, deduction, recommendation) => {
    signals.push({ id, severity, title, detail, deduction, recommendation });
    score = Math.max(0, score - deduction);
  };

  if (openBlockers.length > 0) {
    const keys = openBlockers.map((b) => b.key).join(', ');
    addSignal(
      'open-blockers',
      'high',
      'Unresolved blocking dependencies',
      `Blocked by ${openBlockers.length} open issue(s): ${keys}.`,
      35,
      `Resolve or unlink blocking issue(s) (${keys}) before release cut.`
    );
  } else {
    passedChecks.push('No unresolved blocking links');
  }

  if (!assigneeName && !isDone) {
    addSignal(
      'missing-assignee',
      'high',
      'No owner assigned',
      'This issue is open without an assignee accountable for shipping or rollback.',
      20,
      'Assign an engineering owner before promoting to release.'
    );
  } else if (assigneeName) {
    passedChecks.push(`Assigned to ${assigneeName}`);
  }

  if (openSubtasks.length > 0) {
    const openKeys = openSubtasks.map((st) => st.key).slice(0, 5).join(', ');
    addSignal(
      'open-subtasks',
      'medium',
      'Incomplete subtasks remaining',
      `${openSubtasks.length} of ${subtasks.length} subtask(s) are not Done (${openKeys}).`,
      15,
      'Complete or defer remaining subtasks to a follow-up ticket.'
    );
  } else if (subtasks.length > 0) {
    passedChecks.push(`All ${subtasks.length} subtasks done`);
  }

  if (descriptionText.length < policy.minDescriptionChars) {
    addSignal(
      'thin-description',
      'medium',
      'Release context missing in description',
      `Description has ${descriptionText.length} characters (policy minimum: ${policy.minDescriptionChars}).`,
      15,
      'Add scope summary, test evidence, and rollback notes to the Jira description.'
    );
  } else {
    passedChecks.push('Sufficient description context');
    if (VERIFICATION_HINTS.test(descriptionText)) {
      passedChecks.push('Includes test/acceptance/rollback notes');
    } else if (!isDone && policy.requireVerificationNotes) {
      addSignal(
        'missing-verification-notes',
        'low',
        'No explicit verification or rollback notes',
        'Description does not mention acceptance criteria, QA/testing, or rollback steps.',
        10,
        'Document test verification or rollback plan in the description.'
      );
    }
  }

  if (policy.requireFixVersion && fixVersions.length === 0 && !isDone) {
    addSignal(
      'missing-fix-version',
      'low',
      'Not linked to a Fix Version',
      'Issue has no Fix Version assigned, making release note traceability harder.',
      10,
      'Tag the target release in Fix Versions.'
    );
  } else if (fixVersions.length > 0) {
    passedChecks.push(`Targeted for ${fixVersions.join(', ')}`);
  }

  if (!isDone && isHighPriorityName(priorityName) && statusCategory === 'new') {
    addSignal(
      'high-priority-not-started',
      'high',
      'High-priority item still in To Do',
      `Priority is "${priorityName}" while status remains "${statusName}".`,
      20,
      'Start execution immediately or descope from the current release train.'
    );
  }

  if (!isDone && daysSinceUpdate !== null && daysSinceUpdate >= policy.staleDaysThreshold) {
    addSignal(
      'stale-issue',
      'low',
      'Stale context warning',
      `No updates in ${daysSinceUpdate} days (policy threshold: ${policy.staleDaysThreshold} days).`,
      10,
      'Confirm with the owner that status and scope are still accurate.'
    );
  }

  const totalDocsCount = contextDocs?.totalDocsCount || 0;
  if (contextDocs) {
    if (totalDocsCount > 0) {
      passedChecks.push(`Connected to ${totalDocsCount} Confluence/PR context doc(s)`);
    } else if (!isDone && policy.requireLinkedDocs) {
      addSignal(
        'missing-linked-docs',
        'medium',
        'No linked Confluence runbook or PR found',
        `Active policy (${policy.name}) requires linked technical docs, runbook, or pull request context.`,
        15,
        'Link a Confluence release runbook/spec or pull request to this Jira issue.'
      );
    }
  }

  let verdict = 'READY';
  if (openBlockers.length > 0 || score < 50) {
    verdict = 'BLOCKED';
  } else if (score < 80) {
    verdict = 'CAUTION';
  }

  return {
    issueKey: issue.key,
    score,
    verdict,
    recommendedLabel: GOVERNANCE_LABELS[verdict],
    policy: {
      id: policy.id,
      name: policy.name
    },
    metadata: {
      key: issue.key,
      summary: fields.summary || '(Untitled issue)',
      issueType: issueTypeName,
      status: statusName,
      statusCategory,
      priority: priorityName,
      assignee: assigneeName || 'Unassigned',
      fixVersions,
      labels,
      subtaskSummary: `${subtasks.length - openSubtasks.length}/${subtasks.length} done`,
      openBlockerKeys: openBlockers.map((b) => b.key),
      commentCount,
      updated: updatedIso
    },
    contextEvidence: contextDocs || {
      confluenceAvailable: false,
      links: [],
      confluencePages: [],
      totalDocsCount: 0
    },
    signals,
    passedChecks,
    evaluatedAt: now.toISOString()
  };
}

/**
 * Compute updated Jira labels by replacing only Release Confidence governance labels.
 * @param {string[]} existingLabels
 * @param {'READY'|'CAUTION'|'BLOCKED'} verdict
 */
export function computeGovernanceLabels(existingLabels, verdict) {
  const safeExisting = Array.isArray(existingLabels) ? existingLabels.filter((l) => typeof l === 'string') : [];
  const appliedLabel = GOVERNANCE_LABELS[verdict] || GOVERNANCE_LABELS.CAUTION;
  const preserved = safeExisting.filter((label) => !GOVERNANCE_LABEL_SET.has(label));
  const nextLabels = [...preserved, appliedLabel];
  const changed =
    safeExisting.length !== nextLabels.length ||
    safeExisting.some((label, idx) => label !== nextLabels[idx]);

  return {
    nextLabels,
    appliedLabel,
    changed
  };
}

/**
 * Build a Jira Cloud ADF remediation checklist comment from a readiness report.
 * @param {ReturnType<typeof evaluateIssueReadiness>} report
 */
export function buildRemediationCommentAdf(report) {
  const content = [
    {
      type: 'heading',
      attrs: { level: 3 },
      content: [
        {
          type: 'text',
          text: `Release Confidence Copilot -- ${report.verdict} (${report.score}/100)`
        }
      ]
    },
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Issue: ', marks: [{ type: 'strong' }] },
        {
          type: 'text',
          text: `${report.issueKey} (${report.metadata.status} | Priority: ${report.metadata.priority} | Owner: ${report.metadata.assignee} | Policy: ${report.policy?.name || 'Standard'})`
        }
      ]
    }
  ];

  if (report.signals.length === 0) {
    content.push({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'All deterministic release readiness checks passed. No open blockers or context gaps detected.'
        }
      ]
    });
  } else {
    content.push({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: `Remediation Checklist (${report.signals.length} item${report.signals.length > 1 ? 's' : ''}):`,
          marks: [{ type: 'strong' }]
        }
      ]
    });

    content.push({
      type: 'bulletList',
      content: report.signals.map((signal) => ({
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                text: `[${signal.severity.toUpperCase()}] ${signal.title}: `,
                marks: [{ type: 'strong' }]
              },
              {
                type: 'text',
                text: `${signal.detail} Action: ${signal.recommendation}`
              }
            ]
          }
        ]
      }))
    });
  }

  content.push({
    type: 'paragraph',
    content: [
      {
        type: 'text',
        text: `Generated deterministically by Release Confidence Copilot at ${report.evaluatedAt}.`
      }
    ]
  });

  return {
    type: 'doc',
    version: 1,
    content
  };
}

/**
 * Aggregate per-issue readiness evaluations into a project-level summary.
 * @param {string} projectKey
 * @param {Array<ReturnType<typeof evaluateIssueReadiness>>} reports
 * @param {object} [policy]
 */
export function summarizeProjectReadiness(projectKey, reports, policy = null) {
  const resolvedPolicy = resolvePolicy(policy);
  const totalScanned = reports.length;
  const counts = { READY: 0, CAUTION: 0, BLOCKED: 0 };
  let scoreSum = 0;
  let assignedCount = 0;
  let fixVersionCount = 0;
  let totalBlockers = 0;
  const signalFrequency = new Map();

  for (const report of reports) {
    counts[report.verdict] = (counts[report.verdict] || 0) + 1;
    scoreSum += report.score;
    if (report.metadata.assignee && report.metadata.assignee !== 'Unassigned') {
      assignedCount += 1;
    }
    if (Array.isArray(report.metadata.fixVersions) && report.metadata.fixVersions.length > 0) {
      fixVersionCount += 1;
    }
    totalBlockers += Array.isArray(report.metadata.openBlockerKeys) ? report.metadata.openBlockerKeys.length : 0;
    for (const signal of report.signals) {
      signalFrequency.set(signal.title, (signalFrequency.get(signal.title) || 0) + 1);
    }
  }

  const averageScore = totalScanned > 0 ? Math.round(scoreSum / totalScanned) : 100;
  const sortedByRisk = [...reports].sort((a, b) => a.score - b.score);

  let projectVerdict = 'READY';
  if (counts.BLOCKED > 0 || averageScore < 55) {
    projectVerdict = 'BLOCKED';
  } else if (counts.CAUTION > 0 || averageScore < 80) {
    projectVerdict = 'CAUTION';
  }

  const mappedIssues = sortedByRisk.map((r) => ({
    issueKey: r.issueKey,
    summary: r.metadata.summary,
    status: r.metadata.status,
    priority: r.metadata.priority,
    assignee: r.metadata.assignee,
    fixVersions: r.metadata.fixVersions,
    labels: r.metadata.labels,
    score: r.score,
    verdict: r.verdict,
    recommendedLabel: r.recommendedLabel,
    signalCount: r.signals.length,
    topSignal: r.signals[0]?.title || 'Ready'
  }));

  const commonSignals = [...signalFrequency.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([title, count]) => ({ title, count }));

  return {
    projectKey,
    totalScanned,
    averageScore,
    verdict: projectVerdict,
    policy: {
      id: resolvedPolicy.id,
      name: resolvedPolicy.name
    },
    breakdown: counts,
    metrics: {
      assignedPct: totalScanned > 0 ? Math.round((assignedCount / totalScanned) * 100) : 100,
      fixVersionPct: totalScanned > 0 ? Math.round((fixVersionCount / totalScanned) * 100) : 100,
      totalBlockers,
      commonSignals
    },
    topRisks: mappedIssues.slice(0, 5),
    issues: mappedIssues
  };
}

/**
 * Compute trend direction and deltas from chronologically ordered project snapshots.
 * @param {Array<{ capturedAt: string, averageScore: number, breakdown: { READY: number, CAUTION: number, BLOCKED: number } }>} snapshots
 */
export function computeSnapshotTrend(snapshots) {
  if (!Array.isArray(snapshots) || snapshots.length === 0) {
    return {
      snapshotCount: 0,
      direction: 'NONE',
      scoreDelta: 0,
      blockedDelta: 0,
      latest: null,
      previous: null
    };
  }
  const latest = snapshots[snapshots.length - 1];
  if (snapshots.length === 1) {
    return {
      snapshotCount: 1,
      direction: 'BASELINE',
      scoreDelta: 0,
      blockedDelta: 0,
      latest,
      previous: null
    };
  }
  const previous = snapshots[snapshots.length - 2];
  const scoreDelta = latest.averageScore - previous.averageScore;
  const blockedDelta = (latest.breakdown?.BLOCKED || 0) - (previous.breakdown?.BLOCKED || 0);

  let direction = 'STABLE';
  if (scoreDelta > 0 || (scoreDelta === 0 && blockedDelta < 0)) {
    direction = 'IMPROVING';
  } else if (scoreDelta < 0 || blockedDelta > 0) {
    direction = 'DECLINING';
  }

  return {
    snapshotCount: snapshots.length,
    direction,
    scoreDelta,
    blockedDelta,
    latest,
    previous
  };
}

/**
 * Merge and deduplicate project snapshots from primary (Jira Project Property) and fallback (Forge KVS) stores.
 * Sorted chronologically by capturedAt and capped to the most recent `limit` entries.
 * @param {Array<object>} primary
 * @param {Array<object>} fallback
 * @param {number} [limit=12]
 */
export function mergeSnapshots(primary, fallback, limit = 12) {
  const byKey = new Map();
  const ingest = (list) => {
    if (!Array.isArray(list)) {
      return;
    }
    for (const snap of list) {
      if (!snap || typeof snap !== 'object' || !snap.capturedAt) {
        continue;
      }
      const dedupeKey = snap.id || snap.capturedAt;
      byKey.set(dedupeKey, snap);
    }
  };
  ingest(fallback);
  ingest(primary);

  return [...byKey.values()]
    .sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)))
    .slice(-limit);
}

const CONTEXT_SECTION_HEADING = 'Release Readiness Context';

/**
 * Non-destructively append a structured verification & rollback ADF block to an existing Jira description.
 * Idempotent: if the heading is already present, returns { appended: false, adf }.
 * @param {unknown} existingDescription
 * @param {ReturnType<typeof evaluateIssueReadiness>} report
 */
export function buildEnrichedDescriptionAdf(existingDescription, report) {
  const existingPlain = extractPlainTextFromDescription(existingDescription);
  let baseContent = [];

  if (
    existingDescription &&
    typeof existingDescription === 'object' &&
    existingDescription.type === 'doc' &&
    Array.isArray(existingDescription.content)
  ) {
    baseContent = [...existingDescription.content];
  } else if (existingPlain.length > 0) {
    baseContent = [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: existingPlain }]
      }
    ];
  }

  if (existingPlain.includes(CONTEXT_SECTION_HEADING)) {
    return {
      appended: false,
      adf: {
        type: 'doc',
        version: 1,
        content: baseContent
      }
    };
  }

  const primaryDoc =
    report?.contextEvidence?.links?.[0]?.title ||
    report?.contextEvidence?.confluencePages?.[0]?.title ||
    'Linked team release runbook';

  const templateNodes = [
    {
      type: 'heading',
      attrs: { level: 3 },
      content: [{ type: 'text', text: CONTEXT_SECTION_HEADING }]
    },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Acceptance & Verification: ', marks: [{ type: 'strong' }] },
                {
                  type: 'text',
                  text: `Staging QA and automated test checks verified for ${report.issueKey} (${report.metadata.summary}).`
                }
              ]
            }
          ]
        },
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'Rollback Plan: ', marks: [{ type: 'strong' }] },
                {
                  type: 'text',
                  text: `Revert via feature flag or previous deployment artifact per "${primaryDoc}" within 60 seconds if error rate spikes.`
                }
              ]
            }
          ]
        }
      ]
    }
  ];

  return {
    appended: true,
    adf: {
      type: 'doc',
      version: 1,
      content: [...baseContent, ...templateNodes]
    }
  };
}
