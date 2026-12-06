import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  BarChart,
  Box,
  Button,
  ButtonGroup,
  Code,
  DynamicTable,
  Heading,
  Inline,
  LineChart,
  Link,
  Lozenge,
  ProgressBar,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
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

const TREND_APPEARANCE = {
  IMPROVING: 'success',
  DECLINING: 'removed',
  STABLE: 'inprogress',
  BASELINE: 'new',
  NONE: 'default'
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

const SNAPSHOT_HEAD = {
  cells: [
    { key: 'captured', content: 'Captured (UTC)' },
    { key: 'policy', content: 'Policy' },
    { key: 'score', content: 'Avg Score' },
    { key: 'breakdown', content: 'Blocked / Caution / Ready' },
    { key: 'coverage', content: 'Owner / FixVer' }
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

  const handleSaveSnapshot = async () => {
    if (!projectKey) {
      return;
    }
    setBusyKey('snapshot');
    setActionNotice(null);
    try {
      const res = await invoke('saveProjectSnapshot', { projectKey, maxResults });
      if (!res || !res.ok) {
        setActionNotice({
          appearance: 'error',
          title: 'Snapshot save failed',
          body: res?.error || 'Could not persist snapshot in Forge KVS.'
        });
      } else {
        const deltaText =
          res.trend?.snapshotCount > 1
            ? ` Delta vs previous: ${res.trend.scoreDelta >= 0 ? '+' : ''}${res.trend.scoreDelta} pts.`
            : ' Baseline snapshot recorded.';
        setActionNotice({
          appearance: 'success',
          title: 'Release snapshot saved to Forge Storage',
          body: `Recorded ${projectKey} Avg Score ${res.snapshot.averageScore}/100 (${res.snapshot.verdict}).${deltaText}`
        });
        await loadProject(maxResults);
      }
    } catch (err) {
      setActionNotice({
        appearance: 'error',
        title: 'Snapshot save failed',
        body: err?.message || 'Unexpected error saving snapshot.'
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleChangePolicy = async (policyId) => {
    if (!projectKey) {
      return;
    }
    setBusyKey(`policy:${policyId}`);
    setActionNotice(null);
    try {
      const res = await invoke('setProjectPolicy', { projectKey, policyId });
      if (!res || !res.ok) {
        setActionNotice({
          appearance: 'error',
          title: 'Policy update failed',
          body: res?.error || 'Could not update governance policy.'
        });
      } else {
        setActionNotice({
          appearance: 'success',
          title: `Governance policy switched to ${res.policy.name}`,
          body: 'Updated policy persisted in Forge KVS and now governs Issue Panel, Project Radar, Rovo Agent, and MCP tools.'
        });
        await loadProject(maxResults);
      }
    } catch (err) {
      setActionNotice({
        appearance: 'error',
        title: 'Policy update failed',
        body: err?.message || 'Unexpected error updating policy.'
      });
    } finally {
      setBusyKey(null);
    }
  };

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
          <Text>Scanning live open issues and historical release baselines...</Text>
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
  const activePolicy = result?.policy;
  const policyPresets = result?.policyPresets || [];
  const snapshots = result?.snapshots || [];
  const trend = result?.trend || { snapshotCount: 0, direction: 'NONE', scoreDelta: 0 };
  const metrics = summary?.metrics || { assignedPct: 100, fixVersionPct: 100, totalBlockers: 0, commonSignals: [] };
  const allIssues = summary?.issues || [];
  const filteredIssues =
    filterVerdict === 'ALL'
      ? allIssues
      : allIssues.filter((item) => item.verdict === filterVerdict);

  const verdictChartData = [
    { verdict: 'BLOCKED', count: summary.breakdown.BLOCKED },
    { verdict: 'CAUTION', count: summary.breakdown.CAUTION },
    { verdict: 'READY', count: summary.breakdown.READY }
  ];

  const trendChartData = snapshots.map((snap, idx) => ({
    label: `#${idx + 1} ${snap.label}`,
    averageScore: snap.averageScore,
    series: 'Avg Confidence'
  }));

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

  const snapshotRows = [...snapshots].reverse().map((snap) => ({
    key: snap.id,
    cells: [
      { key: 'captured', content: <Text>{snap.label} UTC</Text> },
      { key: 'policy', content: <Lozenge appearance="inprogress">{snap.policyId}</Lozenge> },
      {
        key: 'score',
        content: (
          <Inline space="space.075" alignBlock="center">
            <Lozenge appearance={VERDICT_APPEARANCE[snap.verdict] || 'default'}>{snap.verdict}</Lozenge>
            <Badge appearance={snap.averageScore >= 80 ? 'added' : 'important'}>{snap.averageScore}</Badge>
          </Inline>
        )
      },
      {
        key: 'breakdown',
        content: (
          <Text>
            {snap.breakdown.BLOCKED} / {snap.breakdown.CAUTION} / {snap.breakdown.READY}
          </Text>
        )
      },
      {
        key: 'coverage',
        content: (
          <Text>
            {snap.assignedPct}% / {snap.fixVersionPct}%
          </Text>
        )
      }
    ]
  }));

  return (
    <Box padding="space.200">
      <Stack space="space.250">
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Stack space="space.050">
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Heading as="h2">Release Confidence Radar -- {summary.projectKey}</Heading>
              <Lozenge appearance={VERDICT_APPEARANCE[summary.verdict] || 'default'} isBold>
                {summary.verdict}
              </Lozenge>
              <Lozenge appearance="inprogress">{activePolicy?.name || 'Standard'}</Lozenge>
              {trend.snapshotCount > 0 && (
                <Lozenge appearance={TREND_APPEARANCE[trend.direction] || 'default'}>
                  {trend.snapshotCount === 1
                    ? '1 Baseline Saved'
                    : `${trend.direction} (${trend.scoreDelta >= 0 ? '+' : ''}${trend.scoreDelta} pts)`}
                </Lozenge>
              )}
            </Inline>
            <Text>
              Deterministic pre-release governance across {summary.totalScanned} active Jira issues (zero paid LLM calls).
            </Text>
          </Stack>
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <ButtonGroup>
              {[10, 15, 25].map((size) => (
                <Button
                  key={size}
                  appearance={maxResults === size ? 'primary' : 'default'}
                  onClick={() => setMaxResults(size)}
                  isDisabled={loading || busyKey !== null}
                >
                  Top {size}
                </Button>
              ))}
            </ButtonGroup>
            <Button
              appearance="primary"
              onClick={handleSaveSnapshot}
              isDisabled={loading || busyKey !== null}
            >
              {busyKey === 'snapshot' ? 'Saving...' : 'Save Snapshot'}
            </Button>
            <Button
              appearance="subtle"
              onClick={() => loadProject(maxResults)}
              isDisabled={loading || busyKey !== null}
            >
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

        <Tabs id="release-radar-tabs">
          <TabList>
            <Tab>Risk Radar ({allIssues.length})</Tab>
            <Tab>Trend &amp; Snapshots ({snapshots.length})</Tab>
            <Tab>Governance Policy</Tab>
          </TabList>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Stack space="space.250">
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

                <BarChart
                  data={verdictChartData}
                  xAccessor="verdict"
                  yAccessor="count"
                  colorAccessor="verdict"
                  title="Release Readiness Distribution"
                  subtitle={`Current distribution for ${summary.projectKey} under ${activePolicy?.name || 'Standard'}`}
                  height={220}
                />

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
                      External MCP clients (Claude Desktop, Cursor, Rovo Studio) and other Rovo agents (via rovo:skill) can invoke all 6 live governance tools via OAuth 2.1 at:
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
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Stack space="space.200">
                <Inline spread="space-between" alignBlock="center" shouldWrap>
                  <Stack space="space.050">
                    <Heading as="h4">Historical Release Confidence Trend (Forge KVS)</Heading>
                    <Text>
                      Save point-in-time baselines before release cuts to track improvement and expose trends via the get-release-trend MCP tool.
                    </Text>
                  </Stack>
                  <Button
                    appearance="primary"
                    onClick={handleSaveSnapshot}
                    isDisabled={loading || busyKey !== null}
                  >
                    {busyKey === 'snapshot' ? 'Saving...' : 'Save Current Snapshot'}
                  </Button>
                </Inline>

                {snapshots.length === 0 ? (
                  <SectionMessage title="No snapshots saved yet" appearance="information">
                    <Text>
                      Click &quot;Save Current Snapshot&quot; to record the first baseline for {summary.projectKey} in Forge Storage.
                    </Text>
                  </SectionMessage>
                ) : (
                  <Stack space="space.200">
                    {snapshots.length >= 2 && (
                      <LineChart
                        data={trendChartData}
                        xAccessor="label"
                        yAccessor="averageScore"
                        colorAccessor="series"
                        title="Average Confidence Score Over Time"
                        subtitle={`Last ${snapshots.length} saved release baselines for ${summary.projectKey}`}
                        height={240}
                      />
                    )}
                    <DynamicTable head={SNAPSHOT_HEAD} rows={snapshotRows} />
                  </Stack>
                )}
              </Stack>
            </Box>
          </TabPanel>

          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Stack space="space.200">
                <Stack space="space.050">
                  <Heading as="h4">Project Governance Policy ({summary.projectKey})</Heading>
                  <Text>
                    Changes persist in Forge Storage and immediately apply to Jira Issue Panel, Project Radar, Rovo Agent, and MCP tool calls.
                  </Text>
                </Stack>

                <Stack space="space.150">
                  {policyPresets.map((preset) => {
                    const isActive = activePolicy?.id === preset.id;
                    const isSavingThis = busyKey === `policy:${preset.id}`;
                    return (
                      <Box key={preset.id} xcss={cardStyle}>
                        <Stack space="space.100">
                          <Inline spread="space-between" alignBlock="center" shouldWrap>
                            <Inline space="space.100" alignBlock="center">
                              <Heading as="h5">{preset.name}</Heading>
                              {isActive && <Lozenge appearance="success" isBold>ACTIVE</Lozenge>}
                            </Inline>
                            <Button
                              appearance={isActive ? 'subtle' : 'primary'}
                              onClick={() => handleChangePolicy(preset.id)}
                              isDisabled={isActive || busyKey !== null}
                            >
                              {isActive ? 'Active Policy' : isSavingThis ? 'Applying...' : 'Activate Policy'}
                            </Button>
                          </Inline>
                          <Text>{preset.description}</Text>
                          <TagGroup>
                            <Tag text={`Min description: ${preset.minDescriptionChars} chars`} color="blueLight" />
                            <Tag text={`Stale window: ${preset.staleDaysThreshold} days`} color="blueLight" />
                            <Tag
                              text={preset.requireFixVersion ? 'Fix Version required' : 'Fix Version optional'}
                              color={preset.requireFixVersion ? 'yellowLight' : 'greenLight'}
                            />
                            <Tag
                              text={preset.requireLinkedDocs ? 'Confluence/PR doc required' : 'Docs optional'}
                              color={preset.requireLinkedDocs ? 'purpleLight' : 'greenLight'}
                            />
                          </TagGroup>
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              </Stack>
            </Box>
          </TabPanel>
        </Tabs>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ProjectRadarApp />
  </React.StrictMode>
);
