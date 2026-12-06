import {
  buildEnrichedDescriptionAdf,
  buildRemediationCommentAdf,
  computeGovernanceLabels,
  evaluateIssueReadiness,
  extractProjectKeyFromIssueKey,
  normalizeIssueKey,
  normalizeMaxResults,
  normalizeProjectKey,
  summarizeProjectReadiness
} from '../core/readiness.js';
import { gatherIssueContextDocs } from '../services/context.js';
import {
  fetchJiraIssue,
  fetchProjectOpenIssues,
  postJiraIssueComment,
  updateJiraIssueDescription,
  updateJiraIssueLabels
} from '../services/jira.js';
import { getProjectPolicy, getProjectSnapshots } from '../services/storage.js';

/**
 * Shared Rovo Agent & rovo:mcp action: inspect live Jira + Confluence context for release readiness.
 * @param {{ issueKey?: string }} payload
 * @param {object} [context]
 */
export async function inspectIssueReadinessAction(payload = {}, context = {}) {
  const candidateKey = payload?.issueKey || context?.jira?.issueKey || context?.extension?.issue?.key;
  try {
    const issueKey = normalizeIssueKey(candidateKey);
    const projectKey = extractProjectKeyFromIssueKey(issueKey);
    const [issue, policy] = await Promise.all([
      fetchJiraIssue(issueKey),
      getProjectPolicy(projectKey)
    ]);
    const contextDocs = await gatherIssueContextDocs(issueKey, issue?.fields?.summary || '');
    const report = evaluateIssueReadiness(issue, new Date(), { policy, contextDocs });
    return {
      ok: true,
      source: 'jira-rest-v3+confluence',
      ...report
    };
  } catch (error) {
    console.error('inspectIssueReadinessAction error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected error inspecting Jira issue.'
    };
  }
}

/**
 * Shared Rovo Agent & rovo:mcp action: scan open Jira issues in a project with active governance policy.
 * @param {{ projectKey?: string, maxResults?: number }} payload
 * @param {object} [context]
 */
export async function scanProjectRisksAction(payload = {}, context = {}) {
  const candidateProject =
    payload?.projectKey || context?.jira?.projectKey || context?.extension?.project?.key;
  try {
    const projectKey = normalizeProjectKey(candidateProject);
    const maxResults = normalizeMaxResults(payload?.maxResults);
    const [issues, policy] = await Promise.all([
      fetchProjectOpenIssues(projectKey, maxResults),
      getProjectPolicy(projectKey)
    ]);
    const now = new Date();
    const reports = issues.map((issue) => evaluateIssueReadiness(issue, now, { policy }));
    const summary = summarizeProjectReadiness(projectKey, reports, policy);
    return {
      ok: true,
      source: 'jira-rest-v3',
      projectKey: summary.projectKey,
      policy: summary.policy,
      totalScanned: summary.totalScanned,
      averageScore: summary.averageScore,
      verdict: summary.verdict,
      breakdown: summary.breakdown,
      metrics: summary.metrics,
      topRisks: summary.topRisks
    };
  } catch (error) {
    console.error('scanProjectRisksAction error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected error scanning Jira project.'
    };
  }
}

/**
 * Shared Rovo Agent & rovo:mcp action: read saved historical readiness snapshots and active policy.
 * @param {{ projectKey?: string }} payload
 * @param {object} [context]
 */
export async function getReleaseTrendAction(payload = {}, context = {}) {
  const candidateProject =
    payload?.projectKey || context?.jira?.projectKey || context?.extension?.project?.key;
  try {
    const projectKey = normalizeProjectKey(candidateProject);
    const [policy, history] = await Promise.all([
      getProjectPolicy(projectKey),
      getProjectSnapshots(projectKey)
    ]);
    return {
      ok: true,
      source: history.storageSource || 'jira-project-property',
      projectKey,
      policy: {
        id: policy.id,
        name: policy.name,
        staleDaysThreshold: policy.staleDaysThreshold,
        minDescriptionChars: policy.minDescriptionChars,
        requireFixVersion: policy.requireFixVersion,
        requireLinkedDocs: policy.requireLinkedDocs
      },
      trend: history.trend,
      snapshots: history.snapshots
    };
  } catch (error) {
    console.error('getReleaseTrendAction error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected error reading release trend.'
    };
  }
}

