import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db.js";
import { env } from "./env.js";
import { HttpError } from "./http.js";
import { logger } from "./logger.js";
import { hmacSha256Hex, randomToken, safeEqualString } from "./signatures.js";
import {
  buildGoogleAuthUrl,
  createPkcePair,
  parseAndVerifyGoogleIdToken,
  resolveOAuthOrigin,
  sanitizeNextPath,
  signOAuthStatePayload,
  verifyOAuthStatePayload,
} from "./google-oauth-helpers.js";

export const USER_SESSION_COOKIE = "aw_user_session";
export const OAUTH_STATE_COOKIE = "aw_google_oauth";
const USER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

const hashToken = (token) => hmacSha256Hex(env.userSessionSecret, token);

export function getGoogleCallbackUri(request) {
  const origin = resolveOAuthOrigin({
    host: request.headers.get("host") || "",
    forwardedHost: request.headers.get("x-forwarded-host") || "",
    forwardedProto: request.headers.get("x-forwarded-proto") || "",
    appUrl: env.appUrl,
  });
  return `${origin}/api/auth/google/callback`;
}

/** Creates the signed OAuth state cookie and returns the Google authorization URL. */
export async function startGoogleOAuth(request, nextParam) {
  const { clientId } = env.google;
  const state = randomToken(24);
  const nonce = randomToken(24);
  const { codeVerifier, codeChallenge } = createPkcePair();
  const next = sanitizeNextPath(nextParam);
  const redirectUri = getGoogleCallbackUri(request);

  const signedCookie = signOAuthStatePayload(
    { state, nonce, codeVerifier, next, redirectUri, exp: Date.now() + OAUTH_STATE_TTL_MS },
    env.userSessionSecret
  );

  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, signedCookie, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
  });

  return buildGoogleAuthUrl({ clientId, redirectUri, state, nonce, codeChallenge });
}

/** Verifies the Google callback, exchanges code for tokens, upserts the User and sets session cookie. */
export async function completeGoogleOAuth(request) {
  const store = await cookies();
  const rawStateCookie = store.get(OAUTH_STATE_COOKIE)?.value;
  store.delete(OAUTH_STATE_COOKIE);

  const saved = verifyOAuthStatePayload(rawStateCookie, env.userSessionSecret);
  if (!saved) throw new HttpError(400, "Sign-in session expired. Please try again.");

  const { searchParams } = new URL(request.url);
  const errorParam = searchParams.get("error");
  if (errorParam) {
    return { ok: false, reason: errorParam === "access_denied" ? "cancelled" : "oauth_failed", next: saved.next };
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  if (!code || !state || !safeEqualString(state, saved.state)) {
    throw new HttpError(400, "Invalid sign-in state. Please try again.");
  }

  const { clientId, clientSecret } = env.google;
  const redirectUri = saved.redirectUri || getGoogleCallbackUri(request);

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: saved.codeVerifier,
    }),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    const errBody = await tokenRes.json().catch(() => ({}));
    logger.warn("Google OAuth token exchange failed", {
      status: tokenRes.status,
      error: errBody?.error,
      description: errBody?.error_description,
    });
    return { ok: false, reason: "oauth_failed", next: saved.next };
  }

  const tokens = await tokenRes.json();
  let profile;
  try {
    profile = parseAndVerifyGoogleIdToken(tokens.id_token, {
      clientId,
      expectedNonce: saved.nonce,
    });
  } catch (err) {
    const reason = /not verified/i.test(err?.message || "") ? "email_unverified" : "oauth_failed";
    return { ok: false, reason, next: saved.next };
  }

  // Fallback to userinfo if name or picture was omitted from the ID token.
  if ((!profile.avatarUrl || !profile.name) && tokens.access_token) {
    try {
      const infoRes = await fetch(GOOGLE_USERINFO_URL, {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
        cache: "no-store",
      });
      if (infoRes.ok) {
        const info = await infoRes.json();
        if (!profile.avatarUrl && typeof info.picture === "string" && info.picture.startsWith("https://")) {
          profile.avatarUrl = info.picture.slice(0, 500);
        }
        if (typeof info.name === "string" && info.name.trim()) {
          profile.name = info.name.trim().replace(/[<>]/g, "").slice(0, 80) || profile.name;
        }
      }
    } catch {}
  }

  const user = await upsertGoogleUserAndCreateSession(profile);
  if (!user) {
    return { ok: false, reason: "inactive", next: saved.next };
  }

  return { ok: true, user, next: sanitizeNextPath(saved.next) };
}

export async function upsertGoogleUserAndCreateSession({ googleId, email, name, avatarUrl }) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ googleId }, { email }] },
  });
  if (existing && !existing.isActive) return null;

  const now = new Date();
  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { googleId, email, name, avatarUrl, lastLoginAt: now },
      })
    : await prisma.user.create({
        data: { googleId, email, name, avatarUrl, lastLoginAt: now },
      });

  // Attach any prior guest orders made with this verified Google email so full order history appears.
  await prisma.order.updateMany({
    where: { customerEmail: email, userId: null },
    data: { userId: user.id },
  });

  await createUserSession(user.id);
  return user;
}

export async function createUserSession(userId) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + USER_SESSION_TTL_MS);

  await prisma.$transaction([
    prisma.userSession.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } }),
    prisma.userSession.create({
      data: {
        tokenHash: hashToken(token),
        csrfToken: randomToken(24),
        userId,
        expiresAt,
      },
    }),
  ]);

  const store = await cookies();
  store.set(USER_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** Returns { user, session } for a valid, unexpired session of an active customer, else null. */
export async function getCurrentUser() {
  const store = await cookies();
  const token = store.get(USER_SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;

  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      },
    },
  });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;

  const { user, ...rest } = session;
  return { user, session: rest };
}

export async function destroyUserSession() {
  const store = await cookies();
  const token = store.get(USER_SESSION_COOKIE)?.value;
  if (token) {
    await prisma.userSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  store.delete(USER_SESSION_COOKIE);
}

/** For protected customer pages: redirects to /login?next=... when not signed in. */
export async function requireUserPage(nextPath = "/account") {
  const current = await getCurrentUser();
  if (!current) redirect(`/login?next=${encodeURIComponent(sanitizeNextPath(nextPath))}`);
  return current;
}

/** For customer API route handlers: validates session and per-session CSRF token on mutations. */
export async function requireUserApi(request) {
  const current = await getCurrentUser();
  if (!current) throw new HttpError(401, "Please sign in to continue.");
  if (!["GET", "HEAD"].includes(request.method)) {
    const header = request.headers.get("x-csrf-token");
    if (!safeEqualString(header, current.session.csrfToken)) throw new HttpError(403, "Forbidden");
  }
  return current;
}
