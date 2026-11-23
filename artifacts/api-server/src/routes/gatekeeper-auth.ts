import { Router } from "express";
import { OAuth2Client } from "google-auth-library";
import rateLimit from "express-rate-limit";
import { and, eq, isNull } from "drizzle-orm";
import { db, users } from "@workspace/db";
import { GetPublicConfigResponse, SignInGoogleBody, SignInGoogleResponse } from "@workspace/api-zod";
import { clearSession, createSession, currentUser, requireUser, userPayload } from "../lib/gatekeeper/session";
import { HttpError } from "../lib/gatekeeper/domain";

export type VerifiedGoogleIdentity = { sub: string; email: string; name: string };
export type IdentityVerifier = (credential: string) => Promise<VerifiedGoogleIdentity>;
const oauth = new OAuth2Client();

export const authConfigured = () => !!(
  process.env.GOOGLE_CLIENT_ID?.endsWith(".apps.googleusercontent.com") &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.ADMIN_GOOGLE_EMAIL || "")
);

export async function verifyGoogleIdentity(credential: string): Promise<VerifiedGoogleIdentity> {
  try {
    const ticket = await oauth.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
    const identity = ticket.getPayload();
    if (!identity?.email_verified || !identity.email || !identity.sub) throw new Error("Unverified identity");
    return { sub: identity.sub, email: identity.email.toLowerCase(), name: identity.name || identity.email };
  } catch {
    throw new HttpError(401, "INVALID_GOOGLE_IDENTITY", "Google sign-in could not be verified. Please try again.");
  }
}

// The verifier is injectable only by in-process tests, never through a request or environment bypass.
export function createAuthRouter(verifyIdentity: IdentityVerifier = verifyGoogleIdentity) {
  const router = Router();
  router.get("/public-config", (_req, res) => {
    res.json(GetPublicConfigResponse.parse({
      configured: authConfigured(),
      googleClientId: process.env.GOOGLE_CLIENT_ID || "",
      environment: process.env.NODE_ENV === "production" ? "PRODUCTION" : "DEVELOPMENT",
      hardwareStatus: "NOT_CONNECTED",
    }));
  });
  router.post("/auth/google", rateLimit({
    windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false,
    message: { error: "TOO_MANY_ATTEMPTS", message: "Too many sign-in attempts. Try again later." },
  }), async (req, res): Promise<void> => {
    if (!authConfigured()) throw new HttpError(503, "AUTH_NOT_CONFIGURED", "Google sign-in setup is required.");
    const { credential } = SignInGoogleBody.parse(req.body);
    const identity = await verifyIdentity(credential);
    const email = identity.email.toLowerCase();
    // Bootstrap only after verified Google identity, only for the owner-configured exact email.
    // Existing accounts (including disabled ones) are never elevated or re-enabled by this logic.
    if (email === process.env.ADMIN_GOOGLE_EMAIL?.trim().toLowerCase()) {
      await db.insert(users).values({
        email, googleSub: identity.sub, displayName: identity.name, role: "SUPER_ADMIN",
      }).onConflictDoNothing({ target: users.email });
    }
    let [user] = await db.select().from(users).where(eq(users.email, email));
    if (!user?.enabled || (user.googleSub && user.googleSub !== identity.sub)) {
      throw new HttpError(403, "NOT_APPROVED", "This Google account has not been approved for Gatekeeper.");
    }
    if (!user.googleSub) {
      await db.update(users).set({ googleSub: identity.sub, displayName: identity.name })
        .where(and(eq(users.id, user.id), isNull(users.googleSub)));
      [user] = await db.select().from(users).where(eq(users.id, user.id));
      if (!user?.enabled || user.googleSub !== identity.sub) throw new HttpError(403, "NOT_APPROVED", "Account identity mismatch.");
    }
    await createSession(req, res, user.id);
    res.json(SignInGoogleResponse.parse(await userPayload(user)));
  });
  router.get("/me", requireUser, (req, res) => { res.json(currentUser(req)); });
  router.post("/auth/logout", async (req, res): Promise<void> => {
    await clearSession(req, res); res.sendStatus(204);
  });
  return router;
}
