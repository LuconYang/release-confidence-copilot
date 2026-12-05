# Release Confidence Copilot -- YouTube Demo Script (<= 4 min 30 sec)

> Target length: **4:00--4:30** (strictly under the 5-minute Codegeist 2026 limit).
> Recommended recording setup: 1080p, 16:9, browser zoom 100%--110%, English UI (switch Jira profile language to English before recording for the cleanest international judge experience, or add concise English subtitles).
> Pre-recording checklist:
> - Production app installed on Jira & Confluence (your Atlassian Cloud test site) with MCP toggles **Enabled** on both.
> - Open 4 browser tabs in order:
>   1. Jira Issue `PLAT-1` (with Release Confidence Copilot panel ready)
>   2. Project `PLAT` -> **Release Confidence Radar** (`Risk Radar` tab)
>   3. Official **MCP Inspector** connected via OAuth 2.1 to `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113` (showing clean production tool names without `_development`)
>   4. VS Code / GitHub view of `manifest.yml` + `skills/release-confidence-copilot/SKILL.md`

---

## Scene 1: The Hook & Problem Statement (0:00 -- 0:35)

**On screen:** Split or quick pan across a Jira Issue (`PLAT-1`) with empty description, missing Fix Version, and scattered Confluence docs.

**Voiceover (English):**
> "Shipping software rarely fails because of code alone -- it fails because release context is fragmented across Jira tickets, hidden blockers, stale owners, and Confluence runbooks.
> Meet **Release Confidence Copilot**, an Atlassian Forge app built for Codegeist 2026 that brings deterministic pre-release governance directly into Jira, Rovo Agents, and the Atlassian MCP Server -- running 100% on Atlassian with zero external servers and zero paid LLM API calls."

---

## Scene 2: Live Jira Issue Panel + Cross-Product Confluence Context (0:35 -- 1:30)

**On screen:** Tab 1 (`PLAT-1` -> **Release Confidence Copilot** panel).
1. Highlight the header: `CAUTION`, Score `75/100`, active policy `Standard Engineering`, and confidence progress bar.
2. Scroll slightly to highlight **Connected Context (Confluence & Remote Links: 4)** with the green **`Confluence Connected`** badge and clickable cross-space Confluence pages.
3. Click **`Sync Label (release-caution)`** -> show green confirmation and `release-caution` appearing immediately in Jira's native Labels field.
4. Click **`Post Checklist`** -> scroll down to Jira Activity / Comments showing the structured ADF comment (`Release Confidence Copilot -- CAUTION (75/100)` with concrete fixes).

**Voiceover (English):**
> "Inside any Jira issue, Release Confidence Copilot evaluates live Jira fields and automatically searches connected Confluence spaces and remote PR links.
> Here on PLAT-1, it scores 75 out of 100 -- CAUTION -- surfaces four related Confluence architecture and security docs, and explains exactly what is missing.
> Instead of stopping at a read-only warning, engineers can close the loop in one click: syncing a `release-caution` gate label for JQL filtering, and posting a structured remediation checklist comment directly as the signed-in user."

---

## Scene 3: Project Release Radar, Native Charts & Customizable Policy (1:30 -- 2:35)

**On screen:** Tab 2 (`PLAT` -> **Release Confidence Radar**).
1. Show the 4 KPI cards (`Average Confidence`, `Verdict Breakdown`, `Ownership Coverage`, `Fix Version Traceability`) and the native UI Kit **`BarChart`**.
2. Click verdict filter (`CAUTION` / `ALL`) and show clickable issue links + inline `Post Checklist` / `Sync Label` actions.
3. Click **`Save Snapshot`** -> show green confirmation and trend badge.
4. Switch to **`Governance Policy`** tab -> highlight the 3 presets (`Standard Engineering`, `Strict Production Gate`, `Rapid Prototype`) -> click **`Activate Policy`** on `Rapid Prototype`, watch the project rescan dynamically, click **`Save Snapshot`** again.
5. Switch to **`Trend & Snapshots`** tab -> show the **`IMPROVING (+10 pts)`** badge, native **`LineChart`** trend, and snapshot history table (then optionally switch back to `Standard Engineering`).

**Voiceover (English):**
> "At the project level, Release Confidence Radar scans active issues via Jira's enhanced JQL endpoint and renders real-time KPIs alongside native UI Kit charts.
> Teams can tailor governance rules per project -- switching between Standard Engineering, Strict Production Gate, and Rapid Prototype -- and capture point-in-time baselines stored in Jira Project Properties with Forge KVS fallback so every surface shares the exact same truth."

---

## Scene 4: Rovo Agent + External Atlassian MCP Server (`rovo:mcp`) (2:35 -- 3:55)

**On screen:**
1. Open **Ask Rovo** -> select **`Release Confidence Copilot`** agent -> send `Check release readiness for PLAT-1` and `Show release confidence trend for project PLAT`. Show live deterministic scores, Confluence docs, and saved snapshot deltas.
2. Switch to Tab 3 (**MCP Inspector** connected via OAuth 2.1 to `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`).
3. Show the 5 discovered MCP tools (`inspect-issue-readiness`, `scan-project-risks`, `get-release-trend`, `post-remediation-checklist`, `sync-release-label`) with `READ-ONLY` / `IDEMPOTENT` hints.
4. Run `inspect-issue-readiness` on `PLAT-1` and `get-release-trend` on `PLAT` -> highlight live JSON output matching Jira and Confluence in real time.

**Voiceover (English):**
> "What makes this truly agent-ready is that the exact same deterministic actions power both our native Rovo Agent and a standard Atlassian MCP Server via the `rovo:mcp` module.
> In Rovo Chat, developers ask for ticket readiness or project trend deltas and get grounded, auditable answers.
> And outside Jira, any OAuth 2.1 MCP client -- like Claude, Cursor, or the official MCP Inspector shown here -- securely discovers all five tools under the signed-in user's own permissions, returning live Jira, Confluence, and release trend context in seconds."

---

## Scene 5: Architecture, Security & Closing (3:55 -- 4:25)

**On screen:** Tab 4 (`manifest.yml` showing `jira:issuePanel`, `jira:projectPage`, `rovo:agent`, `rovo:mcp`, `action` × 5 + `skills/release-confidence-copilot/SKILL.md` + `npm test` 12/12 passing).

**Voiceover (English):**
> "Everything runs natively on Atlassian Forge -- Runs on Atlassian eligible, `asUser()` permission boundaries throughout, 12 unit tests covering our deterministic engine, plus an open-source `SKILL.md` so teams can plug Release Confidence Copilot into external AI coding workflows immediately.
> Build with context. Ship with confidence. Thanks for watching!"
