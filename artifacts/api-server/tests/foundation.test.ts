import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import supertest from "supertest";
import { eq, inArray } from "drizzle-orm";
import { db, pool, auditLogs, credentials, sites, users, userSites, webSessions, workers } from "@workspace/db";
import { createApp } from "../src/app";
import { HttpError, normalizeIdentifier } from "../src/lib/gatekeeper/domain";
import { recordAudit } from "../src/lib/gatekeeper/registry";
import type { VerifiedGoogleIdentity } from "../src/routes/gatekeeper-auth";
import { PRIVATE_AUDIT_FIXTURES } from "./audit-fixtures";

test("hardware-independent foundation: database-backed API integration", async (t) => {
  const prefix = `auto-${randomUUID()}`;
  const email = (name: string) => `${prefix}-${name}@example.invalid`;
  const identityMap = new Map<string, VerifiedGoogleIdentity>();
  const identities = ["admin", "site-admin", "operator", "viewer", "unapproved"].map((name) => {
    const token = `${prefix}-${name}`.padEnd(50, "x");
    identityMap.set(token, { email: email(name), sub: `${prefix}-${name}`, name: `Test ${name}` });
    return [name, token];
  });
  const tokens = Object.fromEntries(identities);
  const previousClient = process.env.GOOGLE_CLIENT_ID;
  const previousAdmin = process.env.ADMIN_GOOGLE_EMAIL;
  // This configuration is confined to the test process and never written to the running app.
  process.env.GOOGLE_CLIENT_ID = "automated-test.apps.googleusercontent.com";
  process.env.ADMIN_GOOGLE_EMAIL = email("admin");
  const verifyIdentity = async (token: string) => {
    const identity = identityMap.get(token);
    if (!identity) throw new HttpError(401, "INVALID_GOOGLE_IDENTITY", "Invalid test identity");
    return identity;
  };
  const app = createApp(verifyIdentity);
  const siteIds: string[] = [];
  const accountIds: string[] = [];
  const call = async (method: "get" | "post" | "put", url: string, cookie?: string, body?: unknown, origin = true) => {
    const request = supertest(app)[method](url).set("Host", "gatekeeper.test");
    if (origin) request.set("Origin", "https://gatekeeper.test");
    if (cookie) request.set("Cookie", cookie);
    if (body !== undefined) request.send(body);
    return request;
  };
  const cookieOf = (response: Awaited<ReturnType<typeof call>>) => {
    const setCookie = response.headers["set-cookie"];
    const text = Array.isArray(setCookie) ? setCookie[0] : setCookie;
    assert.ok(text?.includes("HttpOnly"));
    assert.ok(text.includes("Secure"));
    assert.ok(text.includes("SameSite=Lax"));
    return text.split(";")[0];
  };
  let adminCookie = "", siteAdminCookie = "", viewerCookie = "", operatorCookie = "";
  let siteA = "", siteB = "", workerId = "", viewerId = "";
  const enrollment = (employeeId: string, identifier: string, kind = "RFID") => ({
    siteId: siteA, firstName: "  Test  ", lastName: "Worker", employer: "Lab employer",
    employeeId, emergencyName: "Test emergency contact", emergencyNumber: "+1 (555) 010-1234",
    kind, identifier,
  });
  try {
    await t.test("unauthenticated registry reads and writes are rejected", async () => {
      for (const url of ["/api/me", "/api/v1/sites", "/api/v1/workers", "/api/v1/credentials", "/api/v1/users"]) {
        assert.equal((await call("get", url)).status, 401);
      }
      assert.equal((await call("post", "/api/v1/enrollments", undefined, {})).status, 401);
    });
    await t.test("invalid Google identity rejected; verified configured admin can bootstrap", async () => {
      assert.equal((await call("post", "/api/auth/google", undefined, { credential: "invalid".repeat(8) })).status, 401);
      const signedIn = await call("post", "/api/auth/google", undefined, { credential: tokens.admin });
      assert.equal(signedIn.status, 200);
      assert.equal(signedIn.body.role, "SUPER_ADMIN");
      accountIds.push(signedIn.body.id);
      adminCookie = cookieOf(signedIn);
      const me = await call("get", "/api/me", adminCookie);
      assert.equal(me.body.id, signedIn.body.id);
      const stored = await db.select().from(webSessions).where(eq(webSessions.userId, signedIn.body.id));
      assert.ok(stored.length);
      assert.notEqual(stored[0].tokenHash, adminCookie.split("=")[1], "Only a hash is stored");
    });
    await t.test("unapproved Google account cannot sign in", async () => {
      assert.equal((await call("post", "/api/auth/google", undefined, { credential: tokens.unapproved })).status, 403);
      assert.equal((await db.select().from(users).where(eq(users.email, email("unapproved")))).length, 0);
    });
    await t.test("cross-origin and missing-origin writes are rejected", async () => {
      assert.equal((await supertest(app).post("/api/v1/sites").set("Host", "gatekeeper.test")
        .set("Origin", "https://evil.invalid").set("Cookie", adminCookie).send({})).status, 403);
      assert.equal((await call("post", "/api/v1/sites", adminCookie, {}, false)).status, 403);
    });
    await t.test("site creation validates input and persists separate sites", async () => {
      assert.equal((await call("post", "/api/v1/sites", adminCookie, { code: " ", name: " ", timezone: "America/Toronto" })).status, 400);
      assert.equal((await call("post", "/api/v1/sites", adminCookie, { code: "VALID", name: "Test", timezone: "Not/AZone" })).status, 400);
      for (const name of ["A", "B"]) {
        const response = await call("post", "/api/v1/sites", adminCookie, { code: `${prefix}-${name}`, name: `Test ${name}`, timezone: "America/Toronto" });
        assert.equal(response.status, 201, JSON.stringify(response.body));
        assert.equal(response.body.isTest, true);
        siteIds.push(response.body.id);
      }
      [siteA, siteB] = siteIds;
      assert.equal((await call("post", "/api/v1/sites", adminCookie, { code: `${prefix}-A`, name: "Duplicate", timezone: "UTC" })).status, 409);
      assert.ok((await call("get", "/api/v1/sites", adminCookie)).body.some((s: { id: string }) => s.id === siteA));
    });
    await t.test("admin approves roles and site membership, with input validation", async () => {
      assert.equal((await call("post", "/api/v1/users", adminCookie, {
        email: email("bad-sites"), role: "VIEWER", siteIds: [randomUUID()],
      })).status, 400);
      for (const [name, role] of [["site-admin", "SITE_ADMIN"], ["operator", "GATE_OPERATOR"], ["viewer", "VIEWER"]]) {
        const approved = await call("post", "/api/v1/users", adminCookie, { email: email(name), role, siteIds: [siteA] });
        assert.equal(approved.status, 201, JSON.stringify(approved.body));
        accountIds.push(approved.body.id);
        if (name === "viewer") viewerId = approved.body.id;
        const signedIn = await call("post", "/api/auth/google", undefined, { credential: tokens[name] });
        assert.equal(signedIn.status, 200);
        const cookie = cookieOf(signedIn);
        if (name === "site-admin") siteAdminCookie = cookie;
        if (name === "operator") operatorCookie = cookie;
        if (name === "viewer") viewerCookie = cookie;
      }
      assert.equal((await call("post", "/api/v1/users", adminCookie, { email: email("viewer").toUpperCase(), role: "SUPER_ADMIN", siteIds: [] })).status, 409);
    });
    await t.test("read-only users cannot enroll, assign or manage accounts and sites", async () => {
      assert.equal((await call("post", "/api/v1/enrollments", viewerCookie, enrollment("EMP1", "000001"))).status, 403);
      assert.equal((await call("post", "/api/v1/credentials", viewerCookie, {})).status, 403);
      assert.equal((await call("get", "/api/v1/users", viewerCookie)).status, 403);
      assert.equal((await call("post", "/api/v1/sites", siteAdminCookie, {})).status, 403);
    });
    await t.test("site isolation covers lists, summary and writes", async () => {
      const accessible = await call("get", "/api/v1/sites", siteAdminCookie);
      assert.deepEqual(accessible.body.map((s: { id: string }) => s.id), [siteA]);
      for (const resource of ["workers", "credentials", "summary"]) {
        assert.equal((await call("get", `/api/v1/${resource}?siteId=${siteB}`, siteAdminCookie)).status, 403);
      }
      assert.equal((await call("post", "/api/v1/enrollments", operatorCookie, { ...enrollment("ISOLATION", "0055"), siteId: siteB })).status, 403);
    });
    await t.test("enrollment requires all fields and meaningful phone numbers", async () => {
      for (const field of ["firstName", "lastName", "employer", "employeeId", "emergencyName", "emergencyNumber"]) {
        assert.equal((await call("post", "/api/v1/enrollments", siteAdminCookie, { ...enrollment("MISSING", "0066"), [field]: " " })).status, 400, field);
      }
      assert.equal((await call("post", "/api/v1/enrollments", siteAdminCookie, { ...enrollment("PHONE", "0066"), emergencyNumber: "-------" })).status, 400);
      assert.equal((await call("post", "/api/v1/enrollments", siteAdminCookie, enrollment("BAD", "<script>"))).status, 400);
    });
    await t.test("enrollment saves atomically, trims text and preserves RFID leading zeroes", async () => {
      const response = await call("post", "/api/v1/enrollments", operatorCookie, enrollment("EMP001", "0001234567"));
      assert.equal(response.status, 201, JSON.stringify(response.body));
      assert.equal(response.body.worker.firstName, "Test");
      assert.equal(response.body.credential.identifier, "0001234567");
      assert.equal(response.body.credential.verificationStatus, "UNVERIFIED");
      assert.equal(response.body.worker.isTest, true);
      workerId = response.body.worker.id;
      const list = await call("get", `/api/v1/credentials?siteId=${siteA}`, viewerCookie);
      assert.equal(list.body[0].identifier, "0001234567");
      assert.equal((await call("post", "/api/v1/enrollments", operatorCookie, enrollment("EMP002", "0001234567"))).status, 409);
      assert.equal((await call("post", "/api/v1/enrollments", operatorCookie, enrollment("EMP001", "0007654321"))).status, 409);
      const count = await call("get", `/api/v1/summary?siteId=${siteA}`, viewerCookie);
      assert.equal(count.body.workerCount, 1, "Failed enrollment must not leave a worker behind");
      assert.equal(count.body.hardwareStatus, "NOT_CONNECTED");
    });
    await t.test("BLE assignment normalizes supported separators and rejects aliases and arbitrary text", async () => {
      const response = await call("post", "/api/v1/credentials", siteAdminCookie, { siteId: siteA, workerId, kind: "BLE", identifier: "aa:bb:cc:dd:ee:ff" });
      assert.equal(response.status, 201);
      assert.equal(response.body.identifier, "AABBCCDDEEFF");
      assert.equal((await call("post", "/api/v1/credentials", siteAdminCookie, { siteId: siteA, workerId, kind: "BLE", identifier: "AABBCCDDEEFF" })).status, 409);
      assert.equal((await call("post", "/api/v1/credentials", siteAdminCookie, { siteId: siteA, workerId, kind: "BLE", identifier: "xAA:BB:CC:DD:EE:FF" })).status, 400);
      assert.equal(normalizeIdentifier("BLE", "01-23-45-67-89-ab"), "0123456789AB");
      assert.equal((await call("post", "/api/v1/credentials", adminCookie, { siteId: siteB, workerId, kind: "RFID", identifier: "00011" })).status, 400);
    });
    await t.test("concurrent duplicate enrollment creates exactly one worker", async () => {
      const results = await Promise.all(["CONCURRENT1", "CONCURRENT2"].map((id) =>
        call("post", "/api/v1/enrollments", operatorCookie, enrollment(id, "0009999999"))));
      assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
      const summary = await call("get", `/api/v1/summary?siteId=${siteA}`, operatorCookie);
      assert.equal(summary.body.workerCount, 2);
      assert.equal(summary.body.rfidCount, 2);
      assert.equal(summary.body.bleCount, 1);
    });
    await t.test("membership replacement takes effect for existing sessions", async () => {
      assert.equal((await call("put", `/api/v1/users/${viewerId}/sites`, adminCookie, { siteIds: [siteB] })).status, 200);
      assert.equal((await call("get", `/api/v1/workers?siteId=${siteA}`, viewerCookie)).status, 403);
      assert.equal((await call("get", `/api/v1/workers?siteId=${siteB}`, viewerCookie)).status, 200);
      assert.deepEqual((await call("get", "/api/me", viewerCookie)).body.siteIds, [siteB]);
      assert.equal((await call("put", `/api/v1/users/${viewerId}/sites`, adminCookie, { siteIds: [] })).status, 200);
      assert.deepEqual((await call("get", "/api/v1/sites", viewerCookie)).body, []);
    });
    await t.test("records and server-side sessions survive a fresh application instance", async () => {
      const freshApp = createApp(verifyIdentity);
      const response = await supertest(freshApp).get(`/api/v1/workers?siteId=${siteA}`)
        .set("Host", "gatekeeper.test").set("Cookie", adminCookie);
      assert.equal(response.status, 200);
      assert.ok(response.body.some((w: { id: string }) => w.id === workerId));
    });
    await t.test("site settings default to 2s green reset and 20% low battery, and persist validated updates", async () => {
      const list = await call("get", "/api/v1/sites", adminCookie);
      assert.equal(list.status, 200);
      const site = list.body.find((s: { id: string }) => s.id === siteA);
      assert.equal(site.greenLightResetSeconds, 2);
      assert.equal(site.lowBatteryAlarmPercent, 20);

      assert.equal(
        (await call("patch", `/api/v1/sites/${siteA}/settings`, operatorCookie, { greenLightResetSeconds: 4, lowBatteryAlarmPercent: 25 })).status,
        403,
      );
      assert.equal(
        (await call("patch", `/api/v1/sites/${siteA}/settings`, adminCookie, { greenLightResetSeconds: 0, lowBatteryAlarmPercent: 20 })).status,
        400,
      );
      assert.equal(
        (await call("patch", `/api/v1/sites/${siteA}/settings`, adminCookie, { greenLightResetSeconds: 31, lowBatteryAlarmPercent: 20 })).status,
        400,
      );

      const updated = await call("patch", `/api/v1/sites/${siteA}/settings`, siteAdminCookie, {
        greenLightResetSeconds: 4,
        lowBatteryAlarmPercent: 25,
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.greenLightResetSeconds, 4);
      assert.equal(updated.body.lowBatteryAlarmPercent, 25);

      const reloaded = await call("get", "/api/v1/sites", adminCookie);
      const savedSite = reloaded.body.find((s: { id: string }) => s.id === siteA);
      assert.equal(savedSite.greenLightResetSeconds, 4);
      assert.equal(savedSite.lowBatteryAlarmPercent, 25);
    });
    await t.test("disabled accounts and logged-out sessions lose access immediately", async () => {
      await db.update(users).set({ enabled: false }).where(eq(users.id, viewerId));
      assert.equal((await call("get", "/api/me", viewerCookie)).status, 401);
      assert.equal((await call("post", "/api/auth/logout", operatorCookie)).status, 204);
      assert.equal((await call("get", "/api/me", operatorCookie)).status, 401);
    });
    await t.test("audit records cover saved records without storing emergency details or identifiers", async () => {
      const records = await db.select().from(auditLogs).where(inArray(auditLogs.actor, accountIds));
      assert.ok(records.some((record) => record.action === "ENROLL"));
      assert.ok(records.some((record) => record.action === "ASSIGN"));
      const allowedKeys: Record<string, string[]> = {
        CREATE: [], UPDATE: ["siteId"], ENROLL: ["siteId", "credentialId", "kind"],
        ASSIGN: ["siteId", "workerId", "kind"], APPROVE: ["role", "siteIds"],
        SET_SITES: ["siteIds"],
      };
      for (const record of records) {
        assert.ok(accountIds.includes(record.actor), "Operator reference must be retained");
        assert.match(record.entityId, /^[0-9a-f-]{36}$/i);
        assert.ok(record.createdAt instanceof Date && Number.isFinite(record.createdAt.getTime()));
        assert.ok(Object.hasOwn(allowedKeys, record.action));
        assert.deepEqual(Object.keys(record.details as object).sort(), [...allowedKeys[record.action]].sort());
      }
      const serialized = JSON.stringify(records);
      const sensitiveValues = [
        ...Object.values(PRIVATE_AUDIT_FIXTURES), "Test emergency contact",
        ...Object.values(tokens), ...Object.keys(tokens).map(email),
        adminCookie, siteAdminCookie, viewerCookie, operatorCookie,
      ];
      for (const value of sensitiveValues) assert.ok(!serialized.includes(value), "Audit records must not contain complete sensitive fixture values");
    });
    await t.test("audit writer strips sensitive payloads before database persistence and preserves traceability", async () => {
      const [credential] = await db.select({ id: credentials.id }).from(credentials).where(eq(credentials.workerId, workerId));
      const deviceId = "00000555-0000-4000-8000-000000000001";
      const details = { siteId: siteA, workerId, deviceId, kind: "RFID" };
      await recordAudit(db, accountIds[0], "ASSIGN", "credential", credential.id, {
        ...details, ...PRIVATE_AUDIT_FIXTURES,
        request: { headers: { authorization: PRIVATE_AUDIT_FIXTURES.authorization }, body: PRIVATE_AUDIT_FIXTURES },
        credentials: [PRIVATE_AUDIT_FIXTURES],
      });
      const records = await db.select().from(auditLogs).where(eq(auditLogs.entityId, credential.id));
      const saved = records.find((r) => (r.details as { deviceId?: string }).deviceId === deviceId);
      assert.ok(saved, "Find the event by its structural device reference, not by sensitive content");
      assert.equal(saved.actor, accountIds[0]);
      assert.equal(saved.action, "ASSIGN");
      assert.equal(saved.entity, "credential");
      assert.equal(saved.entityId, credential.id);
      assert.ok(saved.createdAt instanceof Date && Number.isFinite(saved.createdAt.getTime()));
      assert.deepEqual(saved.details, details);
      for (const value of Object.values(PRIVATE_AUDIT_FIXTURES)) {
        assert.ok(!JSON.stringify(saved).includes(value), "Persisted audit row must omit private payload values");
      }
    });
  } finally {
    // Remove only fixtures owned by this unique test run; preserve all application/user data.
    await db.transaction(async (tx) => {
      if (accountIds.length) {
        await tx.delete(auditLogs).where(inArray(auditLogs.actor, accountIds));
        await tx.delete(webSessions).where(inArray(webSessions.userId, accountIds));
        await tx.delete(userSites).where(inArray(userSites.userId, accountIds));
      }
      if (siteIds.length) {
        await tx.delete(credentials).where(inArray(credentials.siteId, siteIds));
        await tx.delete(workers).where(inArray(workers.siteId, siteIds));
        await tx.delete(sites).where(inArray(sites.id, siteIds));
      }
      if (accountIds.length) await tx.delete(users).where(inArray(users.id, accountIds));
    });
    if (previousClient === undefined) delete process.env.GOOGLE_CLIENT_ID; else process.env.GOOGLE_CLIENT_ID = previousClient;
    if (previousAdmin === undefined) delete process.env.ADMIN_GOOGLE_EMAIL; else process.env.ADMIN_GOOGLE_EMAIL = previousAdmin;
    await pool.end();
  }
});