/**
 * Shared Rovo Agent & rovo:mcp action: post a structured release remediation checklist comment.
 * @param {{ issueKey?: string }} payload
 * @param {object} [context]
 */
export async function postRemediationChecklistAction(payload = {}, context = {}) {
  const candidateKey = payload?.issueKey || context?.jira?.issueKey || context?.extension?.issue?.key;
  try {
    const issueKey = normalizeIssueKey(candidateKey);
    const projectKey = extractProjectKeyFromIssueKey(issueKey);
    const [issue, policy] = await Promise.all([
      fetchJiraIssue(issueKey),
      getProjectPolicy(projectKey)
    ]);
    const contextDocs = await gatherIssueContextDocs(issueKey, issue?.fields?.summary || '');
    const report = evaluateIssueReadiness(issue, new Date(), { policy, contextDocs });
    const adfBody = buildRemediationCommentAdf(report);
    const created = await postJiraIssueComment(issueKey, adfBody);
    return {
      ok: true,
      source: 'jira-rest-v3',
      issueKey,
      commentId: created?.id || null,
      score: report.score,
      verdict: report.verdict,
      signalCount: report.signals.length
    };
  } catch (error) {
    console.error('postRemediationChecklistAction error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected error posting checklist comment.'
    };
  }
}

/**
 * Shared Rovo Agent & rovo:mcp action: sync release-ready / release-caution / release-blocked label.
 * @param {{ issueKey?: string }} payload
 * @param {object} [context]
 */
export async function syncReleaseLabelAction(payload = {}, context = {}) {
  const candidateKey = payload?.issueKey || context?.jira?.issueKey || context?.extension?.issue?.key;
  try {
    const issueKey = normalizeIssueKey(candidateKey);
    const projectKey = extractProjectKeyFromIssueKey(issueKey);
    const [issue, policy] = await Promise.all([
      fetchJiraIssue(issueKey),
      getProjectPolicy(projectKey)
    ]);
    const contextDocs = await gatherIssueContextDocs(issueKey, issue?.fields?.summary || '');
    const report = evaluateIssueReadiness(issue, new Date(), { policy, contextDocs });
    const { nextLabels, appliedLabel, changed } = computeGovernanceLabels(
      report.metadata.labels,
      report.verdict
    );

    if (changed) {
      await updateJiraIssueLabels(issueKey, nextLabels);
    }

    return {
      ok: true,
      source: 'jira-rest-v3',
      issueKey,
      score: report.score,
      verdict: report.verdict,
      appliedLabel,
      changed,
      labels: nextLabels
    };
  } catch (error) {
    console.error('syncReleaseLabelAction error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected error syncing governance label.'
    };
  }
}

/**
 * Shared Rovo Agent, rovo:skill & rovo:mcp action: append a structured Verification & Rollback ADF block.
 * @param {{ issueKey?: string }} payload
 * @param {object} [context]
 */
export async function enrichReleaseContextAction(payload = {}, context = {}) {
  const candidateKey = payload?.issueKey || context?.jira?.issueKey || context?.extension?.issue?.key;
  try {
    const issueKey = normalizeIssueKey(candidateKey);
    const projectKey = extractProjectKeyFromIssueKey(issueKey);
    const [issue, policy] = await Promise.all([
      fetchJiraIssue(issueKey),
      getProjectPolicy(projectKey)
    ]);
    const contextDocs = await gatherIssueContextDocs(issueKey, issue?.fields?.summary || '');
    const beforeReport = evaluateIssueReadiness(issue, new Date(), { policy, contextDocs });
    const { appended, adf } = buildEnrichedDescriptionAdf(issue?.fields?.description, beforeReport);

    let afterReport = beforeReport;
    if (appended) {
      await updateJiraIssueDescription(issueKey, adf);
      const updatedIssue = await fetchJiraIssue(issueKey);
      afterReport = evaluateIssueReadiness(updatedIssue, new Date(), { policy, contextDocs });
    }

    return {
      ok: true,
      source: 'jira-rest-v3',
      issueKey,
      appended,
      beforeScore: beforeReport.score,
      afterScore: afterReport.score,
      beforeVerdict: beforeReport.verdict,
      afterVerdict: afterReport.verdict,
      remainingSignals: afterReport.signals.length
    };
  } catch (error) {
    console.error('enrichReleaseContextAction error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected error enriching Jira description.'
    };
  }
}
