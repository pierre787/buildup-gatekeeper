import { and, eq, inArray } from "drizzle-orm";
import { db, auditLogs, sites, userSites } from "@workspace/db";
import type { AppUser } from "./session";
import { HttpError } from "./domain";
import { createAuditEvent } from "./audit";

export async function allowSite(user: AppUser, siteId: string): Promise<void> {
  if (user.role !== "SUPER_ADMIN") {
    // Query again inside each operation so a revoked membership is not trusted from client state.
    const [member] = await db.select().from(userSites)
      .where(and(eq(userSites.userId, user.id), eq(userSites.siteId, siteId)));
    if (!member) throw new HttpError(403, "SITE_NOT_ALLOWED", "You do not have access to this site.");
  }
  const [site] = await db.select({ id: sites.id }).from(sites).where(eq(sites.id, siteId));
  if (!site) throw new HttpError(404, "SITE_NOT_FOUND", "Site not found.");
}

export async function validateSiteIds(siteIds: string[]): Promise<void> {
  if (new Set(siteIds).size !== siteIds.length) throw new HttpError(400, "DUPLICATE_SITE", "Select each site only once.");
  if (!siteIds.length) return;
  const found = await db.select({ id: sites.id }).from(sites).where(inArray(sites.id, siteIds));
  if (found.length !== siteIds.length) throw new HttpError(400, "INVALID_SITE", "One or more selected sites do not exist.");
}

type AuditExecutor = Pick<typeof db, "insert">;
export async function recordAudit(tx: AuditExecutor, actor: string, action: string, entity: string, entityId: string, details: unknown = {}): Promise<void> {
  await tx.insert(auditLogs).values(createAuditEvent(actor, action, entity, entityId, details));
}
