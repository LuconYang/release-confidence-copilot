# Release Confidence Copilot -- Demo Walkthrough Script (Production v2.1.0)

> Actual master video duration: **4:05** (strictly under the 5-minute Codegeist 2026 limit), `1920x1080 @ 30fps`, English UI and narration with burned-in subtitles.
> Demo environment: Atlassian Cloud site running `production v2.1.0` on Jira & Confluence (both Admin MCP toggles enabled), project `REL` (*Checkout Platform*) with 6 active issues (`REL-1`..`REL-6`), Fix Version `v2.4.0`, and linked Confluence page *Checkout Platform v2.4 -- Release Runbook & Rollback Guide*.

---

## Scene 1: Problem & Architecture Overview (0:00 -- 0:35)

**Visual:** Title and architecture overview slide framing fragmented Jira tickets, blockers, stale owners, and Confluence runbooks.

**Narration:**
> Shipping software rarely fails because of code alone. It fails when release context is scattered across Jira tickets, hidden blockers, stale owners, and Confluence runbooks.
> Meet Release Confidence Copilot: an Atlassian Forge app built for Codegeist 2026 that brings deterministic pre-release governance directly into Jira, Confluence, Rovo Agents, reusable Rovo Skills, and the Atlassian MCP Server, running natively on Atlassian with zero external servers and zero paid LLM API calls.

---

## Scene 2: Jira Issue Panel -- Live Confluence Context & One-Click Fix (0:38 -- 1:30)

**Visual:** Production Jira issue `REL-2` (*Rotate production signing keys for checkout API*) with the **Release Confidence Copilot** UI Kit panel:
1. Initial state: `CAUTION (75/100)`, active policy `Standard Engineering`, **Connected Context** surfacing *Checkout Platform v2.4 -- Release Runbook & Rollback Guide* (Confluence) and `PR #14 -- Dual-key RS256 rotation helper`, flagging a brief description lacking verification and rollback steps.
2. Click **`Add Context Template`** (`enrich-release-context`) -> non-destructively appends a structured Verification & Rollback ADF block referencing the runbook, jumping live score from `75 CAUTION` to `90 READY`.
3. Click **`Sync Label (release-ready)`** (`sync-release-label`) -> applies `release-ready` for JQL release gating.
4. Click **`Post Checklist`** (`post-remediation-checklist`) -> posts a structured ADF remediation checklist comment directly as the signed-in user.

**Narration:**
> Inside any Jira issue, Release Confidence Copilot inspects live Jira fields and automatically surfaces connected Confluence runbooks and pull request links.
> Here on REL-2, Rotate production signing keys for checkout API, the panel scores 75 out of 100, rated CAUTION, links our Checkout Platform v2.4 Release Runbook in Confluence, and flags a brief description lacking verification and rollback steps.
> With one click on Add Context Template, the app non-destructively appends a structured verification and rollback block referencing that runbook, jumping the live score from 75 CAUTION to 90 READY, followed by syncing the release-ready gate label for JQL filtering and posting a structured remediation checklist comment directly as the signed-in user.

---

## Scene 3: Project Release Radar -- Native Charts, Policy Presets & Trend Baselines (1:33 -- 2:27)

**Visual:** Project `REL` -> **Release Confidence Radar** (`jira:projectPage`):
1. **Risk Radar** tab: 4 KPI cards (`Average Confidence 75/100`, `BLOCKED: 1 / CAUTION: 2 / READY: 3`, ownership and Fix Version coverage) and native UI Kit `BarChart`.
2. Issue breakdown table immediately flagging `REL-1` for its unresolved blocking dependency.
3. **Governance Policy** tab: switching between `Standard Engineering`, `Strict Production Gate`, and `Rapid Prototype`.
4. **Trend & Snapshots** tab: saving baseline #1 (`75`, Standard Engineering) and baseline #2 (`88`, Rapid Prototype) to plot a native UI Kit `LineChart` with **`IMPROVING (+13 pts)`** persisted in Jira Project Properties with Forge KVS fallback.

