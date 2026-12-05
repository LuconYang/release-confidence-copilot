import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  ButtonGroup,
  Code,
  DynamicTable,
  Heading,
  Inline,
  Link,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tag,
  TagGroup,
  Text,
  useProductContext,
  xcss
} from '@forge/react';
import { invoke } from '@forge/bridge';

const VERDICT_APPEARANCE = {
  READY: 'success',
  CAUTION: 'moved',
  BLOCKED: 'removed'
};

const cardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'border.radius.200',
  padding: 'space.200'
});

const subtlePanelStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'border.radius.200',
  padding: 'space.200'
});

const TABLE_HEAD = {
  cells: [
    { key: 'issue', content: 'Issue' },
    { key: 'status', content: 'Status / Priority' },
    { key: 'owner', content: 'Owner' },
    { key: 'readiness', content: 'Readiness' },
    { key: 'topSignal', content: 'Top Risk Signal' },
    { key: 'actions', content: 'Governance Actions' }
  ]
};

const ProjectRadarApp = () => {
  const context = useProductContext();
  const projectKey = context?.extension?.project?.key || null;
  const siteUrl = context?.siteUrl || '';

  const [maxResults, setMaxResults] = useState(15);
  const [filterVerdict, setFilterVerdict] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [busyKey, setBusyKey] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);

  const loadProject = useCallback(
    async (limit = maxResults) => {
      if (!projectKey) {
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const response = await invoke('getProjectReadiness', {
          projectKey,
          maxResults: limit
        });
        if (!response || !response.ok) {
          setErrorMsg(response?.error || 'Unable to scan Jira project.');
          setResult(null);
        } else {
          setResult(response);
        }
      } catch (err) {
        setErrorMsg(err?.message || 'Unexpected error scanning project.');
        setResult(null);
      } finally {
        setLoading(false);
      }
    },
    [projectKey, maxResults]
  );

  useEffect(() => {
    loadProject(maxResults);
  }, [loadProject, maxResults]);

  const runRowAction = async (type, issueKey) => {
    setBusyKey(`${type}:${issueKey}`);
    setActionNotice(null);
    try {
      const resolverName = type === 'checklist' ? 'postRemediationChecklist' : 'syncReleaseLabel';
      const res = await invoke(resolverName, { issueKey });
      if (!res || !res.ok) {
        setActionNotice({
          appearance: 'error',
          title: `Action failed for ${issueKey}`,
          body: res?.error || 'Could not update Jira issue.'
        });
      } else if (type === 'checklist') {
        setActionNotice({
          appearance: 'success',
          title: `Checklist posted to ${issueKey}`,
          body: `Posted structured remediation checklist (Comment ID: ${res.commentId || 'created'}).`
        });
      } else {
        setActionNotice({
          appearance: 'success',
          title: `Label synced on ${issueKey}`,
          body: `${issueKey} tagged with "${res.appliedLabel}" (${res.changed ? 'updated' : 'already current'}).`
        });
        await loadProject(maxResults);
      }
    } catch (err) {
      setActionNotice({
        appearance: 'error',
        title: `Action failed for ${issueKey}`,
        body: err?.message || 'Unexpected error executing action.'
      });
    } finally {
      setBusyKey(null);
    }
  };

  if (!context || (loading && !result)) {
    return (
      <Box padding="space.300">
        <Inline space="space.150" alignBlock="center">
          <Spinner size="medium" />
          <Text>Scanning live open issues for release readiness radar...</Text>
        </Inline>
      </Box>
    );
  }

  if (errorMsg) {
    return (
      <Box padding="space.300">
        <Stack space="space.200">
          <SectionMessage title="Project Release Scan Failed" appearance="error">
            <Text>{errorMsg}</Text>
          </SectionMessage>
          <Inline>
            <Button appearance="primary" onClick={() => loadProject(maxResults)}>
              Retry Scan
            </Button>
          </Inline>
        </Stack>
      </Box>
    );
  }

  const summary = result?.summary;
  const metrics = summary?.metrics || { assignedPct: 100, fixVersionPct: 100, totalBlockers: 0, commonSignals: [] };
  const allIssues = summary?.issues || [];
  const filteredIssues =
    filterVerdict === 'ALL'
      ? allIssues
      : allIssues.filter((item) => item.verdict === filterVerdict);

  const rows = filteredIssues.map((item) => {
    const issueHref = siteUrl ? `${siteUrl}/browse/${item.issueKey}` : `/browse/${item.issueKey}`;
    const isChecklistBusy = busyKey === `checklist:${item.issueKey}`;
    const isLabelBusy = busyKey === `label:${item.issueKey}`;

    return {
      key: item.issueKey,
      cells: [
        {
          key: 'issue',
          content: (
            <Stack space="space.050">
              <Link href={issueHref} openNewTab>
                {item.issueKey}
              </Link>
              <Text>{item.summary}</Text>
            </Stack>
          )
        },
        {
          key: 'status',
          content: (
            <Stack space="space.050">
              <Text>{item.status}</Text>
              <Text>{item.priority}</Text>
            </Stack>
          )
        },
        {
          key: 'owner',
          content: <Text>{item.assignee}</Text>
        },
        {
          key: 'readiness',
          content: (
            <Inline space="space.075" alignBlock="center">
              <Lozenge appearance={VERDICT_APPEARANCE[item.verdict] || 'default'} isBold>
                {item.verdict}
              </Lozenge>
              <Badge appearance={item.score >= 80 ? 'added' : 'important'}>{item.score}</Badge>
            </Inline>
          )
        },
        {
          key: 'topSignal',
          content: <Text>{item.topSignal}</Text>
        },
        {
          key: 'actions',
          content: (
            <ButtonGroup>
              <Button
                appearance="subtle"
                onClick={() => runRowAction('checklist', item.issueKey)}
                isDisabled={busyKey !== null}
              >
                {isChecklistBusy ? 'Posting...' : 'Post Checklist'}
              </Button>
              <Button
                appearance="subtle"
                onClick={() => runRowAction('label', item.issueKey)}
                isDisabled={busyKey !== null}
              >
                {isLabelBusy ? 'Syncing...' : 'Sync Label'}
              </Button>
            </ButtonGroup>
          )
        }
      ]
    };
  });

  return (
    <Box padding="space.200">
      <Stack space="space.250">
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Stack space="space.050">
            <Inline space="space.100" alignBlock="center">
              <Heading as="h2">Release Confidence Radar -- {summary.projectKey}</Heading>
              <Lozenge appearance={VERDICT_APPEARANCE[summary.verdict] || 'default'} isBold>
                {summary.verdict}
              </Lozenge>
            </Inline>
            <Text>
              Deterministic pre-release risk audit across {summary.totalScanned} active Jira issues (zero paid LLM calls).
            </Text>
          </Stack>
          <Inline space="space.100" alignBlock="center">
            <ButtonGroup>
              {[10, 15, 25].map((size) => (
                <Button
                  key={size}
                  appearance={maxResults === size ? 'primary' : 'default'}
                  onClick={() => setMaxResults(size)}
                  isDisabled={loading}
                >
                  Top {size}
                </Button>
              ))}
            </ButtonGroup>
            <Button appearance="subtle" onClick={() => loadProject(maxResults)} isDisabled={loading}>
              {loading ? 'Scanning...' : 'Rescan'}
            </Button>
          </Inline>
        </Inline>

        <ProgressBar
          ariaLabel="Project average release confidence score"
          value={Math.max(0, Math.min(1, summary.averageScore / 100))}
          appearance={summary.averageScore >= 80 ? 'success' : 'default'}
        />

        {actionNotice && (
          <SectionMessage title={actionNotice.title} appearance={actionNotice.appearance}>
            <Text>{actionNotice.body}</Text>
          </SectionMessage>
        )}

        <Inline space="space.150" shouldWrap>
          <Box xcss={cardStyle}>
            <Stack space="space.050">
              <Text>Average Confidence</Text>
              <Heading as="h3">{summary.averageScore} / 100</Heading>
              <Text>Across {summary.totalScanned} open issues</Text>
            </Stack>
          </Box>

          <Box xcss={cardStyle}>
            <Stack space="space.050">
              <Text>Verdict Breakdown</Text>
              <Inline space="space.100" alignBlock="center">
                <Lozenge appearance="removed">BLOCKED: {summary.breakdown.BLOCKED}</Lozenge>
                <Lozenge appearance="moved">CAUTION: {summary.breakdown.CAUTION}</Lozenge>
                <Lozenge appearance="success">READY: {summary.breakdown.READY}</Lozenge>
              </Inline>
              <Text>Unresolved blocker links: {metrics.totalBlockers}</Text>
            </Stack>
          </Box>

          <Box xcss={cardStyle}>
            <Stack space="space.050">
              <Text>Ownership Coverage</Text>
              <Heading as="h3">{metrics.assignedPct}%</Heading>
              <Text>Open issues with assigned owner</Text>
            </Stack>
          </Box>

          <Box xcss={cardStyle}>
            <Stack space="space.050">
              <Text>Fix Version Traceability</Text>
              <Heading as="h3">{metrics.fixVersionPct}%</Heading>
              <Text>Open issues linked to a release</Text>
            </Stack>
          </Box>
        </Inline>

        {metrics.commonSignals.length > 0 && (
          <Stack space="space.075">
            <Text>
              <Strong>Most Frequent Risk Signals</Strong>
            </Text>
            <TagGroup>
              {metrics.commonSignals.map((sig) => (
                <Tag key={sig.title} text={`${sig.title} (${sig.count})`} color="yellowLight" />
              ))}
            </TagGroup>
          </Stack>
        )}

        <Stack space="space.150">
          <Inline spread="space-between" alignBlock="center" shouldWrap>
            <Heading as="h4">Active Issues by Release Risk ({filteredIssues.length})</Heading>
            <ButtonGroup>
              {['ALL', 'BLOCKED', 'CAUTION', 'READY'].map((statusKey) => (
                <Button
                  key={statusKey}
                  appearance={filterVerdict === statusKey ? 'primary' : 'default'}
                  onClick={() => setFilterVerdict(statusKey)}
                >
                  {statusKey}
                </Button>
              ))}
            </ButtonGroup>
          </Inline>

          {rows.length === 0 ? (
            <SectionMessage title="No issues match this filter" appearance="information">
              <Text>Switch the verdict filter or increase the scan limit to inspect more issues.</Text>
            </SectionMessage>
          ) : (
            <DynamicTable head={TABLE_HEAD} rows={rows} isLoading={loading} />
          )}
        </Stack>

        <Box xcss={subtlePanelStyle}>
          <Stack space="space.100">
            <Heading as="h5">Rovo Agent &amp; Atlassian MCP Integration</Heading>
            <Text>
              External MCP clients (Claude Desktop, Cursor, Rovo Studio) can securely call the same live governance tools on behalf of signed-in users via:
            </Text>
            <Code>{result.integrations.mcpEndpoint}</Code>
            <TagGroup>
              {result.integrations.mcpTools.map((toolName) => (
                <Tag key={toolName} text={toolName} color="purpleLight" />
              ))}
            </TagGroup>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ProjectRadarApp />
  </React.StrictMode>
);
