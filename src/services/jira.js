import api, { route } from '@forge/api';
import { normalizeIssueKey, normalizeMaxResults, normalizeProjectKey } from '../core/readiness.js';

const ISSUE_FIELDS = [
  'summary',
  'status',
  'priority',
  'issuetype',
  'assignee',
  'description',
  'labels',
  'fixVersions',
  'issuelinks',
  'subtasks',
  'comment',
  'updated'
];

/**
 * Fetch a single Jira issue using the invoking user's permissions.
 * @param {string} rawIssueKey
 */
export async function fetchJiraIssue(rawIssueKey) {
  const issueKey = normalizeIssueKey(rawIssueKey);
  const fieldsParam = ISSUE_FIELDS.join(',');

  const response = await api.asUser().requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=${fieldsParam}`,
    {
      headers: {
        Accept: 'application/json'
      }
    }
  );

  if (!response.ok) {
    const bodyText = await response.text();
    if (response.status === 404) {
      throw new Error(`Jira issue ${issueKey} was not found or is not accessible to the current user.`);
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Permission denied reading Jira issue ${issueKey} (HTTP ${response.status}).`);
    }
    throw new Error(`Failed to fetch Jira issue ${issueKey} (HTTP ${response.status}): ${bodyText.slice(0, 200)}`);
  }

  return response.json();
}

/**
 * Fetch open issues for a Jira project via the Jira Cloud enhanced JQL search endpoint.
 * @param {string} rawProjectKey
 * @param {number} [rawMaxResults=10]
 */
export async function fetchProjectOpenIssues(rawProjectKey, rawMaxResults = 10) {
  const projectKey = normalizeProjectKey(rawProjectKey);
  const maxResults = normalizeMaxResults(rawMaxResults);
  const jql = `project = "${projectKey}" AND statusCategory != Done ORDER BY priority DESC, updated DESC`;

  const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      jql,
      maxResults,
      fields: ISSUE_FIELDS
    })
  });

  if (!response.ok) {
    const bodyText = await response.text();
    if (response.status === 400) {
      throw new Error(`Unable to query project ${projectKey}: invalid project key or JQL error.`);
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Permission denied scanning Jira project ${projectKey} (HTTP ${response.status}).`);
    }
    throw new Error(`Failed to scan project ${projectKey} (HTTP ${response.status}): ${bodyText.slice(0, 200)}`);
  }

  const payload = await response.json();
  return Array.isArray(payload.issues) ? payload.issues : [];
}

/**
 * Post an ADF comment on a Jira issue as the invoking user.
 * @param {string} rawIssueKey
 * @param {object} adfBody
 */
export async function postJiraIssueComment(rawIssueKey, adfBody) {
  const issueKey = normalizeIssueKey(rawIssueKey);

  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ body: adfBody })
  });

  if (!response.ok) {
    const bodyText = await response.text();
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Permission denied commenting on ${issueKey} (HTTP ${response.status}).`);
    }
    throw new Error(`Failed to post comment on ${issueKey} (HTTP ${response.status}): ${bodyText.slice(0, 200)}`);
  }

  return response.json();
}

/**
 * Update the labels array on a Jira issue as the invoking user.
 * @param {string} rawIssueKey
 * @param {string[]} labels
 */
export async function updateJiraIssueLabels(rawIssueKey, labels) {
  const issueKey = normalizeIssueKey(rawIssueKey);

  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fields: {
        labels
      }
    })
  });

  if (!response.ok) {
    const bodyText = await response.text();
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Permission denied updating labels on ${issueKey} (HTTP ${response.status}).`);
    }
    throw new Error(`Failed to update labels on ${issueKey} (HTTP ${response.status}): ${bodyText.slice(0, 200)}`);
  }
}

/**
 * Update the ADF description field on a Jira issue as the invoking user.
 * @param {string} rawIssueKey
 * @param {object} descriptionAdf
 */
export async function updateJiraIssueDescription(rawIssueKey, descriptionAdf) {
  const issueKey = normalizeIssueKey(rawIssueKey);

  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      fields: {
        description: descriptionAdf
      }
    })
  });

  if (!response.ok) {
    const bodyText = await response.text();
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Permission denied updating description on ${issueKey} (HTTP ${response.status}).`);
    }
    throw new Error(`Failed to update description on ${issueKey} (HTTP ${response.status}): ${bodyText.slice(0, 200)}`);
  }
}
