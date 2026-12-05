export const POLICY_PRESETS = Object.freeze({
  standard: {
    id: 'standard',
    name: 'Standard Engineering',
    description: 'Balanced release governance: requires owner, clear scope (>= 40 chars), verification notes, Fix Version, and updates within 14 days.',
    staleDaysThreshold: 14,
    minDescriptionChars: 40,
    requireFixVersion: true,
    requireVerificationNotes: true,
    requireLinkedDocs: false
  },
  strict: {
    id: 'strict',
    name: 'Strict Production Gate',
    description: 'High-assurance release gate: requires detailed specs (>= 80 chars), linked Confluence runbook or PR, Fix Version, and activity within 7 days.',
    staleDaysThreshold: 7,
    minDescriptionChars: 80,
    requireFixVersion: true,
    requireVerificationNotes: true,
    requireLinkedDocs: true
  },
  rapid: {
    id: 'rapid',
    name: 'Rapid Prototype',
    description: 'Lightweight guardrails for fast iteration: blocks only unresolved dependencies, unassigned issues, and severely stale tickets (> 30 days).',
    staleDaysThreshold: 30,
    minDescriptionChars: 20,
    requireFixVersion: false,
    requireVerificationNotes: false,
    requireLinkedDocs: false
  }
});

export const DEFAULT_POLICY_ID = 'standard';

/**
 * Resolve a preset id or partial policy object into a validated governance policy.
 * @param {unknown} input
 */
export function resolvePolicy(input) {
  if (typeof input === 'string' && POLICY_PRESETS[input]) {
    return POLICY_PRESETS[input];
  }
  if (input && typeof input === 'object' && typeof input.id === 'string' && POLICY_PRESETS[input.id]) {
    return POLICY_PRESETS[input.id];
  }
  return POLICY_PRESETS[DEFAULT_POLICY_ID];
}

export function listPolicyPresets() {
  return Object.values(POLICY_PRESETS);
}
