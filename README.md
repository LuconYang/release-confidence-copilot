# Release Confidence Copilot (Atlassian Forge)

An Atlassian Forge app for software teams built for Codegeist 2026 (*Build with context. Ship with confidence*). It combines live Jira issue context, connected Confluence runbooks/PR links, Forge KVS historical release snapshots, and customizable governance policies with deterministic risk scoring (zero paid `@forge/llm` API calls, **Runs on Atlassian** compliant).

## Capabilities

1. **Jira Issue Panel (`jira:issuePanel`, UI Kit)** -- Live Release Confidence Score, verdict (`READY` / `CAUTION` / `BLOCKED`), active policy badge, aligned issue metadata & labels, **Connected Context** card (Jira Remote Links + live Confluence page search with graceful fallback), risk signals table, and one-click governance actions (`Post Checklist`, `Sync Label`, `Refresh`).
2. **Jira Project Release Radar (`jira:projectPage`, UI Kit)** -- Multi-tab project dashboard:
   - **Risk Radar**: 4 KPI cards, native `BarChart` readiness distribution, verdict filters, clickable issue links, and per-row remediation buttons.
   - **Trend & Snapshots**: Forge KVS baseline storage (`Save Snapshot`), delta indicator, native `LineChart` score trend over time, and snapshot history table.
   - **Governance Policy**: Persisted per-project presets (`Standard Engineering`, `Strict Production Gate`, `Rapid Prototype`) shared across UI, Rovo Agent, and MCP tools.
3. **Rovo Agent (`rovo:agent`)** -- `Release Confidence Copilot`, bound to 5 reusable actions (`inspect-issue-readiness`, `scan-project-risks`, `get-release-trend`, `post-remediation-checklist`, `sync-release-label`).
4. **Atlassian MCP Server (`rovo:mcp`) + Agent Skill** -- Exposes all 5 actions via OAuth 2.1 at:
   `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`
   Paired with a reusable third-party agent skill in `skills/release-confidence-copilot/SKILL.md`.

## Security & Cost Architecture

- All Jira and Confluence API calls execute via `api.asUser()`, strictly inheriting each user's Atlassian permissions.
- Scopes: `read:jira-work`, `write:jira-work`, `storage:app`, `search:confluence`, `read:confluence-content.summary` (Confluence lookup degrades gracefully on Jira-only sites).
- Pure Forge runtime with Forge KVS (`@forge/kvs`), zero external servers, and zero `@forge/llm` billing.

## Local Verification & Deployment

```bash
npm install
npm test
npm run lint
forge lint
forge deploy --non-interactive -e development
forge install --upgrade --non-interactive --demo-site --product jira -e development --confirm-scopes
forge install --non-interactive --demo-site --product confluence -e development --confirm-scopes
```

> Tip: If your environment routes HTTPS through a local proxy with Node.js 24, prefix Forge CLI commands with `NODE_USE_ENV_PROXY=1`.
