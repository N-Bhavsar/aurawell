import crypto from "node:crypto";
import { hmacSha256Hex, randomToken, safeEqualString } from "./signatures.js";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

/**
 * Ensures post-login redirect stays inside the storefront and never targets /api or /admin or external hosts.
 */
export function sanitizeNextPath(nextPath) {
  const value = String(nextPath ?? "").trim();
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/api") ||
    value.startsWith("/admin") ||
    /[\s<>\\]/.test(value)
  ) {
    return "/account";
  }
  return value;
}

/**
 * Resolves the live public origin for OAuth redirect_uri from request headers,
 * falling back to NEXT_PUBLIC_APP_URL outside a request.
 */
export function resolveOAuthOrigin({ host = "", forwardedHost = "", forwardedProto = "", appUrl = "" } = {}) {
  const rawHost = String(forwardedHost || host || "").split(",")[0].trim();
  const cleanAppUrl = String(appUrl || "").replace(/\/$/, "");
  if (!rawHost) return cleanAppUrl || "http://localhost:3000";

  const lowerHost = rawHost.toLowerCase();
  const isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(lowerHost);
  const proto = String(forwardedProto || "").split(",")[0].trim().toLowerCase() || (isLocalHost ? "http" : "https");
  return `${proto}://${rawHost}`;
}

/** Generates a PKCE code_verifier and S256 code_challenge. */
export function createPkcePair() {
  const codeVerifier = randomToken(32);
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

/** Signs the short-lived OAuth state payload stored in an HTTP-only cookie. */
export function signOAuthStatePayload(payload, secret) {
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = hmacSha256Hex(secret, encoded);
  return `${encoded}.${sig}`;
}

/** Verifies and decodes the signed OAuth state cookie. Returns null if invalid or expired. */
export function verifyOAuthStatePayload(cookieValue, secret, nowMs = Date.now()) {
  if (typeof cookieValue !== "string" || !secret) return null;
  const dot = cookieValue.indexOf(".");
  if (dot <= 0) return null;
  const encoded = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  if (!encoded || !sig) return null;
  const expectedSig = hmacSha256Hex(secret, encoded);
  if (!safeEqualString(expectedSig, sig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.exp !== "number" || parsed.exp <= nowMs) return null;
    if (typeof parsed.state !== "string" || typeof parsed.nonce !== "string" || typeof parsed.codeVerifier !== "string") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Builds the Google OAuth 2.0 authorization URL with PKCE + OIDC nonce. */
export function buildGoogleAuthUrl({ clientId, redirectUri, state, nonce, codeChallenge }) {
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("nonce", nonce);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

/**
 * Decodes and validates a Google OIDC ID token received directly from Google's TLS-authenticated
 * token endpoint (per OIDC Core 1.0 section 3.1.3.7).
 */
export function parseAndVerifyGoogleIdToken(idToken, { clientId, expectedNonce, nowSeconds = Math.floor(Date.now() / 1000) }) {
  if (typeof idToken !== "string") throw new Error("Missing Google ID token");
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Malformed Google ID token");

  let payload;
  try {
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    throw new Error("Invalid Google ID token payload");
  }

  const validIssuer = payload.iss === "https://accounts.google.com" || payload.iss === "accounts.google.com";
  if (!validIssuer) throw new Error("Invalid Google token issuer");
  if (payload.aud !== clientId) throw new Error("Google token audience mismatch");
  if (typeof payload.exp !== "number" || payload.exp <= nowSeconds) throw new Error("Google token has expired");
  if (expectedNonce && !safeEqualString(String(payload.nonce || ""), String(expectedNonce))) {
    throw new Error("Google token nonce mismatch");
  }
  if (!payload.sub || typeof payload.sub !== "string") throw new Error("Missing Google account subject");
  if (!payload.email || typeof payload.email !== "string") throw new Error("Missing Google account email");
  if (payload.email_verified !== true) throw new Error("Google account email is not verified");

  const email = payload.email.trim().toLowerCase();
  const rawName = typeof payload.name === "string" ? payload.name.trim() : "";
  const fallbackName = email.split("@")[0] || "Customer";
  const name = (rawName || fallbackName).replace(/[<>]/g, "").slice(0, 80) || "Customer";
  const avatarUrl =
    typeof payload.picture === "string" && payload.picture.startsWith("https://") ? payload.picture.slice(0, 500) : null;

  return {
    googleId: payload.sub,
    email,
    name,
    avatarUrl,
  };
}
