import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { DEFAULT_POLICY_ID, resolvePolicy } from '../core/policy.js';
import { computeSnapshotTrend, mergeSnapshots, normalizeProjectKey } from '../core/readiness.js';

const MAX_SNAPSHOTS_PER_PROJECT = 12;
const POLICY_PROPERTY_KEY = 'rc-copilot-policy';
const SNAPSHOTS_PROPERTY_KEY = 'rc-copilot-snapshots';

function policyStorageKey(projectKey) {
  return `policy:${normalizeProjectKey(projectKey)}`;
}

function snapshotsStorageKey(projectKey) {
  return `snapshots:${normalizeProjectKey(projectKey)}`;
}

async function readProjectProperty(projectKey, propertyKey) {
  try {
    const normalized = normalizeProjectKey(projectKey);
    const response = await api.asUser().requestJira(
      route`/rest/api/3/project/${normalized}/properties/${propertyKey}`,
      {
        headers: { Accept: 'application/json' }
      }
    );
    if (!response.ok) {
      return { ok: false, value: null };
    }
    const payload = await response.json();
    return { ok: true, value: payload?.value ?? null };
  } catch (error) {
    console.warn(`readProjectProperty(${propertyKey}) fallback:`, error?.message || error);
    return { ok: false, value: null };
  }
}

async function writeProjectProperty(projectKey, propertyKey, value) {
  try {
    const normalized = normalizeProjectKey(projectKey);
    const response = await api.asUser().requestJira(
      route`/rest/api/3/project/${normalized}/properties/${propertyKey}`,
      {
        method: 'PUT',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(value)
      }
    );
    return response.ok;
  } catch (error) {
    console.warn(`writeProjectProperty(${propertyKey}) fallback:`, error?.message || error);
    return false;
  }
}

/**
 * Read persisted governance policy preset for a Jira project.
 * Prefers cross-product Jira Project Entity Property, falling back to Forge KVS.
 * @param {string} projectKey
 */
export async function getProjectPolicy(projectKey) {
  const prop = await readProjectProperty(projectKey, POLICY_PROPERTY_KEY);
  if (prop.ok && prop.value) {
    return resolvePolicy(prop.value?.id || prop.value);
  }
  try {
    const saved = await kvs.get(policyStorageKey(projectKey));
    return resolvePolicy(saved?.id || saved || DEFAULT_POLICY_ID);
  } catch (error) {
    console.warn('getProjectPolicy fallback to default:', error?.message || error);
    return resolvePolicy(DEFAULT_POLICY_ID);
  }
}

/**
 * Persist governance policy preset to both Jira Project Property (shared across products/MCP) and Forge KVS.
 * @param {string} projectKey
 * @param {string} presetId
 */
export async function saveProjectPolicy(projectKey, presetId) {
  const policy = resolvePolicy(presetId);
  const record = {
    id: policy.id,
    updatedAt: new Date().toISOString()
  };

  await Promise.all([
    writeProjectProperty(projectKey, POLICY_PROPERTY_KEY, record),
    kvs.set(policyStorageKey(projectKey), record).catch((err) => {
      console.warn('saveProjectPolicy kvs fallback:', err?.message || err);
    })
  ]);

  return policy;
}

/**
 * Read saved release readiness snapshots and trend for a Jira project across Jira UI, Rovo, and MCP.
 * Merges Jira Project Property (primary cross-product store) with installation-local Forge KVS.
 * @param {string} projectKey
 */
export async function getProjectSnapshots(projectKey) {
  const [prop, kvsRaw] = await Promise.all([
    readProjectProperty(projectKey, SNAPSHOTS_PROPERTY_KEY),
    kvs.get(snapshotsStorageKey(projectKey)).catch((err) => {
      console.warn('getProjectSnapshots kvs fallback:', err?.message || err);
      return [];
    })
  ]);

  const propList = prop.ok && Array.isArray(prop.value?.snapshots) ? prop.value.snapshots : [];
  const kvsList = Array.isArray(kvsRaw) ? kvsRaw : [];
  const snapshots = mergeSnapshots(propList, kvsList);

  return {
    storageSource: propList.length > 0 ? 'jira-project-property' : 'forge-kvs',
    snapshots,
    trend: computeSnapshotTrend(snapshots)
  };
}

/**
 * Append a new project readiness snapshot (capped at MAX_SNAPSHOTS_PER_PROJECT).
 * Persists to both Jira Project Entity Property (shared across Jira/Confluence/MCP) and Forge KVS.
 * @param {string} projectKey
 * @param {object} summary
 */
export async function appendProjectSnapshot(projectKey, summary) {
  const current = await getProjectSnapshots(projectKey);
  const existing = current.snapshots;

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

  const next = mergeSnapshots([...existing, snapshot], [], MAX_SNAPSHOTS_PER_PROJECT);

  const [propSaved] = await Promise.all([
    writeProjectProperty(projectKey, SNAPSHOTS_PROPERTY_KEY, {
      updatedAt: capturedAt,
      snapshots: next
    }),
    kvs.set(snapshotsStorageKey(projectKey), next).catch((err) => {
      console.warn('appendProjectSnapshot kvs fallback:', err?.message || err);
    })
  ]);

  return {
    storageSource: propSaved ? 'jira-project-property' : 'forge-kvs',
    snapshot,
    snapshots: next,
    trend: computeSnapshotTrend(next)
  };
}
