# Release Confidence Copilot (Atlassian Forge)

An Atlassian Forge app for software teams built for Codegeist 2026 (*Build with context. Ship with confidence*). It combines live Jira issue context, connected Confluence runbooks/PR links, cross-product release snapshots, and customizable governance policies with deterministic risk scoring (zero paid `@forge/llm` API calls, **Runs on Atlassian** compliant).

## Quick Install (Production -- Jira & Confluence)

- **One-Click Public Installation Link:** [Install Release Confidence Copilot](https://developer.atlassian.com/console/install/98276fdc-929f-43d0-9218-c8bce10c9113?signature=AYABeBSwXtkdwcqoBpXu5jxi4%2FkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB9qSMNLEMwl6otxjHeKUZZAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDA%2FBnR4RKsaaDO6UKwIBEIA7w8uibs2lyQQUb1REfULmYIoiA6pkJ3G%2BYC6Rk%2F5J1g9%2BXU2ES0%2Bv0zExYU9YWoB%2FODTglC34QNo7Gm8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFx%2BHaI1dytw%2BkJ%2FomY0hWcAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMsTb8LvKkzrTcm5DgAgEQgDv1%2BxObOfIkpMJ4MHcZzMlP26n4nwYbupRw6%2FPpVmwf3Vw6wxCCwQI5FzV1WB72KWhZotYAOs9fFyA8swAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXRFYPFaBScqIZ%2FegPprgs4AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzppsXntvg09m7KU0ACARCAO9MgUaSkWNQfZgWCG9UxYM2jQ58MaAGHxiE2z7xNy19hhD24EIg0rggTPbbpbb2mQ5TAhnkzbslYQ8fZAgAAAAAMAAAQAAAAAAAAAAAAAAAAACbaZpwlV2z9iibmOyylpe%2F%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKfQyLfD32IVIHmJidMjm24%2BvN8pcyRNRjlV89un6ANngfQkxHvTeE0iUV2RgyS0EI3tAHo0zb8LoyFA8MCNxevKHE%3D&product=jira&product=confluence)
- **Judges Testing Guide:** [docs/JUDGES_GUIDE.md](docs/JUDGES_GUIDE.md)
- **External Agent MCP Skill:** [skills/release-confidence-copilot/SKILL.md](skills/release-confidence-copilot/SKILL.md)
- **Privacy Policy:** [PRIVACY.md](PRIVACY.md)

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
- Cross-product state sync: project snapshots and governance policies are dual-persisted to **Jira Project Entity Properties** (primary, shared across Jira UI, Rovo Agent, Confluence, and external MCP clients) with automatic **Forge KVS** fallback.
- Scopes: `read:jira-work`, `write:jira-work`, `read:project.property:jira`, `write:project.property:jira`, `storage:app`, `search:confluence`, `read:confluence-content.summary` (Confluence lookup degrades gracefully on Jira-only sites).
- Pure Forge runtime with zero external servers and zero `@forge/llm` billing (**Runs on Atlassian** eligible).

## Enabling External MCP Access (Important for Multi-Product Sites)

External `rovo:mcp` tool exposure is opt-in per installation in Atlassian Administration:

1. Open **Atlassian Administration > Apps > Sites > [Your Site] > Connected apps**.
2. Open **Release Confidence Copilot** for **Jira**, scroll to **Tools**, and enable **Expose tools to MCP-compatible apps**.
3. If you also installed the app on **Confluence**, open **Release Confidence Copilot** for **Confluence** and enable **Expose tools to MCP-compatible apps** there as well (otherwise `tools/list` returns `-32014`).
4. Connect any OAuth 2.1 MCP client (MCP Inspector, Claude Desktop, Claude Code, Cursor, Rovo Studio) to `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`.

## Local Verification & Deployment

```bash
npm install
npm test
npm run lint
forge lint
forge deploy --non-interactive -e production
forge install --non-interactive --site <your-site>.atlassian.net --product jira -e production --confirm-scopes
forge install --non-interactive --site <your-site>.atlassian.net --product confluence -e production --confirm-scopes
```

> Tip: If your environment routes HTTPS through a local proxy with Node.js 24, prefix Forge CLI commands with `NODE_USE_ENV_PROXY=1`.
