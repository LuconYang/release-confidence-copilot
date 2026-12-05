import { kvs } from '@forge/kvs';
import { DEFAULT_POLICY_ID, resolvePolicy } from '../core/policy.js';
import { computeSnapshotTrend, normalizeProjectKey } from '../core/readiness.js';

const MAX_SNAPSHOTS_PER_PROJECT = 12;

function policyStorageKey(projectKey) {
  return `policy:${normalizeProjectKey(projectKey)}`;
}

function snapshotsStorageKey(projectKey) {
  return `snapshots:${normalizeProjectKey(projectKey)}`;
}

/**
 * Read persisted governance policy preset for a Jira project.
 * @param {string} projectKey
 */
export async function getProjectPolicy(projectKey) {
  try {
    const saved = await kvs.get(policyStorageKey(projectKey));
    return resolvePolicy(saved?.id || saved || DEFAULT_POLICY_ID);
  } catch (error) {
    console.warn('getProjectPolicy fallback to default:', error?.message || error);
    return resolvePolicy(DEFAULT_POLICY_ID);
  }
}

/**
 * Persist governance policy preset for a Jira project.
 * @param {string} projectKey
 * @param {string} presetId
 */
export async function saveProjectPolicy(projectKey, presetId) {
  const policy = resolvePolicy(presetId);
  const record = {
    id: policy.id,
    updatedAt: new Date().toISOString()
  };
  await kvs.set(policyStorageKey(projectKey), record);
  return policy;
}

/**
 * Read saved release readiness snapshots and trend for a Jira project.
 * @param {string} projectKey
 */
export async function getProjectSnapshots(projectKey) {
  try {
    const raw = await kvs.get(snapshotsStorageKey(projectKey));
    const snapshots = Array.isArray(raw) ? raw : [];
    return {
      snapshots,
      trend: computeSnapshotTrend(snapshots)
    };
  } catch (error) {
    console.warn('getProjectSnapshots fallback to empty:', error?.message || error);
    return {
      snapshots: [],
      trend: computeSnapshotTrend([])
    };
  }
}

/**
 * Append a new project readiness snapshot (capped at MAX_SNAPSHOTS_PER_PROJECT).
 * @param {string} projectKey
 * @param {object} summary
 */
export async function appendProjectSnapshot(projectKey, summary) {
  const key = snapshotsStorageKey(projectKey);
  const existingRaw = await kvs.get(key);
  const existing = Array.isArray(existingRaw) ? existingRaw : [];

  const capturedAt = new Date().toISOString();
  const shortLabel = `${capturedAt.slice(5, 10)} ${capturedAt.slice(11, 16)}`;

  const snapshot = {
    id: `snap-${Date.now()}`,
    capturedAt,
    label: shortLabel,
    averageScore: summary.averageScore,
    verdict: summary.verdict,
    totalScanned: summary.totalScanned,
    policyId: summary.policy?.id || DEFAULT_POLICY_ID,
    breakdown: {
      READY: summary.breakdown?.READY || 0,
      CAUTION: summary.breakdown?.CAUTION || 0,
      BLOCKED: summary.breakdown?.BLOCKED || 0
    },
    assignedPct: summary.metrics?.assignedPct ?? 100,
    fixVersionPct: summary.metrics?.fixVersionPct ?? 100
  };

  const next = [...existing, snapshot].slice(-MAX_SNAPSHOTS_PER_PROJECT);
  await kvs.set(key, next);

  return {
    snapshot,
    snapshots: next,
    trend: computeSnapshotTrend(next)
  };
}
