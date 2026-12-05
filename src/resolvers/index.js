import Resolver from '@forge/resolver';
import { evaluateIssueReadiness, normalizeIssueKey } from '../core/readiness.js';
import { fetchJiraIssue } from '../services/jira.js';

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
      integrations: {
        rovoAgent: 'Release Confidence Copilot',
        mcpTools: ['inspect-issue-readiness', 'scan-project-risks']
      }
    };
  } catch (error) {
    console.error('getIssueReadiness resolver error:', error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Failed to inspect Jira issue.'
    };
  }
});

export const handler = resolver.getDefinitions();
