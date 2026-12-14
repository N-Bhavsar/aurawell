import { NextResponse } from "next/server";
import { enforceRateLimit, getClientIp } from "@/lib/server/http";
import { env } from "@/lib/server/env";
import { LIMITS } from "@/lib/server/rate-limit";
import { completeGoogleOAuth, getGoogleCallbackUri } from "@/lib/server/user-auth";
import { logger } from "@/lib/server/logger";

export const dynamic = "force-dynamic";

function redirectWithOrigin(request, path) {
  const origin = new URL(getGoogleCallbackUri(request)).origin;
  return NextResponse.redirect(new URL(path, origin));
}

export async function GET(request) {
  try {
    enforceRateLimit(`user-auth:${getClientIp(request)}`, LIMITS.userAuthPerIp);
    if (!env.isGoogleConfigured()) {
      return redirectWithOrigin(request, "/login?error=not_configured");
    }

    const result = await completeGoogleOAuth(request);
    if (!result.ok) {
      const next = result.next ? `&next=${encodeURIComponent(result.next)}` : "";
      return redirectWithOrigin(request, `/login?error=${encodeURIComponent(result.reason)}${next}`);
    }

    return redirectWithOrigin(request, result.next || "/account");
  } catch (err) {
    logger.warn("Google OAuth callback failed", { message: err?.message });
    return redirectWithOrigin(request, "/login?error=oauth_failed");
  }
}
