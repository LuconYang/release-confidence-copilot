import {
  buildRemediationCommentAdf,
  computeGovernanceLabels,
  evaluateIssueReadiness,
  normalizeIssueKey,
  normalizeMaxResults,
  normalizeProjectKey,
  summarizeProjectReadiness
} from '../core/readiness.js';
import {
  fetchJiraIssue,
  fetchProjectOpenIssues,
  postJiraIssueComment,
  updateJiraIssueLabels
} from '../services/jira.js';

/**
 * Shared Rovo Agent & rovo:mcp action: inspect a live Jira issue's release readiness.
 * @param {{ issueKey?: string }} payload
 * @param {object} [context]
 */
export async function inspectIssueReadinessAction(payload = {}, context = {}) {
  const candidateKey = payload?.issueKey || context?.jira?.issueKey || context?.extension?.issue?.key;
  try {
    const issueKey = normalizeIssueKey(candidateKey);
    const issue = await fetchJiraIssue(issueKey);
    const report = evaluateIssueReadiness(issue);
    return {
      ok: true,
      source: 'jira-rest-v3',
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
 * Shared Rovo Agent & rovo:mcp action: scan open Jira issues in a project for release risks.
 * @param {{ projectKey?: string, maxResults?: number }} payload
 * @param {object} [context]
 */
export async function scanProjectRisksAction(payload = {}, context = {}) {
  const candidateProject =
    payload?.projectKey || context?.jira?.projectKey || context?.extension?.project?.key;
  try {
    const projectKey = normalizeProjectKey(candidateProject);
    const maxResults = normalizeMaxResults(payload?.maxResults);
    const issues = await fetchProjectOpenIssues(projectKey, maxResults);
    const reports = issues.map((issue) => evaluateIssueReadiness(issue));
    const summary = summarizeProjectReadiness(projectKey, reports);
    return {
      ok: true,
      source: 'jira-rest-v3',
      projectKey: summary.projectKey,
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
 * Shared Rovo Agent & rovo:mcp action: post a structured release remediation checklist comment.
 * @param {{ issueKey?: string }} payload
 * @param {object} [context]
 */
export async function postRemediationChecklistAction(payload = {}, context = {}) {
  const candidateKey = payload?.issueKey || context?.jira?.issueKey || context?.extension?.issue?.key;
  try {
    const issueKey = normalizeIssueKey(candidateKey);
    const issue = await fetchJiraIssue(issueKey);
    const report = evaluateIssueReadiness(issue);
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
    const issue = await fetchJiraIssue(issueKey);
    const report = evaluateIssueReadiness(issue);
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
