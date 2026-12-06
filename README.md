# Release Confidence Copilot (Atlassian Forge)

An Atlassian Forge app for software teams built for **Codegeist 2026** (*Build with context. Ship with confidence*). It aggregates live Jira issue context, connected Confluence runbooks/PR links, customizable governance policies, and cross-product release baselines into a deterministic risk engine -- with **zero external servers**, **zero paid `@forge/llm` API calls**, and **Runs on Atlassian** eligibility.

## Quick Install (Production v2.1.0 -- Jira & Confluence)

- **One-Click Public Installation Link:** [Install Release Confidence Copilot](https://developer.atlassian.com/console/install/98276fdc-929f-43d0-9218-c8bce10c9113?signature=AYABeBSwXtkdwcqoBpXu5jxi4%2FkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB9qSMNLEMwl6otxjHeKUZZAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDA%2FBnR4RKsaaDO6UKwIBEIA7w8uibs2lyQQUb1REfULmYIoiA6pkJ3G%2BYC6Rk%2F5J1g9%2BXU2ES0%2Bv0zExYU9YWoB%2FODTglC34QNo7Gm8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFx%2BHaI1dytw%2BkJ%2FomY0hWcAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMsTb8LvKkzrTcm5DgAgEQgDv1%2BxObOfIkpMJ4MHcZzMlP26n4nwYbupRw6%2FPpVmwf3Vw6wxCCwQI5FzV1WB72KWhZotYAOs9fFyA8swAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXRFYPFaBScqIZ%2FegPprgs4AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzppsXntvg09m7KU0ACARCAO9MgUaSkWNQfZgWCG9UxYM2jQ58MaAGHxiE2z7xNy19hhD24EIg0rggTPbbpbb2mQ5TAhnkzbslYQ8fZAgAAAAAMAAAQAAAAAAAAAAAAAAAAACbaZpwlV2z9iibmOyylpe%2F%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKfQyLfD32IVIHmJidMjm24%2BvN8pcyRNRjlV89un6ANngfQkxHvTeE0iUV2RgyS0EI3tAHo0zb8LoyFA8MCNxevKHE%3D&product=jira&product=confluence)
- **Remote Atlassian MCP Server (`rovo:mcp`):** `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`
- **Judges Testing Guide:** [docs/JUDGES_GUIDE.md](docs/JUDGES_GUIDE.md)
- **Rovo Skill & External MCP Skill:** [skills/release-confidence-copilot/SKILL.md](skills/release-confidence-copilot/SKILL.md)
- **Privacy Policy:** [PRIVACY.md](PRIVACY.md)

## Architecture

```mermaid
flowchart LR
  subgraph Surfaces["User & AI Surfaces"]
    UI1["Jira Issue Panel\n(jira:issuePanel · UI Kit)"]
    UI2["Project Release Radar\n(jira:projectPage · Charts & Tabs)"]
    RA["Rovo Agent & Skill\n(rovo:agent · rovo:skill)"]
    MCP["External MCP Clients\n(rovo:mcp · OAuth 2.1 · SKILL.md)"]
  end

  subgraph Engine["Native Atlassian Forge (Runs on Atlassian)"]
    ACT["6 Shared Governance Actions\ninspect · scan · trend · enrich · checklist · label"]
    CORE["Deterministic Scoring & Policy Engine\n(13/13 Unit Tests · $0 LLM Cost)"]
  end

  subgraph Data["Atlassian Cloud Data (api.asUser)"]
    JIRA["Jira Cloud REST v3\nIssues · Links · /search/jql · Comments"]
    CONF["Confluence Cloud\nCQL Runbook Discovery"]
    STORE["Cross-Product Shared Storage\nJira Project Properties + Forge KVS"]
  end

  UI1 --> CORE
  UI2 --> CORE
  RA --> ACT
  MCP --> ACT
  ACT --> CORE
  CORE --> JIRA
  CORE --> CONF
  CORE --> STORE
```

## Live Production Screenshots

### 1. Jira Issue Panel -- Live Confluence Context & One-Click Yellow-to-Green Fix
![Jira Issue Panel after one-click enrichment and label sync](docs/images/issue-panel-ready.png)

### 2. Project Release Radar -- KPIs, Native `BarChart` & Historical `LineChart`
![Project Release Radar KPIs and BarChart](docs/images/project-radar-charts.png)
![Trend and Snapshots LineChart](docs/images/project-radar-trend.png)

### 3. Native Rovo Agent (`rovo:agent` + `rovo:skill`)
![Rovo Agent returning live cross-product trend deltas](docs/images/rovo-agent-trend.png)

### 4. External Atlassian MCP Server (`rovo:mcp` -- 6 Clean Production Tools over OAuth 2.1)
![Official MCP Inspector executing production get-release-trend](docs/images/mcp-inspector-production.png)

## Capabilities

1. **Jira Issue Panel (`jira:issuePanel`, UI Kit)** -- Live Release Confidence Score (`0..100`), verdict (`READY` / `CAUTION` / `BLOCKED`), active policy badge, aligned metadata & labels, **Connected Context** card (Jira Remote Links + live Confluence CQL discovery with graceful Jira-only fallback), risk signals table, and one-click fixes:
   - **`Add Context Template`** (`enrich-release-context`): non-destructively appends a Verification & Rollback block referencing linked runbooks, elevating incomplete issues from `CAUTION` to `READY` live.
   - **`Post Checklist`** (`post-remediation-checklist`): writes a structured ADF remediation checklist comment as the invoking user.
   - **`Sync Label`** (`sync-release-label`): idempotently applies `release-ready` / `release-caution` / `release-blocked` for JQL release gating while preserving unrelated labels.
2. **Jira Project Release Radar (`jira:projectPage`, UI Kit)** -- Three-tab governance hub:
   - **Risk Radar**: 4 KPI cards, native UI Kit `BarChart`, verdict filters, clickable issue links, and per-row remediation actions.
   - **Trend & Snapshots**: baseline capture (`Save Snapshot`), delta indicator (`IMPROVING` / `DECLINING`), native UI Kit `LineChart`, and history table.
   - **Governance Policy**: per-project presets (`Standard Engineering`, `Strict Production Gate`, `Rapid Prototype`) persisted across UI, Rovo, and MCP.
3. **Rovo Agent (`rovo:agent`) & Reusable Rovo Skill (`rovo:skill`)** -- `Release Confidence Copilot` agent plus `release-readiness-skill` (`skills/release-confidence-copilot/SKILL.md`), allowing any Rovo Studio agent to invoke all 6 deterministic actions.
4. **Atlassian MCP Server (`rovo:mcp`)** -- Exposes all 6 actions via OAuth 2.1 at `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`.

## Security & Cost Architecture

- All Jira and Confluence API calls execute via `api.asUser()`, strictly inheriting each invoking user's permissions.
- Cross-product state sync: project snapshots and governance policies dual-persist to **Jira Project Entity Properties** (primary, shared across Jira UI, Rovo Agent, Confluence, and external MCP clients) with automatic **Forge KVS** fallback.
- Minimal scopes: `read:jira-work`, `write:jira-work`, `read:project.property:jira`, `write:project.property:jira`, `storage:app`, `search:confluence`, `read:confluence-content.summary`.
- Zero external servers and zero `@forge/llm` billing (**Runs on Atlassian** eligible).

## Enabling External MCP Access (Important for Multi-Product Sites)

External `rovo:mcp` tool exposure is opt-in per installation in Atlassian Administration:

1. Open **Atlassian Administration > Apps > Sites > [Your Site] > Connected apps**.
2. Open **Release Confidence Copilot** for **Jira**, scroll to **Tools**, and enable **Expose tools to MCP-compatible apps**.
3. If you also installed the app on **Confluence**, open **Release Confidence Copilot** for **Confluence** and enable **Expose tools to MCP-compatible apps** there as well (otherwise `tools/list` returns `-32014`).
4. Connect any OAuth 2.1 MCP client (MCP Inspector, Claude Desktop, Claude Code, Cursor, Rovo Studio) to `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`.

## Local Verification & Deployment

```bash
npm install
npm test          # 13/13 deterministic unit tests
npm run lint      # ESLint
forge lint -e production
forge deploy --non-interactive -e production
```

> Tip: If your environment routes HTTPS through a local proxy with Node.js 24, prefix Forge CLI commands with `NODE_USE_ENV_PROXY=1`.

### Verified Output Samples (Production v2.1.0)

```text
$ npm test
# tests 13 | pass 13 | fail 0

$ forge lint -e production
No issues found.
```

Sample live response from `get-release-trend` via the official OAuth 2.1 MCP Inspector against `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`:

```json
{
  "ok": true,
  "source": "jira-project-property",
  "projectKey": "REL",
  "policy": { "id": "standard", "name": "Standard Engineering" },
  "trend": {
    "snapshotCount": 2,
    "direction": "IMPROVING",
    "scoreDelta": 13,
    "latest": { "averageScore": 88, "totalScanned": 6 }
  }
}
```
