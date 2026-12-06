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

const cardStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'border.radius.200',
  padding: 'space.150'
});

const contextCardStyle = xcss({
  backgroundColor: 'elevation.surface.raised',
  borderColor: 'color.border',
  borderWidth: 'border.width',
  borderStyle: 'solid',
  borderRadius: 'border.radius.200',
  padding: 'space.150'
});

const App = () => {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key || null;
  const siteUrl = context?.siteUrl || '';

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [busyAction, setBusyAction] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);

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

  const handlePostChecklist = async () => {
    if (!issueKey) {
      return;
    }
    setBusyAction('checklist');
    setActionNotice(null);
    try {
      const res = await invoke('postRemediationChecklist', { issueKey });
      if (!res || !res.ok) {
        setActionNotice({
          appearance: 'error',
          title: 'Checklist comment failed',
          body: res?.error || 'Could not post comment to Jira.'
        });
      } else {
        setActionNotice({
          appearance: 'success',
          title: 'Checklist posted to Jira',
          body: `Posted structured remediation checklist to ${res.issueKey} (Comment ID: ${res.commentId || 'created'}).`
        });
        await loadReadiness();
      }
    } catch (err) {
      setActionNotice({
        appearance: 'error',
        title: 'Checklist comment failed',
        body: err?.message || 'Unexpected error posting checklist.'
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncLabel = async () => {
    if (!issueKey) {
      return;
    }
    setBusyAction('label');
    setActionNotice(null);
    try {
      const res = await invoke('syncReleaseLabel', { issueKey });
      if (!res || !res.ok) {
        setActionNotice({
          appearance: 'error',
          title: 'Governance label sync failed',
          body: res?.error || 'Could not update Jira labels.'
        });
      } else {
        setActionNotice({
          appearance: 'success',
          title: res.changed ? 'Governance label applied' : 'Governance label already up to date',
          body: `${res.issueKey} now carries "${res.appliedLabel}" for JQL release-gate filtering.`
        });
        await loadReadiness();
      }
    } catch (err) {
      setActionNotice({
        appearance: 'error',
        title: 'Governance label sync failed',
        body: err?.message || 'Unexpected error syncing label.'
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleEnrichContext = async () => {
    if (!issueKey) {
      return;
    }
    setBusyAction('enrich');
    setActionNotice(null);
    try {
      const res = await invoke('enrichReleaseContext', { issueKey });
      if (!res || !res.ok) {
        setActionNotice({
          appearance: 'error',
          title: 'Context template update failed',
          body: res?.error || 'Could not append verification and rollback template.'
        });
      } else if (!res.appended) {
        setActionNotice({
          appearance: 'information',
          title: 'Release context template already present',
          body: `${res.issueKey} already includes the Release Readiness Context section.`
        });
      } else {
        setActionNotice({
          appearance: 'success',
          title: `Readiness improved: ${res.beforeScore} (${res.beforeVerdict}) -> ${res.afterScore} (${res.afterVerdict})`,
          body: `Appended Verification & Rollback checklist to ${res.issueKey} description using linked runbook context.`
        });
        await loadReadiness();
      }
    } catch (err) {
      setActionNotice({
        appearance: 'error',
        title: 'Context template update failed',
        body: err?.message || 'Unexpected error enriching description.'
      });
    } finally {
      setBusyAction(null);
    }
  };

  if (!context || (loading && !result)) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner size="small" />
        <Text>Inspecting live Jira and Confluence context for release readiness...</Text>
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
  const labels = meta?.labels || [];
  const ctxDocs = report?.contextEvidence || {
    confluenceAvailable: false,
    links: [],
    confluencePages: [],
    totalDocsCount: 0
  };
  const verdictAppearance = VERDICT_APPEARANCE[report?.verdict] || 'default';
  const needsContextTemplate = signals.some(
    (s) => s.id === 'thin-description' || s.id === 'missing-verification-notes'
  );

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

  const resolveDocHref = (rawUrl) => {
    if (!rawUrl) {
      return '';
    }
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }
    return siteUrl ? `${siteUrl}${rawUrl}` : rawUrl;
  };

  return (
    <Box padding="space.100">
      <Stack space="space.200">
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Heading as="h4">Release Confidence Copilot</Heading>
            <Lozenge appearance={verdictAppearance} isBold>
              {report.verdict}
            </Lozenge>
            <Badge appearance={report.score >= 80 ? 'added' : 'important'}>
              {report.score}
            </Badge>
            <Lozenge appearance="inprogress">{report.policy?.name || 'Standard'}</Lozenge>
          </Inline>
          <ButtonGroup>
            {needsContextTemplate && (
              <Button
                appearance="primary"
                onClick={handleEnrichContext}
                isDisabled={loading || busyAction !== null}
              >
                {busyAction === 'enrich' ? 'Adding Template...' : 'Add Context Template'}
              </Button>
            )}
            <Button
              appearance={needsContextTemplate ? 'default' : 'primary'}
              onClick={handlePostChecklist}
              isDisabled={loading || busyAction !== null}
            >
              {busyAction === 'checklist' ? 'Posting...' : 'Post Checklist'}
            </Button>
            <Button
              appearance="default"
              onClick={handleSyncLabel}
              isDisabled={loading || busyAction !== null}
            >
              {busyAction === 'label' ? 'Syncing...' : `Sync Label (${report.recommendedLabel})`}
            </Button>
            <Button
              appearance="subtle"
              onClick={loadReadiness}
              isDisabled={loading || busyAction !== null}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </Button>
          </ButtonGroup>
        </Inline>

        <ProgressBar
          ariaLabel="Release readiness confidence score"
          value={Math.max(0, Math.min(1, report.score / 100))}
          appearance={report.score >= 80 ? 'success' : 'default'}
        />

        {actionNotice && (
          <SectionMessage title={actionNotice.title} appearance={actionNotice.appearance}>
            <Text>{actionNotice.body}</Text>
          </SectionMessage>
        )}

        <Box xcss={cardStyle}>
          <Stack space="space.100">
            <Inline space="space.200" alignBlock="center" shouldWrap>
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
            </Inline>
            <Inline space="space.200" alignBlock="center" shouldWrap>
              <Text>
                <Strong>Subtasks:</Strong> {meta.subtaskSummary}
              </Text>
              <Text>
                <Strong>Fix Version:</Strong>{' '}
                {meta.fixVersions.length > 0 ? meta.fixVersions.join(', ') : 'None'}
              </Text>
              <Text>
                <Strong>Comments:</Strong> {meta.commentCount}
              </Text>
            </Inline>
            {labels.length > 0 && (
              <Inline space="space.075" alignBlock="center" shouldWrap>
                <Text>
                  <Strong>Labels:</Strong>
                </Text>
                <TagGroup>
                  {labels.map((label) => (
                    <Tag key={label} text={label} color="blueLight" />
                  ))}
                </TagGroup>
              </Inline>
            )}
          </Stack>
        </Box>

        <Box xcss={contextCardStyle}>
          <Stack space="space.100">
            <Inline spread="space-between" alignBlock="center" shouldWrap>
              <Heading as="h5">
                Connected Context (Confluence &amp; Remote Links: {ctxDocs.totalDocsCount})
              </Heading>
              <Lozenge appearance={ctxDocs.confluenceAvailable ? 'success' : 'default'}>
                {ctxDocs.confluenceAvailable ? 'Confluence Connected' : 'Jira Links Only'}
              </Lozenge>
            </Inline>
            {ctxDocs.totalDocsCount === 0 ? (
              <Text>
                No linked PRs or matching Confluence runbooks detected yet for {meta.key}.
              </Text>
            ) : (
              <Stack space="space.075">
                {ctxDocs.links.map((item) => (
                  <Inline key={item.url} space="space.100" alignBlock="center" shouldWrap>
                    <Lozenge appearance="new">{item.kind}</Lozenge>
                    <Link href={resolveDocHref(item.url)} openNewTab>
                      {item.title}
                    </Link>
                  </Inline>
                ))}
                {ctxDocs.confluencePages.map((page) => (
                  <Inline key={page.id} space="space.100" alignBlock="center" shouldWrap>
                    <Lozenge appearance="inprogress">Confluence · {page.space}</Lozenge>
                    {page.url ? (
                      <Link href={resolveDocHref(page.url)} openNewTab>
                        {page.title}
                      </Link>
                    ) : (
                      <Text>{page.title}</Text>
                    )}
                  </Inline>
                ))}
              </Stack>
            )}
          </Stack>
        </Box>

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
          Connected to Rovo Agent (<Strong>{result.integrations.rovoAgent}</Strong>) and MCP server{' '}
          <Code>{result.integrations.mcpEndpoint}</Code>.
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
