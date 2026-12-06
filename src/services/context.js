import api, { route } from '@forge/api';
import { normalizeIssueKey } from '../core/readiness.js';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'this',
  'that',
  'into',
  'update',
  'issue',
  'task',
  'story',
  'epic'
]);

function classifyRemoteLink(link) {
  const url = link?.object?.url || '';
  const appType = (link?.application?.type || '').toLowerCase();
  const lowerUrl = url.toLowerCase();
  if (appType.includes('confluence') || lowerUrl.includes('/wiki/')) {
    return 'Confluence';
  }
  if (
    lowerUrl.includes('github.com') ||
    lowerUrl.includes('bitbucket.org') ||
    lowerUrl.includes('gitlab.com') ||
    lowerUrl.includes('/pull/') ||
    lowerUrl.includes('/pull-requests/')
  ) {
    return 'Code / PR';
  }
  return 'Reference';
}

function escapeCqlTerm(term) {
  return String(term).replace(/["\\]/g, '').trim();
}

function extractSummaryKeywords(summary) {
  if (typeof summary !== 'string') {
    return [];
  }
  const tokens = summary
    .replace(/[^a-zA-Z0-9\u4e00-\u9fff\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 4 && !STOP_WORDS.has(t.toLowerCase()));
  return [...new Set(tokens)].slice(0, 2);
}

/**
 * Fetch Jira remote links (linked Confluence pages, PRs, external specs) for an issue.
 * Gracefully returns an empty array if unavailable.
 * @param {string} rawIssueKey
 */
export async function fetchIssueRemoteLinks(rawIssueKey) {
  const issueKey = normalizeIssueKey(rawIssueKey);
  try {
    const response = await api.asUser().requestJira(
      route`/rest/api/3/issue/${issueKey}/remotelink`,
      {
        headers: { Accept: 'application/json' }
      }
    );
    if (!response.ok) {
      return [];
    }
    const items = await response.json();
    if (!Array.isArray(items)) {
      return [];
    }
    return items
      .filter((item) => item?.object?.url)
      .slice(0, 6)
      .map((item) => ({
        title: item.object.title || item.object.url,
        url: item.object.url,
        kind: classifyRemoteLink(item)
      }));
  } catch (error) {
    console.warn('fetchIssueRemoteLinks fallback:', error?.message || error);
    return [];
  }
}

/**
 * Search Confluence pages referencing this Jira issue or its summary keywords.
 * Gracefully degrades when Confluence is not installed or inaccessible.
 * @param {string} issueKey
 * @param {string} summary
 */
export async function searchRelatedConfluencePages(issueKey, summary) {
  const safeKey = escapeCqlTerm(issueKey);
  const keywords = extractSummaryKeywords(summary).map(escapeCqlTerm).filter(Boolean);

  const runCql = async (cql) => {
    const response = await api.asUser().requestConfluence(
      route`/wiki/rest/api/search?cql=${cql}&limit=4`,
      {
        headers: { Accept: 'application/json' }
      }
    );
    if (!response.ok) {
      return { available: false, results: [] };
    }
    const data = await response.json();
    return {
      available: true,
      results: Array.isArray(data?.results) ? data.results : []
    };
  };

  try {
    let search = await runCql(`type = "page" AND text ~ "${safeKey}"`);
    if (!search.available) {
      return { available: false, pages: [] };
    }

    if (search.results.length === 0 && keywords.length > 0) {
      const keywordClause = keywords.map((kw) => `text ~ "${kw}"`).join(' OR ');
      const fallback = await runCql(`type = "page" AND (${keywordClause})`);
      if (fallback.available) {
        search = fallback;
      }
    }

    const pages = search.results
      .map((entry) => {
        const content = entry.content || entry;
        const webui = content?._links?.webui || entry.url || '';
        const title = entry.title || content?.title || 'Confluence Page';
        const spaceName =
          entry.resultGlobalContainer?.title ||
          content?.space?.name ||
          content?.space?.key ||
          'Confluence';
        return {
          id: content?.id || title,
          title: title.replace(/@@@hl@@@|@@@endhl@@@/g, ''),
          space: spaceName,
          url: webui.startsWith('http') ? webui : webui ? `/wiki${webui}` : '',
          lastModified: entry.lastModified || null
        };
      })
      .filter((page) => Boolean(page.title));

    return { available: true, pages };
  } catch (error) {
    console.warn('searchRelatedConfluencePages graceful fallback:', error?.message || error);
    return { available: false, pages: [] };
  }
}

/**
 * Aggregate Jira remote links and matching Confluence pages into a unified context bundle.
 * @param {string} issueKey
 * @param {string} summary
 */
export async function gatherIssueContextDocs(issueKey, summary) {
  const [links, confluence] = await Promise.all([
    fetchIssueRemoteLinks(issueKey),
    searchRelatedConfluencePages(issueKey, summary)
  ]);

  const seenUrls = new Set(links.map((l) => l.url));
  const seenTitles = new Set(links.map((l) => (l.title || '').trim().toLowerCase()).filter(Boolean));
  const uniqueConfluencePages = confluence.pages.filter((page) => {
    const normTitle = (page.title || '').trim().toLowerCase();
    if (page.url && seenUrls.has(page.url)) {
      return false;
    }
    if (normTitle && seenTitles.has(normTitle)) {
      return false;
    }
    return true;
  });

  return {
    confluenceAvailable: confluence.available,
    links,
    confluencePages: uniqueConfluencePages,
    totalDocsCount: links.length + uniqueConfluencePages.length
  };
}
