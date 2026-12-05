---
name: release-confidence-copilot
description: Evaluate live Jira and Confluence release readiness via the Release Confidence Copilot Atlassian Forge MCP server, track historical release trends, and close governance gaps with remediation checklists and release-gate labels.
---

# Release Confidence Copilot -- MCP Skill

Use this skill whenever an engineering team or release manager asks to assess whether a Jira issue or project is safe to ship, locate linked Confluence runbooks or blockers, review historical readiness trends, or apply pre-release governance actions.

## MCP Server Endpoint

Connect your MCP-compatible AI client (Claude Desktop, Claude Code, Cursor, VS Code, or Rovo Studio) via OAuth 2.1 to the app's Atlassian Forge MCP endpoint:

```text
https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113
```

Site administrators must enable **Expose tools to MCP-compatible apps** under **Atlassian Administration > Apps > Sites > [Site] > Connected apps > Release Confidence Copilot > Tools**. If the app is installed on both **Jira** and **Confluence**, enable the toggle on **both** product detail pages so `tools/list` succeeds without error `-32014`.

## Available MCP Tools

1. `inspect-issue-readiness` (`GET`)
   - Input: `{ "issueKey": "PROJ-123" }`
   - Evaluates the live Jira issue under the project's active Forge KVS governance policy, aggregates linked Jira Remote Links (PRs / Confluence docs) and matching Confluence pages, and returns score (`0..100`), verdict (`READY` / `CAUTION` / `BLOCKED`), signals, and passed checks.
2. `scan-project-risks` (`GET`)
   - Input: `{ "projectKey": "PROJ", "maxResults": 15 }`
   - Scans active issues in the project under the persisted governance policy and returns average score, verdict breakdown, ownership/Fix Version coverage metrics, and top risks.
3. `get-release-trend` (`GET`)
   - Input: `{ "projectKey": "PROJ" }`
   - Reads historical release baselines saved in Forge KVS, returning score/blocker deltas (`IMPROVING` / `DECLINING` / `STABLE` / `BASELINE`) and the active project governance policy.
4. `post-remediation-checklist` (`CREATE`)
   - Input: `{ "issueKey": "PROJ-123" }`
   - Evaluates the live issue and posts a structured Atlassian Document Format (ADF) remediation checklist comment directly to Jira as the signed-in user.
5. `sync-release-label` (`UPDATE`)
   - Input: `{ "issueKey": "PROJ-123" }`
   - Applies the matching governance label (`release-ready`, `release-caution`, or `release-blocked`) while preserving all unrelated labels.

## Recommended Agent Workflow

1. **Triage with context (read-only)**: Call `scan-project-risks` and `get-release-trend` for a project-wide release review, or `inspect-issue-readiness` for a single ticket (including connected Confluence/PR evidence).
2. **Present actionable evidence**: Report score, verdict, active policy, score delta vs last baseline, connected docs, and prioritized fixes.
3. **Close the loop with user consent (write actions)**: When asked to document gaps or apply release gate labels in Jira, call `post-remediation-checklist` and/or `sync-release-label`, then confirm the resulting comment ID or applied label.
