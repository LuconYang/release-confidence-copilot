# Release Confidence Copilot (Atlassian Forge)

An Atlassian Forge app for software teams built for Codegeist 2026. It evaluates live Jira release readiness using deterministic engineering governance checks (without paid `@forge/llm` API calls) and exposes the same real-time Jira inspection engine across:

1. **Jira Issue Panel (`jira:issuePanel`, UI Kit)** -- Live Release Confidence Score, verdict (`READY` / `CAUTION` / `BLOCKED`), issue context summary, risk signals table, and refresh action.
2. **Rovo Agent (`rovo:agent`)** -- `Release Confidence Copilot`, connected to reusable Jira inspection actions (`inspect-issue-readiness`, `scan-project-risks`).
3. **Atlassian MCP Server (`rovo:mcp`)** -- Exposes `inspect-issue-readiness` and `scan-project-risks` as MCP tools for Rovo Studio and MCP-compatible AI clients, inheriting each invoking user's Jira permissions (`api.asUser()`).

## Prerequisites

- Node.js 24 LTS (`>= 24.22.1`) or Node.js 22 LTS (`>= 22.23.4`)
- Atlassian Forge CLI (`npm install -g @forge/cli@latest`)
- Authenticated Atlassian account (`forge login`)

## Local Verification & Deployment

```bash
npm install
npm test
npm run lint
forge lint
forge deploy --non-interactive -e development
forge install --non-interactive --demo-site --product jira -e development --confirm-scopes
```
