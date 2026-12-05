---
name: release-confidence-copilot
description: Evaluate Jira issue and project release readiness via the Release Confidence Copilot Atlassian Forge MCP server, identify blockers, and close governance gaps with remediation checklists and release-gate labels.
---

# Release Confidence Copilot -- MCP Skill

Use this skill whenever an engineering team or release manager asks to assess whether a Jira issue or project is safe to ship, find hidden release blockers, or apply pre-release governance actions.

## MCP Server Endpoint

Connect your MCP-compatible AI client (Claude Desktop, Claude Code, Cursor, VS Code, or Rovo Studio) via OAuth 2.1 to the app's Atlassian Forge MCP endpoint:

```text
https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113
```

Site administrators must enable **Expose tools to MCP-compatible apps** under **Atlassian Administration > Apps > Sites > [Site] > Connected apps > Release Confidence Copilot > Tools**.

## Available MCP Tools

1. `inspect-issue-readiness` (`GET`)
   - Input: `{ "issueKey": "PROJ-123" }`
   - Returns deterministic score (`0..100`), verdict (`READY` / `CAUTION` / `BLOCKED`), live Jira metadata, risk signals, and passed checks.
2. `scan-project-risks` (`GET`)
   - Input: `{ "projectKey": "PROJ", "maxResults": 15 }`
   - Scans open issues in the project and returns average score, verdict breakdown, ownership and Fix Version coverage metrics, and top risks.
3. `post-remediation-checklist` (`CREATE`)
   - Input: `{ "issueKey": "PROJ-123" }`
   - Evaluates the live issue and posts a structured Atlassian Document Format (ADF) remediation checklist comment directly to Jira as the signed-in user.
4. `sync-release-label` (`UPDATE`)
   - Input: `{ "issueKey": "PROJ-123" }`
   - Applies the matching governance label (`release-ready`, `release-caution`, or `release-blocked`) while preserving all existing non-governance labels.

## Recommended Agent Workflow

1. **Triage first (read-only)**: Start with `scan-project-risks` for a project-wide release review, or `inspect-issue-readiness` for a single ticket.
2. **Explain evidence clearly**: Report exact score, verdict, unresolved blockers, missing owner/Fix Version/verification notes, and concrete remediation steps.
3. **Act only with user intent (write actions)**: When the user asks to document risks or gate a release in Jira, call `post-remediation-checklist` and/or `sync-release-label`, then confirm the resulting comment ID or applied label.
