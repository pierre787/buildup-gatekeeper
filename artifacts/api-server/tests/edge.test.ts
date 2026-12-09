import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { eq } from "drizzle-orm";
import { db, auditLogs, credentials, gateways, presenceEvents, sites, users, workerPresence, workers } from "@workspace/db";
import { createApp } from "../src/app";

const ORIGIN = "http://127.0.0.1";
const HOST = "127.0.0.1";

test("GateKeeper Edge: local offline login, gateway registry, 10-digit RFID scan, and live TV", async (t) => {
  const suffix = `edge-${Date.now()}`;
  const adminEmail = `admin.${suffix}@gatekeeper.local`;
  const adminPassword = "EdgeLabPassword2026!";

  const prevEmail = process.env.LOCAL_ADMIN_EMAIL;
  const prevPass = process.env.LOCAL_ADMIN_PASSWORD;
  process.env.LOCAL_ADMIN_EMAIL = adminEmail;
  process.env.LOCAL_ADMIN_PASSWORD = adminPassword;

  const app = createApp();
  let siteId = "";

  t.after(async () => {
    if (siteId) {
      await db.delete(presenceEvents).where(eq(presenceEvents.siteId, siteId));
      await db.delete(workerPresence).where(eq(workerPresence.siteId, siteId));
      await db.delete(gateways).where(eq(gateways.siteId, siteId));
      await db.delete(credentials).where(eq(credentials.siteId, siteId));
      await db.delete(workers).where(eq(workers.siteId, siteId));
      await db.delete(sites).where(eq(sites.id, siteId));
    }
    const [testUser] = await db.select().from(users).where(eq(users.email, adminEmail));
    if (testUser) {
      await db.delete(auditLogs).where(eq(auditLogs.actor, testUser.id));
      await db.delete(users).where(eq(users.id, testUser.id));
    }
    if (prevEmail === undefined) delete process.env.LOCAL_ADMIN_EMAIL;
    else process.env.LOCAL_ADMIN_EMAIL = prevEmail;
    if (prevPass === undefined) delete process.env.LOCAL_ADMIN_PASSWORD;
    else process.env.LOCAL_ADMIN_PASSWORD = prevPass;
  });

  // 1. Modes endpoint reports localConfigured = true
  const modes = await request(app).get("/api/auth/modes").set("Host", HOST);
  assert.equal(modes.status, 200);
  assert.equal(modes.body.localConfigured, true);

  // 2. Wrong password rejected
  const badLogin = await request(app)
    .post("/api/auth/local/login")
    .set("Host", HOST)
    .set("Origin", ORIGIN)
    .send({ email: adminEmail, password: "wrong-password" });
  assert.equal(badLogin.status, 401);

  // 3. Valid local admin login bootstraps SUPER_ADMIN and sets session cookie (works over LAN HTTP)
  const login = await request(app)
    .post("/api/auth/local/login")
    .set("Host", HOST)
    .set("Origin", ORIGIN)
    .send({ email: adminEmail, password: adminPassword });
  assert.equal(login.status, 200);
  assert.equal(login.body.role, "SUPER_ADMIN");
  const cookie = login.headers["set-cookie"]?.[0]?.split(";")[0];
  assert.ok(cookie?.startsWith("gk_session="));

  // 4. Create site + register lab Minew G1 gateways
  const siteRes = await request(app)
    .post("/api/v1/sites")
    .set("Host", HOST)
    .set("Origin", ORIGIN)
    .set("Cookie", cookie)
    .send({ code: `EDGE-${Date.now().toString().slice(-5)}`, name: "Lab Edge Site", timezone: "America/Toronto" });
  assert.equal(siteRes.status, 201);
  siteId = siteRes.body.id;

  const gw1 = await request(app)
    .post(`/api/v1/sites/${siteId}/gateways`)
    .set("Host", HOST)
    .set("Origin", ORIGIN)
    .set("Cookie", cookie)
    .send({ name: "G1 Entrée", mac: "AC:23:3F:C0:E2:2B", role: "OUTSIDE" });
  assert.equal(gw1.status, 201);
  assert.equal(gw1.body.mac, "ac233fc0e22b");

  // 5. Enroll worker with 10-digit leading-zero RFID card (0001234567)
  const enroll = await request(app)
    .post("/api/v1/enrollments")
    .set("Host", HOST)
    .set("Origin", ORIGIN)
    .set("Cookie", cookie)
    .send({
      siteId,
      firstName: "Fred",
      lastName: "Lab",
      employer: "ThingsFactory",
      employeeId: `EMP-${suffix}`,
      emergencyName: "Secret Emergency Contact",
      emergencyNumber: "514-555-9999",
      kind: "RFID",
      identifier: "0001234567",
    });
  assert.equal(enroll.status, 201);

  // 6. Tap RFID card (AUTO -> IN)
  const scanIn = await request(app)
    .post(`/api/v1/sites/${siteId}/rfid-scan`)
    .set("Host", HOST)
    .set("Origin", ORIGIN)
    .set("Cookie", cookie)
    .send({ identifier: "0001234567" });
  assert.equal(scanIn.status, 201);
  assert.equal(scanIn.body.direction, "IN");
  assert.equal(scanIn.body.identifier, "0001234567");

  // 7. Live TV endpoint returns real on-site count=1 without leaking emergency contact or credentials
  const tv = await request(app).get(`/api/tv/live?siteCode=${encodeURIComponent(siteRes.body.code)}`).set("Host", HOST);
  assert.equal(tv.status, 200);
  assert.equal(tv.body.onSiteCount, 1);
  assert.equal(tv.body.workersOnSite[0].firstName, "Fred");
  assert.equal(JSON.stringify(tv.body).includes("514-555-9999"), false);
  assert.equal(JSON.stringify(tv.body).includes("0001234567"), false);

  // 8. Tap RFID card again (AUTO -> OUT)
  const scanOut = await request(app)
    .post(`/api/v1/sites/${siteId}/rfid-scan`)
    .set("Host", HOST)
    .set("Origin", ORIGIN)
    .set("Cookie", cookie)
    .send({ identifier: "0001234567" });
  assert.equal(scanOut.status, 201);
  assert.equal(scanOut.body.direction, "OUT");

  const liveAfter = await request(app)
    .get(`/api/v1/sites/${siteId}/live`)
    .set("Host", HOST)
    .set("Cookie", cookie);
  assert.equal(liveAfter.status, 200);
  assert.equal(liveAfter.body.onSiteCount, 0);
  assert.equal(liveAfter.body.recentEvents.length, 2);
});
