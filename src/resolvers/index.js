import Resolver from '@forge/resolver';
import { listPolicyPresets } from '../core/policy.js';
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
import {
  appendProjectSnapshot,
  getProjectPolicy,
  getProjectSnapshots,
  saveProjectPolicy
} from '../services/storage.js';

const MCP_ENDPOINT_URL = 'https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113';
const INTEGRATIONS_INFO = {
  rovoAgent: 'Release Confidence Copilot',
  rovoSkill: 'release-readiness-skill',
  mcpEndpoint: MCP_ENDPOINT_URL,
  mcpTools: [
    'inspect-issue-readiness',
    'scan-project-risks',
    'get-release-trend',
    'post-remediation-checklist',
    'sync-release-label',
    'enrich-release-context'
  ]
};

const resolver = new Resolver();

resolver.define('getIssueReadiness', async (req) => {
  const candidateKey = req.payload?.issueKey || req.context?.extension?.issue?.key;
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
    const [issues, policy, history] = await Promise.all([
      fetchProjectOpenIssues(projectKey, maxResults),
      getProjectPolicy(projectKey),
      getProjectSnapshots(projectKey)
    ]);
    const now = new Date();
    const reports = issues.map((issue) => evaluateIssueReadiness(issue, now, { policy }));
    const summary = summarizeProjectReadiness(projectKey, reports, policy);
    return {
      ok: true,
      summary,
      policy,
      policyPresets: listPolicyPresets(),
      snapshots: history.snapshots,
      trend: history.trend,
      integrations: INTEGRATIONS_INFO,
      scannedAt: now.toISOString()
    };
  } catch (error) {
    console.error('getProjectReadiness resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to scan Jira project.'
    };
  }
});

resolver.define('saveProjectSnapshot', async (req) => {
  const candidateProject = req.payload?.projectKey || req.context?.extension?.project?.key;
  try {
    const projectKey = normalizeProjectKey(candidateProject);
    const maxResults = normalizeMaxResults(req.payload?.maxResults ?? 15);
    const [issues, policy] = await Promise.all([
      fetchProjectOpenIssues(projectKey, maxResults),
      getProjectPolicy(projectKey)
    ]);
    const now = new Date();
    const reports = issues.map((issue) => evaluateIssueReadiness(issue, now, { policy }));
    const summary = summarizeProjectReadiness(projectKey, reports, policy);
    const stored = await appendProjectSnapshot(projectKey, summary);
    return {
      ok: true,
      projectKey,
      ...stored
    };
  } catch (error) {
    console.error('saveProjectSnapshot resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to save release snapshot.'
    };
  }
});

resolver.define('setProjectPolicy', async (req) => {
  const candidateProject = req.payload?.projectKey || req.context?.extension?.project?.key;
  try {
    const projectKey = normalizeProjectKey(candidateProject);
    const policy = await saveProjectPolicy(projectKey, req.payload?.policyId);
    return {
      ok: true,
      projectKey,
      policy
    };
  } catch (error) {
    console.error('setProjectPolicy resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to update governance policy.'
    };
  }
});

resolver.define('postRemediationChecklist', async (req) => {
  const candidateKey = req.payload?.issueKey || req.context?.extension?.issue?.key;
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

resolver.define('enrichReleaseContext', async (req) => {
  const candidateKey = req.payload?.issueKey || req.context?.extension?.issue?.key;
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
      issueKey,
      appended,
      beforeScore: beforeReport.score,
      afterScore: afterReport.score,
      beforeVerdict: beforeReport.verdict,
      afterVerdict: afterReport.verdict
    };
  } catch (error) {
    console.error('enrichReleaseContext resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to add verification & rollback template.'
    };
  }
});

export const handler = resolver.getDefinitions();
