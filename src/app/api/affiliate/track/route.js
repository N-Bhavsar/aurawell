import { assertSameOrigin, enforceRateLimit, getClientIp, handler, json, readJson } from "@/lib/server/http";
import { LIMITS } from "@/lib/server/rate-limit";
import { affiliateTrackSchema } from "@/lib/server/validation";
import {
  AFFILIATE_COOKIE_NAME,
  affiliateCookieOptions,
  findActiveAffiliateByCode,
  recordAffiliateClick,
} from "@/lib/server/affiliates";

export const dynamic = "force-dynamic";

export const POST = handler("POST /api/affiliate/track", async (request) => {
  assertSameOrigin(request);
  enforceRateLimit(`aff-track:${getClientIp(request)}`, LIMITS.publicApiPerIp);

  const { code } = await readJson(request, affiliateTrackSchema);
  const affiliate = await findActiveAffiliateByCode(code);
  if (!affiliate) {
    return json({ ok: false });
  }

  const existingCookie = request.cookies.get(AFFILIATE_COOKIE_NAME)?.value;
  if (existingCookie !== affiliate.code) {
    await recordAffiliateClick(affiliate.id).catch(() => {});
  }

  const response = json({ ok: true, code: affiliate.code });
  response.cookies.set(AFFILIATE_COOKIE_NAME, affiliate.code, affiliateCookieOptions());
  return response;
});
