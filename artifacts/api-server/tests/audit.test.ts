import assert from "node:assert/strict";
import test from "node:test";
import { createAuditEvent, sanitizeAuditDetails } from "../src/lib/gatekeeper/audit";
import { PRIVATE_AUDIT_FIXTURES } from "./audit-fixtures";

const actor = "00000555-0000-4000-8000-000000000001";
const recordId = "00000555-0000-4000-8000-000000000002";
const deviceId = "00000555-0000-4000-8000-000000000003";
const siteId = "00000555-0000-4000-8000-000000000004";

test("audit preserves structural UUIDs containing phone-like digits without false positives", () => {
  const event = createAuditEvent(actor, "ASSIGN", "credential", recordId, { deviceId, siteId });
  assert.deepEqual(event, { actor, action: "ASSIGN", entity: "credential", entityId: recordId, details: { siteId, deviceId } });
  assert.ok(JSON.stringify(event.details).includes("555"), "Valid references may contain 555; this is not a phone leak");
  assert.ok(!JSON.stringify(event).includes(PRIVATE_AUDIT_FIXTURES.emergencyNumber));
});

test("audit strips personal data, tokens, credentials and unknown nested payloads", () => {
  const details = sanitizeAuditDetails({
    ...PRIVATE_AUDIT_FIXTURES,
    siteId, workerId: recordId, credentialId: recordId, deviceId,
    kind: "RFID", role: "GATE_OPERATOR", siteIds: [siteId],
    request: { body: PRIVATE_AUDIT_FIXTURES },
    credentials: [PRIVATE_AUDIT_FIXTURES],
    notes: "arbitrary free text is not safe audit metadata",
  });
  assert.deepEqual(details, {
    siteId, workerId: recordId, credentialId: recordId, deviceId,
    siteIds: [siteId], kind: "RFID", role: "GATE_OPERATOR",
  });
  const serialized = JSON.stringify(details);
  for (const value of Object.values(PRIVATE_AUDIT_FIXTURES)) assert.ok(!serialized.includes(value));
});

test("audit rejects sensitive values disguised as allowed metadata", () => {
  const privateValue = PRIVATE_AUDIT_FIXTURES.googleToken;
  assert.deepEqual(sanitizeAuditDetails({
    siteId: PRIVATE_AUDIT_FIXTURES.email,
    workerId: { name: PRIVATE_AUDIT_FIXTURES.emergencyName },
    credentialId: PRIVATE_AUDIT_FIXTURES.identifier,
    deviceId: privateValue, kind: privateValue, role: privateValue,
    siteIds: [siteId, PRIVATE_AUDIT_FIXTURES.emergencyNumber],
  }), {});
});

test("audit drops non-record input and inherited metadata", () => {
  for (const input of [null, undefined, 123, PRIVATE_AUDIT_FIXTURES.googleToken, [PRIVATE_AUDIT_FIXTURES]]) {
    assert.deepEqual(sanitizeAuditDetails(input), {});
  }
  const input = Object.create({ siteId, role: "SUPER_ADMIN" });
  input.deviceId = deviceId;
  assert.deepEqual(sanitizeAuditDetails(input), { deviceId });
});

test("audit copies safe membership arrays and does not modify caller data", () => {
  const source = { siteIds: [siteId], emergencyName: PRIVATE_AUDIT_FIXTURES.emergencyName };
  const result = sanitizeAuditDetails(source);
  assert.deepEqual(source, { siteIds: [siteId], emergencyName: PRIVATE_AUDIT_FIXTURES.emergencyName });
  source.siteIds.push(recordId);
  assert.deepEqual(result, { siteIds: [siteId] });
  assert.deepEqual(sanitizeAuditDetails({ siteIds: [] }), { siteIds: [] });
  assert.deepEqual(sanitizeAuditDetails({ siteIds: Array(101).fill(siteId) }), {});
  assert.deepEqual(sanitizeAuditDetails({ siteIds: Array(1) }), {});
});

test("audit preserves every supported role and credential kind", () => {
  for (const role of ["SUPER_ADMIN", "SITE_ADMIN", "SUPERVISOR", "GATE_OPERATOR", "VIEWER"]) {
    assert.deepEqual(sanitizeAuditDetails({ role }), { role });
  }
  for (const kind of ["RFID", "BLE"]) assert.deepEqual(sanitizeAuditDetails({ kind }), { kind });
});

test("audit rejects personal data in the event envelope without echoing it in errors", () => {
  const secret = PRIVATE_AUDIT_FIXTURES.googleToken;
  const invalidArguments = [
    [secret, "CREATE", "site", recordId],
    [actor, secret, "site", recordId],
    [actor, "CREATE", secret, recordId],
    [actor, "CREATE", "site", secret],
  ] as const;
  for (const [operatorId, action, entity, id] of invalidArguments) {
    assert.throws(() => createAuditEvent(operatorId, action, entity, id), {
      message: "Invalid audit event metadata",
    });
  }
});
