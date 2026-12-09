// Audit records describe operations, not people or authentication payloads.
// Keep this allowlist intentionally narrow: newly added metadata must be reviewed.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTIONS = ["CREATE", "UPDATE", "ENROLL", "ASSIGN", "APPROVE", "SET_SITES"] as const;
const ENTITIES = ["site", "worker", "credential", "user", "device"] as const;
const ROLES = ["SUPER_ADMIN", "SITE_ADMIN", "SUPERVISOR", "GATE_OPERATOR", "VIEWER"] as const;
const REFERENCE_KEYS = ["siteId", "workerId", "credentialId", "deviceId"] as const;

type AuditDetails = Partial<Record<typeof REFERENCE_KEYS[number], string>> & {
  siteIds?: string[];
  kind?: "RFID" | "BLE";
  role?: typeof ROLES[number];
};

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

export function sanitizeAuditDetails(input: unknown): AuditDetails {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const source = input as Record<string, unknown>;
  const result: AuditDetails = {};
  for (const key of REFERENCE_KEYS) {
    if (Object.hasOwn(source, key) && isUuid(source[key])) result[key] = source[key];
  }
  if (Object.hasOwn(source, "siteIds") && Array.isArray(source.siteIds)
    && source.siteIds.length <= 100 && Array.from(source.siteIds).every(isUuid)) {
    result.siteIds = [...source.siteIds];
  }
  if (Object.hasOwn(source, "kind") && (source.kind === "RFID" || source.kind === "BLE")) {
    result.kind = source.kind;
  }
  if (Object.hasOwn(source, "role") && ROLES.includes(source.role as typeof ROLES[number])) {
    result.role = source.role as typeof ROLES[number];
  }
  // Unknown keys and nested payloads are deliberately omitted, not recursively logged.
  return result;
}

export function createAuditEvent(actor: string, action: string, entity: string, entityId: string, details: unknown = {}) {
  // Also protect the event envelope from accidental free-text/PII logging.
  if (!isUuid(actor) || !isUuid(entityId)
    || !ACTIONS.includes(action as typeof ACTIONS[number])
    || !ENTITIES.includes(entity as typeof ENTITIES[number])) {
    // Never include the rejected values in the error or request log.
    throw new Error("Invalid audit event metadata");
  }
  return { actor, action, entity, entityId, details: sanitizeAuditDetails(details) };
}
