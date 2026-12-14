import { NextResponse } from "next/server";
import { enforceRateLimit, getClientIp } from "@/lib/server/http";
import { LIMITS } from "@/lib/server/rate-limit";
import {
  AFFILIATE_COOKIE_NAME,
  affiliateCookieOptions,
  findActiveAffiliateByCode,
  recordAffiliateClick,
} from "@/lib/server/affiliates";
import { sanitizeDestinationPath } from "@/lib/affiliates";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  try {
    enforceRateLimit(`aff-link:${getClientIp(request)}`, LIMITS.publicApiPerIp);
  } catch {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const { code } = await params;
  const affiliate = await findActiveAffiliateByCode(code);

  if (!affiliate) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  await recordAffiliateClick(affiliate.id).catch(() => {});

  const destination = sanitizeDestinationPath(affiliate.destinationPath);
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.cookies.set(AFFILIATE_COOKIE_NAME, affiliate.code, affiliateCookieOptions());
  return response;
}
