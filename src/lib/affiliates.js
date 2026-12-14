export const AFFILIATE_COOKIE_NAME = "aurawell_aff";
export const AFFILIATE_STORAGE_KEY = "aurawell-affiliate-v1";
export const AFFILIATE_TTL_DAYS = 30;
export const AFFILIATE_TTL_MS = AFFILIATE_TTL_DAYS * 24 * 60 * 60 * 1000;
export const AFFILIATE_TTL_SECONDS = AFFILIATE_TTL_DAYS * 24 * 60 * 60;

/** Ensures an affiliate destination path stays on this store and never opens an external redirect. */
export function sanitizeDestinationPath(path) {
  const value = String(path ?? "").trim();
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\s<>\\]/.test(value)) {
    return "/";
  }
  return value;
}

/** Converts a friendly affiliate name into a URL-safe code suggestion. */
export function slugifyAffiliateCode(name) {
  return String(name ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** Short shareable tracking URL that sets the cookie and redirects to destinationPath. */
export function buildAffiliateShortUrl(baseUrl, code) {
  const cleanBase = String(baseUrl || "").replace(/\/$/, "");
  return `${cleanBase}/r/${encodeURIComponent(code)}`;
}

/** Direct store URL with ?ref= query parameter. */
export function buildAffiliateDirectUrl(baseUrl, code, destinationPath = "/") {
  const cleanBase = String(baseUrl || "").replace(/\/$/, "");
  const path = sanitizeDestinationPath(destinationPath);
  const sep = path.includes("?") ? "&" : "?";
  return `${cleanBase}${path}${sep}ref=${encodeURIComponent(code)}`;
}

/** Computes paid conversion rate percentage as a formatted string (e.g. "12.5%"). */
export function formatConversionRate(paidOrders, clicks) {
  if (!clicks || clicks <= 0 || !paidOrders || paidOrders <= 0) return "0%";
  const pct = (paidOrders / clicks) * 100;
  return `${pct >= 10 ? pct.toFixed(1) : pct.toFixed(2).replace(/\.00$/, "")}%`;
}
