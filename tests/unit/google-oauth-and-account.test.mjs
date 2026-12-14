import { describe, test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  buildGoogleAuthUrl,
  createPkcePair,
  parseAndVerifyGoogleIdToken,
  resolveOAuthOrigin,
  sanitizeNextPath,
  signOAuthStatePayload,
  verifyOAuthStatePayload,
} from "../../src/lib/server/google-oauth-helpers.js";
import { userAddressSchema, userProfileSchema } from "../../src/lib/server/validation.js";

function makeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.fakesig`;
}

describe("Google OAuth helpers", () => {
  test("sanitizeNextPath keeps safe storefront paths and blocks open redirects or admin/api paths", () => {
    assert.equal(sanitizeNextPath("/checkout"), "/checkout");
    assert.equal(sanitizeNextPath("/account/orders?tab=active"), "/account/orders?tab=active");
    assert.equal(sanitizeNextPath("//evil.com"), "/account");
    assert.equal(sanitizeNextPath("https://evil.com"), "/account");
    assert.equal(sanitizeNextPath("/admin/orders"), "/account");
    assert.equal(sanitizeNextPath("/api/auth/logout"), "/account");
    assert.equal(sanitizeNextPath(""), "/account");
    assert.equal(sanitizeNextPath(null), "/account");
  });

  test("resolveOAuthOrigin resolves live host and forwarded proto", () => {
    assert.equal(
      resolveOAuthOrigin({ host: "localhost:3000", appUrl: "https://aaurawell.com" }),
      "http://localhost:3000"
    );
    assert.equal(
      resolveOAuthOrigin({
        host: "internal:3000",
        forwardedHost: "aaurawell.com",
        forwardedProto: "https",
        appUrl: "http://localhost:3000",
      }),
      "https://aaurawell.com"
    );
    assert.equal(resolveOAuthOrigin({ appUrl: "https://aaurawell.com/" }), "https://aaurawell.com");
  });

  test("createPkcePair creates a valid S256 verifier and challenge", () => {
    const { codeVerifier, codeChallenge } = createPkcePair();
    assert.ok(codeVerifier.length >= 43);
    const expected = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
    assert.equal(codeChallenge, expected);
  });

  test("signOAuthStatePayload and verifyOAuthStatePayload enforce signature and expiry", () => {
    const secret = "a_very_long_test_secret_with_more_than_32_chars";
    const now = 1_700_000_000_000;
    const cookie = signOAuthStatePayload(
      { state: "s1", nonce: "n1", codeVerifier: "v1", next: "/checkout", exp: now + 60_000 },
      secret
    );
    const verified = verifyOAuthStatePayload(cookie, secret, now + 1000);
    assert.equal(verified?.state, "s1");
    assert.equal(verified?.next, "/checkout");

    assert.equal(verifyOAuthStatePayload(cookie, "different_secret_32_characters_long", now + 1000), null);
    assert.equal(verifyOAuthStatePayload(cookie, secret, now + 60_001), null);
    assert.equal(verifyOAuthStatePayload(`${cookie}tamper`, secret, now + 1000), null);
  });

  test("buildGoogleAuthUrl builds a complete PKCE + OIDC URL", () => {
    const url = new URL(
      buildGoogleAuthUrl({
        clientId: "cid-123",
        redirectUri: "https://aaurawell.com/api/auth/google/callback",
        state: "state-abc",
        nonce: "nonce-xyz",
        codeChallenge: "challenge-123",
      })
    );
    assert.equal(url.origin, "https://accounts.google.com");
    assert.equal(url.searchParams.get("client_id"), "cid-123");
    assert.equal(url.searchParams.get("response_type"), "code");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(url.searchParams.get("scope"), "openid email profile");
  });

  test("parseAndVerifyGoogleIdToken validates claims and rejects invalid tokens", () => {
    const now = 1_700_000_000;
    const validToken = makeJwt({
      iss: "https://accounts.google.com",
      aud: "google-client-id",
      sub: "10987654321",
      email: "Priya.Sharma@Gmail.com",
      email_verified: true,
      name: "Priya Sharma",
      picture: "https://lh3.googleusercontent.com/a/avatar",
      nonce: "nonce-1",
      exp: now + 300,
    });

    const parsed = parseAndVerifyGoogleIdToken(validToken, {
      clientId: "google-client-id",
      expectedNonce: "nonce-1",
      nowSeconds: now,
    });
    assert.deepEqual(parsed, {
      googleId: "10987654321",
      email: "priya.sharma@gmail.com",
      name: "Priya Sharma",
      avatarUrl: "https://lh3.googleusercontent.com/a/avatar",
    });

    assert.throws(() =>
      parseAndVerifyGoogleIdToken(
        makeJwt({
          iss: "https://accounts.google.com",
          aud: "google-client-id",
          sub: "1",
          email: "a@gmail.com",
          email_verified: false,
          nonce: "nonce-1",
          exp: now + 300,
        }),
        { clientId: "google-client-id", expectedNonce: "nonce-1", nowSeconds: now }
      )
    );

    assert.throws(() =>
      parseAndVerifyGoogleIdToken(validToken, {
        clientId: "other-client",
        expectedNonce: "nonce-1",
        nowSeconds: now,
      })
    );

    assert.throws(() =>
      parseAndVerifyGoogleIdToken(validToken, {
        clientId: "google-client-id",
        expectedNonce: "wrong-nonce",
        nowSeconds: now,
      })
    );

    assert.throws(() =>
      parseAndVerifyGoogleIdToken(validToken, {
        clientId: "google-client-id",
        expectedNonce: "nonce-1",
        nowSeconds: now + 301,
      })
    );
  });
});

describe("Customer account validation", () => {
  test("validates and normalizes userProfileSchema", () => {
    const parsed = userProfileSchema.parse({ name: "  Priya Sharma ", phone: "98765 43210" });
    assert.deepEqual(parsed, { name: "Priya Sharma", phone: "+919876543210" });

    const cleared = userProfileSchema.parse({ name: "Priya", phone: "" });
    assert.deepEqual(cleared, { name: "Priya", phone: null });

    assert.throws(() => userProfileSchema.parse({ name: "Priya", email: "evil@test.com" }));
  });

  test("validates userAddressSchema and rejects invalid PIN or unknown fields", () => {
    const addr = userAddressSchema.parse({
      label: "Home",
      fullName: "Priya Sharma",
      phone: "9876543210",
      addressLine1: "12 Lotus Residency, SG Highway",
      city: "Ahmedabad",
      state: "Gujarat",
      postalCode: "380015",
      country: "India",
      isDefault: true,
    });
    assert.equal(addr.phone, "+919876543210");
    assert.equal(addr.isDefault, true);

    assert.throws(() =>
      userAddressSchema.parse({
        label: "Home",
        fullName: "Priya Sharma",
        phone: "9876543210",
        addressLine1: "12 Lotus Residency",
        city: "Ahmedabad",
        state: "Gujarat",
        postalCode: "012345",
      })
    );
  });
});
