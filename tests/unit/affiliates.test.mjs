import { test, describe } from "node:test";
import assert from "node:assert/strict";
import {
  buildAffiliateDirectUrl,
  buildAffiliateShortUrl,
  formatConversionRate,
  resolveStoreUrl,
  sanitizeDestinationPath,
  slugifyAffiliateCode,
} from "../../src/lib/affiliates.js";

describe("affiliate helpers", () => {
  test("sanitizeDestinationPath keeps safe relative store paths and blocks open redirects", () => {
    assert.equal(sanitizeDestinationPath("/"), "/");
    assert.equal(sanitizeDestinationPath("/shop/gut-comfort-gummy"), "/shop/gut-comfort-gummy");
    assert.equal(sanitizeDestinationPath("/shop?category=gut"), "/shop?category=gut");
    assert.equal(sanitizeDestinationPath("//evil.com"), "/");
    assert.equal(sanitizeDestinationPath("https://evil.com"), "/");
    assert.equal(sanitizeDestinationPath("/shop\\evil"), "/");
    assert.equal(sanitizeDestinationPath(""), "/");
  });

  test("slugifyAffiliateCode generates clean URL-safe codes", () => {
    assert.equal(slugifyAffiliateCode("Priya Instagram Bio!"), "priya-instagram-bio");
    assert.equal(slugifyAffiliateCode("  YouTube Launch 2026  "), "youtube-launch-2026");
  });

  test("builds short and direct affiliate URLs", () => {
    assert.equal(buildAffiliateShortUrl("https://aaurawell.com/", "priya-ig"), "https://aaurawell.com/r/priya-ig");
    assert.equal(buildAffiliateDirectUrl("https://aaurawell.com/", "priya-ig", "/shop"), "https://aaurawell.com/shop?ref=priya-ig");
    assert.equal(buildAffiliateDirectUrl("https://aaurawell.com", "priya-ig", "/shop?sort=top"), "https://aaurawell.com/shop?sort=top&ref=priya-ig");
  });

  test("formats conversion rates cleanly", () => {
    assert.equal(formatConversionRate(0, 0), "0%");
    assert.equal(formatConversionRate(0, 25), "0%");
    assert.equal(formatConversionRate(5, 100), "5%");
    assert.equal(formatConversionRate(3, 24), "12.5%");
  });

  test("resolves live store URL from request headers instead of static localhost fallback", () => {
    assert.equal(
      resolveStoreUrl({
        host: "aurawell.duckdns.org",
        forwardedProto: "https",
        appUrl: "http://localhost:3000",
        appMode: "store",
      }),
      "https://aurawell.duckdns.org"
    );

    assert.equal(
      resolveStoreUrl({
        host: "admin.aaurawell.com",
        forwardedProto: "https",
        appUrl: "https://aaurawell.com",
        adminHosts: "admin.aaurawell.com",
      }),
      "https://aaurawell.com"
    );

    assert.equal(
      resolveStoreUrl({
        host: "admin.myshop.com",
        forwardedProto: "https",
        appUrl: "http://localhost:3000",
        adminHosts: "admin.myshop.com",
      }),
      "https://myshop.com"
    );

    assert.equal(
      resolveStoreUrl({
        host: "localhost:3001",
        appUrl: "http://localhost:3000",
        appMode: "admin",
      }),
      "http://localhost:3000"
    );
  });
});
