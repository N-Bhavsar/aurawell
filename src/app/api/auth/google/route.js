import { NextResponse } from "next/server";
import { enforceRateLimit, getClientIp, handler } from "@/lib/server/http";
import { env } from "@/lib/server/env";
import { LIMITS } from "@/lib/server/rate-limit";
import { startGoogleOAuth } from "@/lib/server/user-auth";
import { sanitizeNextPath } from "@/lib/server/google-oauth-helpers";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/auth/google", async (request) => {
  enforceRateLimit(`user-auth:${getClientIp(request)}`, LIMITS.userAuthPerIp);
  const { searchParams } = new URL(request.url);
  const next = sanitizeNextPath(searchParams.get("next"));

  if (!env.isGoogleConfigured()) {
    const loginUrl = new URL(`/login?error=not_configured&next=${encodeURIComponent(next)}`, request.url);
    return NextResponse.redirect(loginUrl);
  }

  const googleUrl = await startGoogleOAuth(request, next);
  return NextResponse.redirect(googleUrl);
});
