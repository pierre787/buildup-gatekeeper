import { Router } from "express";
import { asc, eq } from "drizzle-orm";
import { db, users, userSites } from "@workspace/db";
import { ApproveUserBody, ApproveUserResponse, ListUsersResponse, SetUserSitesBody, SetUserSitesParams, SetUserSitesResponse } from "@workspace/api-zod";
import { currentUser, roles, userPayload } from "../lib/gatekeeper/session";
import { HttpError, trimmedRecord } from "../lib/gatekeeper/domain";
import { recordAudit, validateSiteIds } from "../lib/gatekeeper/registry";

const router = Router();
// Mounted after the registry router's /v1 authentication middleware.
router.use("/v1/users", roles("SUPER_ADMIN"));
router.get("/v1/users", async (_req, res): Promise<void> => {
  const records = await db.select().from(users).orderBy(asc(users.email));
  const result = await Promise.all(records.map(async (u) => ({ ...await userPayload(u), enabled: u.enabled })));
  res.json(ListUsersResponse.parse(result));
});
router.post("/v1/users", async (req, res): Promise<void> => {
  const input = ApproveUserBody.parse(trimmedRecord(req.body));
  await validateSiteIds(input.siteIds);
  const user = await db.transaction(async (tx) => {
    const [created] = await tx.insert(users).values({ email: input.email.toLowerCase(), role: input.role }).returning();
    if (input.siteIds.length) await tx.insert(userSites).values(input.siteIds.map((siteId) => ({ userId: created.id, siteId })));
    await recordAudit(tx, currentUser(req).id, "APPROVE", "user", created.id, { role: input.role, siteIds: input.siteIds });
    return created;
  });
  res.status(201).json(ApproveUserResponse.parse({ ...await userPayload(user), enabled: user.enabled }));
});
router.put("/v1/users/:id/sites", async (req, res): Promise<void> => {
  const { id } = SetUserSitesParams.parse(req.params);
  const { siteIds } = SetUserSitesBody.parse(req.body);
  await validateSiteIds(siteIds);
  const [user] = await db.select().from(users).where(eq(users.id, id));
  if (!user) throw new HttpError(404, "USER_NOT_FOUND", "Approved account not found.");
  await db.transaction(async (tx) => {
    await tx.delete(userSites).where(eq(userSites.userId, id));
    if (siteIds.length) await tx.insert(userSites).values(siteIds.map((siteId) => ({ userId: id, siteId })));
    await recordAudit(tx, currentUser(req).id, "SET_SITES", "user", id, { siteIds });
  });
  res.json(SetUserSitesResponse.parse({ ...await userPayload(user), enabled: user.enabled }));
});
export default router;
