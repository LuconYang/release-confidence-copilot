# Judges Testing Guide -- Release Confidence Copilot

Thank you for reviewing **Release Confidence Copilot** for Codegeist 2026! Everything runs natively on Atlassian Forge (**Runs on Atlassian** eligible, zero external backend, zero paid LLM APIs).

## 1. Install the App

- **Public Installation Link (Production -- Jira & Confluence):**
  https://developer.atlassian.com/console/install/98276fdc-929f-43d0-9218-c8bce10c9113?signature=AYABeBSwXtkdwcqoBpXu5jxi4%2FkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB9qSMNLEMwl6otxjHeKUZZAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDA%2FBnR4RKsaaDO6UKwIBEIA7w8uibs2lyQQUb1REfULmYIoiA6pkJ3G%2BYC6Rk%2F5J1g9%2BXU2ES0%2Bv0zExYU9YWoB%2FODTglC34QNo7Gm8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFx%2BHaI1dytw%2BkJ%2FomY0hWcAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMsTb8LvKkzrTcm5DgAgEQgDv1%2BxObOfIkpMJ4MHcZzMlP26n4nwYbupRw6%2FPpVmwf3Vw6wxCCwQI5FzV1WB72KWhZotYAOs9fFyA8swAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAXRFYPFaBScqIZ%2FegPprgs4AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzppsXntvg09m7KU0ACARCAO9MgUaSkWNQfZgWCG9UxYM2jQ58MaAGHxiE2z7xNy19hhD24EIg0rggTPbbpbb2mQ5TAhnkzbslYQ8fZAgAAAAAMAAAQAAAAAAAAAAAAAAAAACbaZpwlV2z9iibmOyylpe%2F%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKfQyLfD32IVIHmJidMjm24%2BvN8pcyRNRjlV89un6ANngfQkxHvTeE0iUV2RgyS0EI3tAHo0zb8LoyFA8MCNxevKHE%3D&product=jira&product=confluence
- **Recommended Installation:** This unified link installs onto both **Jira** and **Confluence** on your test Atlassian Cloud site so live cross-product Confluence runbook discovery works out of the box (if installed on Jira only, Confluence lookup degrades gracefully to Jira Remote Links without error).

## 2. Verify Jira Issue Panel (`jira:issuePanel`)

1. Open any Jira issue in a software project (e.g. `PROJ-1`).
2. Click **Apps** (or the `+` panel button) and select **Release Confidence Copilot**.
3. Confirm the panel loads live Jira fields, displays a deterministic **Release Confidence Score (0--100)**, verdict (`READY` / `CAUTION` / `BLOCKED`), **Connected Context** card (Confluence pages & Remote Links), and **Risk Signals** table.
4. Test one-click governance actions:
   - Click **`Add Context Template`** (shown when description/verification notes are missing) -> watch the score jump live from `CAUTION` to `READY` as a structured Verification & Rollback ADF block is non-destructively appended to Jira.
   - Click **`Sync Label (...)`** -> verify the `release-ready` / `release-caution` / `release-blocked` label is added to Jira without altering existing labels.
   - Click **`Post Checklist`** -> scroll to **Activity > Comments** and verify a structured Atlassian Document Format (ADF) remediation checklist comment was posted under your own Jira user account.

## 3. Verify Project Release Radar (`jira:projectPage`)

1. Open the left sidebar of any Jira project and click **Release Confidence Radar** (under **Apps** / **More** if collapsed).
2. Review the 4 KPI cards, native UI Kit `BarChart`, verdict filters (`ALL` / `BLOCKED` / `CAUTION` / `READY`), and per-issue remediation buttons.
3. Click **`Save Snapshot`** to store a baseline in shared Jira Project Properties (with Forge KVS fallback).
4. Open the **`Governance Policy`** tab, switch to **`Rapid Prototype`** (or **`Strict Production Gate`**), observe live rescoring, save a second snapshot, then open **`Trend & Snapshots`** to view the native `LineChart` trend and delta badge.

## 4. Verify Rovo Agent (`rovo:agent`)

1. Open **Ask Rovo** on the same site and switch to the **`Release Confidence Copilot`** agent.
2. Try these prompts:
   - `Check release readiness for <ISSUE_KEY>`
   - `Scan open release risks for project <PROJECT_KEY>`
   - `Show release confidence trend for project <PROJECT_KEY>`

## 5. Verify External Atlassian MCP Server (`rovo:mcp`)

External MCP exposure is admin opt-in per product installation:

1. Go to **Atlassian Administration > Apps > Sites > [Your Site] > Connected apps**.
2. Open **Release Confidence Copilot** for **Jira**, scroll to **TOOLS**, and enable **Expose tools to MCP-compatible apps**.
3. **Multi-product note:** If you also installed the app on **Confluence**, open the **Confluence** detail page for **Release Confidence Copilot** and enable **Expose tools to MCP-compatible apps** there as well (otherwise `tools/list` returns JSON-RPC `-32014`).
4. Connect any OAuth 2.1 MCP client (MCP Inspector, Claude Desktop, Claude Code, Cursor, or Rovo Studio) via Streamable HTTP to:
   ```text
   https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113
   ```
5. Complete the OAuth 2.1 consent flow selecting your test site, run `tools/list` to inspect all 6 tools (`enrich-release-context`, `get-release-trend`, `inspect-issue-readiness`, `post-remediation-checklist`, `scan-project-risks`, `sync-release-label`), and test `inspect-issue-readiness` with `{"issueKey": "<ISSUE_KEY>"}` or `get-release-trend` with `{"projectKey": "<PROJECT_KEY>"}`.
6. Optional: Attach our native **`release-readiness-skill`** (`rovo:skill`) to any Rovo Studio agent or load `skills/release-confidence-copilot/SKILL.md` into an external MCP coding agent.