**Narration:**
> Zooming out to the project level, Release Confidence Radar scans every active ticket in Checkout Platform using Jira's enhanced JQL search endpoint.
> Engineering leads see four live KPI cards and a native UI Kit bar chart breaking down 1 blocked, 2 caution, and 3 ready issues, averaging 75 out of 100 with REL-1 immediately flagged for an unresolved blocking dependency.
> Teams can save a baseline snapshot, then switch governance presets under Governance Policy: Standard Engineering, Strict Production Gate, or Rapid Prototype.
> After activating Rapid Prototype and saving a second baseline, the Trend and Snapshots tab plots a native line chart jumping from 75 to 88, an improving plus 13 point delta persisted in Jira Project Properties with Forge KVS fallback.

---

## Scene 4: Rovo Agent & Reusable Rovo Skill (2:29 -- 3:00)

**Visual:** **Ask Rovo** -> **`Release Confidence Copilot`** (`rovo:agent` + `rovo:skill` binding all 6 Forge actions):
1. Query readiness on `REL-2` -> returns `READY 90/100` with clickable Confluence runbook and PR links.
2. Query trend on project `REL` -> returns the live `+13 pts` improvement (`75 -> 88`) across 2 saved baselines.

**Narration:**
> All six governance capabilities are packaged as reusable Forge actions, powering both our native Rovo Agent and an official rovo:skill module that any Rovo Studio agent can attach.
> In Rovo Chat, asking for release readiness on REL-2 returns our live 90 out of 100 READY verdict with clickable Confluence runbook links, while asking for project REL's trend returns the exact plus 13 point improvement from 75 to 88.

---

## Scene 5: External Atlassian MCP Server (`rovo:mcp`) (3:00 -- 3:41)

**Visual:** Official **MCP Inspector** connected via OAuth 2.1 to `https://mcp.atlassian.com/forge/98276fdc-929f-43d0-9218-c8bce10c9113`:
1. Left sidebar lists all 6 clean production tools (`enrich-release-context`, `get-release-trend`, `inspect-issue-readiness`, `post-remediation-checklist`, `scan-project-risks`, `sync-release-label`) with `READ-ONLY` and `IDEMPOTENT` hints.
2. `inspect-issue-readiness` on `REL-2` -> live JSON returning `score: 90, verdict: "READY", source: "jira-rest-v3+confluence"`.
3. `get-release-trend` on `REL` -> live JSON returning `"source": "jira-project-property"`, `"snapshotCount": 2`, `"direction": "IMPROVING"`, `"scoreDelta": 13`, `"averageScore": 88`.

**Narration:**
> Finally, the rovo:mcp module exposes all six production tools through Atlassian's remote OAuth 2.1 MCP server.
> Connecting with the official MCP Inspector, or any client like Claude, Cursor, or Rovo Studio, discovers all six clean tools with read-only and idempotent hints under the signed-in user's permissions.
> Calling inspect-issue-readiness on REL-2 returns 90 READY with live Jira and Confluence data, and calling get-release-trend on project REL reads directly from jira-project-property to return the exact same 2 snapshots and plus 13 point trend.

---

## Scene 6: Architecture Summary & Closing (3:41 -- 4:05)

**Visual:** Closing architecture card summarizing `jira:issuePanel`, `jira:projectPage`, `rovo:agent`, `rovo:skill`, `rovo:mcp`, 6 shared actions, `13/13` passing unit tests, `asUser()` security boundary, `$0` external/LLM cost, repository URL, and MCP endpoint.

**Narration:**
> Release Confidence Copilot runs natively on Atlassian Forge: Runs on Atlassian eligible, least-privilege asUser permissions throughout, thirteen passing deterministic unit tests, native rovo:skill plus open-source SKILL.md, and zero paid LLM costs.
> Build with context. Ship with confidence. Thanks for watching.
