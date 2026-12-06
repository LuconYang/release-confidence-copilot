# Privacy Policy -- Release Confidence Copilot

**Effective Date:** December 5, 2026  
**Publisher:** Heron Studio

## 1. Overview

Release Confidence Copilot is an Atlassian Forge application designed for Jira Cloud and Confluence Cloud. The app runs entirely within Atlassian's hosted Forge runtime (**Runs on Atlassian** eligible) and does not transmit, sell, or store customer data on external third-party servers.

## 2. Data Accessed and Processed

When invoked by an authorized user via Jira UI, Rovo Agent, or the Atlassian MCP Server, the app accesses only the minimum Atlassian workspace data permitted by the invoking user (`api.asUser()`):

- **Jira Issue & Project Metadata** (`read:jira-work`): issue keys, summaries, statuses, priorities, assignees, descriptions, labels, Fix Versions, subtasks, issue links, remote links, and comment counts to compute deterministic release readiness scores.
- **Jira Write Actions (User-Initiated Only)** (`write:jira-work`, `read:project.property:jira`, `write:project.property:jira`): non-destructively appending a structured Verification & Rollback ADF block to the issue description (`enrich-release-context`), posting structured remediation checklist comments (`post-remediation-checklist`), updating `release-*` governance labels (`sync-release-label`), and saving non-personal project readiness snapshots/policy presets to Jira Project Entity Properties.
- **Confluence Context Discovery** (`search:confluence`, `read:confluence-content.summary`): searching Confluence page titles and links related to the active Jira issue to surface runbooks and release notes.

## 3. Data Storage and Retention

- **Personal Data (PII):** This app **does not store personal data (PII)**.
- **Non-Personal Governance State:** Project-level aggregate scores, snapshot counts, timestamps, and governance policy preset IDs (`standard`, `strict`, `rapid`) are stored strictly inside the customer's own Atlassian site via Jira Project Entity Properties and installation-scoped Forge Key-Value Storage (`storage:app`).
- **No External Egress or Third-Party LLMs:** All risk scoring is deterministic TypeScript/JavaScript executed inside Atlassian Forge. No data is sent to external APIs or paid LLM endpoints.

## 4. Permissions and Data Deletion

- Every read and write operation inherits the invoking user's Atlassian product permissions.
- External MCP access is disabled by default and requires explicit site administrator opt-in in Atlassian Administration.
- Uninstalling the app removes Forge installation storage automatically; any project properties (`rc-copilot-policy`, `rc-copilot-snapshots`) can be removed by a Jira project administrator at any time.

## 5. Contact

For support or privacy inquiries, please contact Heron Studio through the support channel listed on the app distribution page.
