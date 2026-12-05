import Resolver from '@forge/resolver';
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

const MCP_ENDPOINT_URL = 'https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113';
const INTEGRATIONS_INFO = {
  rovoAgent: 'Release Confidence Copilot',
  mcpEndpoint: MCP_ENDPOINT_URL,
  mcpTools: [
    'inspect-issue-readiness',
    'scan-project-risks',
    'post-remediation-checklist',
    'sync-release-label'
  ]
};

const resolver = new Resolver();

resolver.define('getIssueReadiness', async (req) => {
  const candidateKey = req.payload?.issueKey || req.context?.extension?.issue?.key;
  try {
    const issueKey = normalizeIssueKey(candidateKey);
    const issue = await fetchJiraIssue(issueKey);
    const report = evaluateIssueReadiness(issue);
    return {
      ok: true,
      report,
      integrations: INTEGRATIONS_INFO
    };
  } catch (error) {
    console.error('getIssueReadiness resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to inspect Jira issue.'
    };
  }
});

resolver.define('getProjectReadiness', async (req) => {
  const candidateProject = req.payload?.projectKey || req.context?.extension?.project?.key;
  try {
    const projectKey = normalizeProjectKey(candidateProject);
    const maxResults = normalizeMaxResults(req.payload?.maxResults ?? 15);
    const issues = await fetchProjectOpenIssues(projectKey, maxResults);
    const reports = issues.map((issue) => evaluateIssueReadiness(issue));
    const summary = summarizeProjectReadiness(projectKey, reports);
    return {
      ok: true,
      summary,
      integrations: INTEGRATIONS_INFO,
      scannedAt: new Date().toISOString()
    };
  } catch (error) {
    console.error('getProjectReadiness resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to scan Jira project.'
    };
  }
});

resolver.define('postRemediationChecklist', async (req) => {
  const candidateKey = req.payload?.issueKey || req.context?.extension?.issue?.key;
  try {
    const issueKey = normalizeIssueKey(candidateKey);
    const issue = await fetchJiraIssue(issueKey);
    const report = evaluateIssueReadiness(issue);
    const adfBody = buildRemediationCommentAdf(report);
    const created = await postJiraIssueComment(issueKey, adfBody);
    return {
      ok: true,
      issueKey,
      commentId: created?.id || null,
      verdict: report.verdict,
      score: report.score,
      signalCount: report.signals.length
    };
  } catch (error) {
    console.error('postRemediationChecklist resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to post remediation checklist comment.'
    };
  }
});

resolver.define('syncReleaseLabel', async (req) => {
  const candidateKey = req.payload?.issueKey || req.context?.extension?.issue?.key;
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
      issueKey,
      appliedLabel,
      changed,
      labels: nextLabels,
      verdict: report.verdict,
      score: report.score
    };
  } catch (error) {
    console.error('syncReleaseLabel resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to sync release governance label.'
    };
  }
});

export const handler = resolver.getDefinitions();
