# Release Confidence Copilot (Atlassian Forge)

An Atlassian Forge app for software teams built for Codegeist 2026 (*Build with context. Ship with confidence*). It evaluates live Jira release readiness with deterministic engineering governance checks (zero paid `@forge/llm` API calls, **Runs on Atlassian** compliant) and closes release gaps across Jira UI, Rovo Agent, and Atlassian MCP.

## Capabilities

1. **Jira Issue Panel (`jira:issuePanel`, UI Kit)** -- Live Release Confidence Score, verdict (`READY` / `CAUTION` / `BLOCKED`), confidence progress bar, issue metadata & labels, risk signals table, and one-click governance actions (`Post Checklist`, `Sync Label`, `Refresh`).
2. **Jira Project Release Radar (`jira:projectPage`, UI Kit)** -- Project-wide dashboard scanning active issues via Jira Cloud `/rest/api/3/search/jql`, showing average readiness score, verdict breakdown, ownership and Fix Version coverage KPIs, verdict filters, and per-issue remediation buttons.
3. **Rovo Agent (`rovo:agent`)** -- `Release Confidence Copilot`, bound to 4 reusable Jira governance actions (`inspect-issue-readiness`, `scan-project-risks`, `post-remediation-checklist`, `sync-release-label`).
4. **Atlassian MCP Server (`rovo:mcp`) + Agent Skill** -- Exposes the same 4 actions as OAuth 2.1 MCP tools at:
   `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`
   Paired with a ready-to-use third-party agent skill in `skills/release-confidence-copilot/SKILL.md`.

## Security & Cost Architecture

- All Jira REST API v3 calls execute via `api.asUser().requestJira(...)`, strictly inheriting the invoking user's permissions.
- Minimal OAuth scopes: `read:jira-work` and `write:jira-work`.
- Pure Forge runtime with zero external servers and zero `@forge/llm` token billing.

## Local Verification & Deployment

```bash
npm install
npm test
npm run lint
forge lint
forge deploy --non-interactive -e development
forge install --upgrade --non-interactive --demo-site --product jira -e development --confirm-scopes
```

> Tip: If your environment routes HTTPS through a local proxy with Node.js 24, prefix Forge CLI commands with `NODE_USE_ENV_PROXY=1`.
