import { Router } from "express";
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { db, sites, workers, credentials } from "@workspace/db";
import {
  AssignCredentialBody, AssignCredentialResponse, CreateSiteBody, CreateSiteResponse,
  EnrollWorkerBody, EnrollWorkerResponse, GetRegistrySummaryQueryParams, GetRegistrySummaryResponse,
  ListCredentialsQueryParams, ListCredentialsResponse, ListSitesResponse, ListWorkersQueryParams, ListWorkersResponse,
} from "@workspace/api-zod";
import { HttpError, normalizeIdentifier, trimmedRecord, validatePhone, validateTimezone } from "../lib/gatekeeper/domain";
import { currentUser, requireUser, roles } from "../lib/gatekeeper/session";
import { allowSite, recordAudit } from "../lib/gatekeeper/registry";

const router = Router();
router.use("/v1", requireUser);

router.get("/v1/sites", async (req, res): Promise<void> => {
  const user = currentUser(req);
  const result = user.role === "SUPER_ADMIN"
    ? await db.select().from(sites).orderBy(asc(sites.name))
    : user.siteIds.length ? await db.select().from(sites).where(inArray(sites.id, user.siteIds)).orderBy(asc(sites.name)) : [];
  res.json(ListSitesResponse.parse(result));
});

router.post("/v1/sites", roles("SUPER_ADMIN"), async (req, res): Promise<void> => {
  const input = CreateSiteBody.parse(trimmedRecord(req.body));
  validateTimezone(input.timezone);
  const site = await db.transaction(async (tx) => {
    const [created] = await tx.insert(sites).values({ ...input, isTest: true }).returning();
    await recordAudit(tx, currentUser(req).id, "CREATE", "site", created.id);
    return created;
  });
  res.status(201).json(CreateSiteResponse.parse(site));
});

router.get("/v1/workers", async (req, res): Promise<void> => {
  const { siteId } = ListWorkersQueryParams.parse(req.query);
  await allowSite(currentUser(req), siteId);
  const records = await db.select().from(workers).where(eq(workers.siteId, siteId))
    .orderBy(asc(workers.lastName), asc(workers.firstName));
  res.json(ListWorkersResponse.parse(records));
});

router.post("/v1/enrollments", roles("SUPER_ADMIN", "SITE_ADMIN", "GATE_OPERATOR"), async (req, res): Promise<void> => {
  const input = EnrollWorkerBody.parse(trimmedRecord(req.body));
  await allowSite(currentUser(req), input.siteId);
  validatePhone(input.emergencyNumber);
  const identifier = normalizeIdentifier(input.kind, input.identifier);
  const saved = await db.transaction(async (tx) => {
    const [worker] = await tx.insert(workers).values({
      siteId: input.siteId, firstName: input.firstName, lastName: input.lastName,
      employer: input.employer, employeeId: input.employeeId,
      emergencyName: input.emergencyName, emergencyNumber: input.emergencyNumber, isTest: true,
    }).returning();
    const [credential] = await tx.insert(credentials).values({
      siteId: input.siteId, workerId: worker.id, kind: input.kind, identifier,
      isTest: true, verificationStatus: "UNVERIFIED",
    }).returning();
    await recordAudit(tx, currentUser(req).id, "ENROLL", "worker", worker.id, { siteId: input.siteId, credentialId: credential.id, kind: input.kind });
    return { worker, credential: { ...credential, workerName: `${worker.firstName} ${worker.lastName}` } };
  });
  res.status(201).json(EnrollWorkerResponse.parse(saved));
});

router.get("/v1/credentials", async (req, res): Promise<void> => {
  const { siteId } = ListCredentialsQueryParams.parse(req.query);
  await allowSite(currentUser(req), siteId);
  const records = await db.select({ credential: credentials, firstName: workers.firstName, lastName: workers.lastName })
    .from(credentials).innerJoin(workers, and(eq(workers.id, credentials.workerId), eq(workers.siteId, credentials.siteId)))
    .where(eq(credentials.siteId, siteId)).orderBy(asc(credentials.identifier));
  res.json(ListCredentialsResponse.parse(records.map(({ credential, firstName, lastName }) => ({
    ...credential, workerName: `${firstName} ${lastName}`,
  }))));
});

router.post("/v1/credentials", roles("SUPER_ADMIN", "SITE_ADMIN", "GATE_OPERATOR"), async (req, res): Promise<void> => {
  const input = AssignCredentialBody.parse(trimmedRecord(req.body));
  await allowSite(currentUser(req), input.siteId);
  const identifier = normalizeIdentifier(input.kind, input.identifier);
  const saved = await db.transaction(async (tx) => {
    const [worker] = await tx.select().from(workers).where(and(eq(workers.id, input.workerId), eq(workers.siteId, input.siteId)));
    if (!worker) throw new HttpError(400, "WORKER_NOT_IN_SITE", "Choose a worker from the selected site.");
    const [credential] = await tx.insert(credentials).values({
      siteId: input.siteId, workerId: worker.id, kind: input.kind, identifier,
      isTest: true, verificationStatus: "UNVERIFIED",
    }).returning();
    await recordAudit(tx, currentUser(req).id, "ASSIGN", "credential", credential.id, { siteId: input.siteId, workerId: worker.id, kind: input.kind });
    return { ...credential, workerName: `${worker.firstName} ${worker.lastName}` };
  });
  res.status(201).json(AssignCredentialResponse.parse(saved));
});

router.get("/v1/summary", async (req, res): Promise<void> => {
  const { siteId } = GetRegistrySummaryQueryParams.parse(req.query);
  await allowSite(currentUser(req), siteId);
  const [wc, rc, bc] = await Promise.all([
    db.select({ n: count() }).from(workers).where(eq(workers.siteId, siteId)),
    db.select({ n: count() }).from(credentials).where(and(eq(credentials.siteId, siteId), eq(credentials.kind, "RFID"))),
    db.select({ n: count() }).from(credentials).where(and(eq(credentials.siteId, siteId), eq(credentials.kind, "BLE"))),
  ]);
  res.json(GetRegistrySummaryResponse.parse({
    workerCount: wc[0].n, rfidCount: rc[0].n, bleCount: bc[0].n,
    dataMode: "TEST_REGISTRY", hardwareStatus: "NOT_CONNECTED",
  }));
});

export default router;
