import { createHash, randomBytes } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { and, eq, gt } from "drizzle-orm";
import { db, users, userSites, webSessions } from "@workspace/db";
import { GetCurrentUserResponse } from "@workspace/api-zod";
import { HttpError } from "./domain";

export type AppUser = ReturnType<typeof GetCurrentUserResponse.parse>;
declare global {
  namespace Express {
    interface Request { gatekeeperUser?: AppUser }
  }
}

const COOKIE = "gk_session";
const lifetime = 8 * 60 * 60 * 1000;
function cookieOptionsFor(req: Request) {
  const origin = req.get("origin") || "";
  const isHttps = req.secure || req.get("x-forwarded-proto") === "https" || origin.startsWith("https://");
  return { httpOnly: true, secure: isHttps, sameSite: "lax" as const, path: "/api" };
}
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function sessionHash(req: Request): string | null {
  const token = req.cookies?.[COOKIE];
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token) ? hashToken(token) : null;
}

export async function userPayload(user: typeof users.$inferSelect): Promise<AppUser> {
  const memberships = await db.select({ siteId: userSites.siteId }).from(userSites).where(eq(userSites.userId, user.id));
  return GetCurrentUserResponse.parse({
    id: user.id, email: user.email, displayName: user.displayName,
    role: user.role, siteIds: memberships.map((s) => s.siteId),
  });
}

export async function createSession(req: Request, res: Response, userId: string): Promise<void> {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const previous = sessionHash(req);
  await db.transaction(async (tx) => {
    if (previous) await tx.delete(webSessions).where(eq(webSessions.tokenHash, previous));
    await tx.insert(webSessions).values({ tokenHash, userId, expiresAt: new Date(Date.now() + lifetime) });
  });
  res.cookie(COOKIE, token, { ...cookieOptionsFor(req), maxAge: lifetime });
}

export async function clearSession(req: Request, res: Response): Promise<void> {
  const tokenHash = sessionHash(req);
  if (tokenHash) await db.delete(webSessions).where(eq(webSessions.tokenHash, tokenHash));
  res.clearCookie(COOKIE, cookieOptionsFor(req));
}

export async function requireUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const tokenHash = sessionHash(req);
  if (!tokenHash) throw new HttpError(401, "UNAUTHORIZED", "Sign in with an approved Google account.");
  const [record] = await db.select({ user: users }).from(webSessions)
    .innerJoin(users, eq(users.id, webSessions.userId))
    .where(and(eq(webSessions.tokenHash, tokenHash), gt(webSessions.expiresAt, new Date()), eq(users.enabled, true)));
  if (!record) throw new HttpError(401, "UNAUTHORIZED", "Your session has expired. Please sign in again.");
  // Membership and role are always read from the database, never trusted from a stale cookie.
  req.gatekeeperUser = await userPayload(record.user);
  next();
}

export function currentUser(req: Request): AppUser {
  if (!req.gatekeeperUser) throw new HttpError(401, "UNAUTHORIZED", "Sign-in required.");
  return req.gatekeeperUser;
}

export function roles(...allowed: AppUser["role"][]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!allowed.includes(currentUser(req).role)) throw new HttpError(403, "FORBIDDEN", "Your role cannot perform this action.");
    next();
  };
}

export function sameOrigin(req: Request, _res: Response, next: NextFunction): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) { next(); return; }
  try {
    const origin = req.get("origin");
    if (!origin || new URL(origin).host !== req.get("host")) throw new Error("Origin mismatch");
  } catch {
    throw new HttpError(403, "INVALID_ORIGIN", "State-changing requests must come from this application.");
  }
  next();
}
