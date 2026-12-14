import { handler, json } from "@/lib/server/http";
import { env } from "@/lib/server/env";
import { getCurrentUser } from "@/lib/server/user-auth";
import { toPublicUser } from "@/lib/server/account";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/auth/me", async () => {
  const googleConfigured = env.isGoogleConfigured();
  const current = await getCurrentUser().catch(() => null);
  if (!current) {
    return json({ user: null, csrfToken: null, googleConfigured });
  }
  return json({
    user: toPublicUser(current.user),
    csrfToken: current.session.csrfToken,
    googleConfigured,
  });
});
