import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  DynamicTable,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tag,
  TagGroup,
  Text,
  useProductContext
} from '@forge/react';
import { invoke } from '@forge/bridge';

const VERDICT_APPEARANCE = {
  READY: 'success',
  CAUTION: 'moved',
  BLOCKED: 'removed'
};

const SEVERITY_APPEARANCE = {
  high: 'removed',
  medium: 'moved',
  low: 'default'
};

const SIGNAL_HEAD = {
  cells: [
    { key: 'severity', content: 'Severity' },
    { key: 'signal', content: 'Risk Signal' },
    { key: 'action', content: 'Recommended Fix' }
  ]
};

const App = () => {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key || null;

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  const loadReadiness = useCallback(async () => {
    if (!issueKey) {
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await invoke('getIssueReadiness', { issueKey });
      if (!response || !response.ok) {
        setErrorMsg(response?.error || 'Unable to inspect this Jira issue.');
        setResult(null);
      } else {
        setResult(response);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unexpected error calling Forge resolver.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [issueKey]);

  useEffect(() => {
    loadReadiness();
  }, [loadReadiness]);

  if (!context || (loading && !result)) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="small" />
        <Text>Inspecting live Jira context for release readiness...</Text>
      </Inline>
    );
  }

  if (errorMsg) {
    return (
      <Stack space="space.150">
        <SectionMessage title="Release Readiness Check Failed" appearance="error">
          <Text>{errorMsg}</Text>
        </SectionMessage>
        <Inline>
          <Button appearance="primary" onClick={loadReadiness}>
            Retry
          </Button>
        </Inline>
      </Stack>
    );
  }

  const report = result?.report;
  const meta = report?.metadata;
  const signals = report?.signals || [];
  const passedChecks = report?.passedChecks || [];
  const verdictAppearance = VERDICT_APPEARANCE[report?.verdict] || 'default';

  const signalRows = signals.map((signal) => ({
    key: signal.id,
    cells: [
      {
        key: 'severity',
        content: (
          <Lozenge appearance={SEVERITY_APPEARANCE[signal.severity] || 'default'}>
            {signal.severity.toUpperCase()}
          </Lozenge>
        )
      },
      {
        key: 'signal',
        content: (
          <Stack space="space.050">
            <Text>
              <Strong>{signal.title}</Strong>
            </Text>
            <Text>{signal.detail}</Text>
          </Stack>
        )
      },
      {
        key: 'action',
        content: <Text>{signal.recommendation}</Text>
      }
    ]
  }));

  return (
    <Box padding="space.100">
      <Stack space="space.200">
        <Inline spread="space-between" alignBlock="center">
          <Inline space="space.100" alignBlock="center">
            <Heading as="h4">Release Confidence Copilot</Heading>
            <Lozenge appearance={verdictAppearance} isBold>
              {report.verdict}
            </Lozenge>
            <Badge appearance={report.score >= 80 ? 'added' : 'important'}>
              {report.score}
            </Badge>
          </Inline>
          <Button appearance="subtle" onClick={loadReadiness} isDisabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh'}
          </Button>
        </Inline>

        <Inline space="space.150" shouldWrap>
          <Text>
            <Strong>Issue:</Strong> {meta.key}
          </Text>
          <Text>
            <Strong>Status:</Strong> {meta.status}
          </Text>
          <Text>
            <Strong>Priority:</Strong> {meta.priority}
          </Text>
          <Text>
            <Strong>Owner:</Strong> {meta.assignee}
          </Text>
          <Text>
            <Strong>Subtasks:</Strong> {meta.subtaskSummary}
          </Text>
          <Text>
            <Strong>Fix Version:</Strong>{' '}
            {meta.fixVersions.length > 0 ? meta.fixVersions.join(', ') : 'None'}
          </Text>
        </Inline>

        {signals.length === 0 ? (
          <SectionMessage title="All deterministic release checks passed" appearance="success">
            <Text>
              No blocking links, missing owners, or context gaps detected for {meta.key}.
            </Text>
          </SectionMessage>
        ) : (
          <Stack space="space.100">
            <Heading as="h5">Risk Signals ({signals.length})</Heading>
            <DynamicTable head={SIGNAL_HEAD} rows={signalRows} />
          </Stack>
        )}

        {passedChecks.length > 0 && (
          <Stack space="space.075">
            <Text>
              <Strong>Passed Checks</Strong>
            </Text>
            <TagGroup>
              {passedChecks.map((check) => (
                <Tag key={check} text={check} color="greenLight" />
              ))}
            </TagGroup>
          </Stack>
        )}

        <Text>
          Shared with Rovo Agent (<Strong>{result.integrations.rovoAgent}</Strong>) and MCP tools:{' '}
          {result.integrations.mcpTools.join(', ')}.
        </Text>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
