import { Router } from "express";
import { OAuth2Client } from "google-auth-library";
import rateLimit from "express-rate-limit";
import { and, eq, isNull } from "drizzle-orm";
import { db, users } from "@workspace/db";
import { GetPublicConfigResponse, SignInGoogleBody, SignInGoogleResponse } from "@workspace/api-zod";
import { clearSession, createSession, currentUser, requireUser, userPayload } from "../lib/gatekeeper/session";
import { hashPassword, verifyPassword } from "../lib/gatekeeper/local-auth";
import { HttpError } from "../lib/gatekeeper/domain";

export type VerifiedGoogleIdentity = { sub: string; email: string; name: string };
export type IdentityVerifier = (credential: string) => Promise<VerifiedGoogleIdentity>;
const oauth = new OAuth2Client();

export const authConfigured = () => !!(
  process.env.GOOGLE_CLIENT_ID?.endsWith(".apps.googleusercontent.com") &&
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.ADMIN_GOOGLE_EMAIL || "")
);

export const localAuthConfigured = () => !!(
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.LOCAL_ADMIN_EMAIL || "") &&
  (process.env.LOCAL_ADMIN_PASSWORD || "").length >= 8
);

function parseLocalLoginBody(body: unknown): { email: string; password: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const password = typeof b.password === "string" ? b.password : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 1 || password.length > 200) {
    throw new HttpError(400, "INVALID_INPUT", "Please enter a valid email and password.");
  }
  return { email, password };
}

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
  router.get("/auth/modes", (_req, res) => {
    res.json({
      googleConfigured: authConfigured(),
      localConfigured: localAuthConfigured(),
    });
  });
  router.post("/auth/local/login", rateLimit({
    windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false,
    message: { error: "TOO_MANY_ATTEMPTS", message: "Too many sign-in attempts. Try again later." },
  }), async (req, res): Promise<void> => {
    const input = parseLocalLoginBody(req.body);
    const email = input.email;
    const envEmail = process.env.LOCAL_ADMIN_EMAIL?.trim().toLowerCase();
    const envPass = process.env.LOCAL_ADMIN_PASSWORD || "";

    // Bootstrap the configured local Edge super-admin on first valid login
    if (localAuthConfigured() && email === envEmail && input.password === envPass) {
      await db.insert(users).values({
        email,
        displayName: "Site Admin",
        role: "SUPER_ADMIN",
        passwordHash: hashPassword(envPass),
      }).onConflictDoNothing({ target: users.email });
    }

    const [user] = await db.select().from(users).where(eq(users.email, email));
    if (!user?.enabled || !verifyPassword(input.password, user.passwordHash)) {
      throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    }
    await createSession(req, res, user.id);
    res.json(SignInGoogleResponse.parse(await userPayload(user)));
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
