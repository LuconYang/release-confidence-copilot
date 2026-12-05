import {
  evaluateIssueReadiness,
  normalizeIssueKey,
  normalizeMaxResults,
  normalizeProjectKey,
  summarizeProjectReadiness
} from '../core/readiness.js';
import { fetchJiraIssue, fetchProjectOpenIssues } from '../services/jira.js';

/**
 * Shared Rovo Agent & rovo:mcp action handler: inspect a live Jira issue's release readiness.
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
 * Shared Rovo Agent & rovo:mcp action handler: scan open Jira issues in a project for release risks.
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
      ...summary
    };
  } catch (error) {
    console.error('scanProjectRisksAction error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unexpected error scanning Jira project.'
    };
  }
}
