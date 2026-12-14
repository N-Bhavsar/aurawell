import { assertSameOrigin, enforceRateLimit, getClientIp, handler, json, readJson } from "@/lib/server/http";
import { LIMITS } from "@/lib/server/rate-limit";
import { requireUserApi } from "@/lib/server/user-auth";
import { toPublicUser, updateUserProfile } from "@/lib/server/account";
import { userProfileSchema } from "@/lib/server/validation";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/account/profile", async (request) => {
  const { user } = await requireUserApi(request);
  return json({ user: toPublicUser(user) });
});

export const PATCH = handler("PATCH /api/account/profile", async (request) => {
  assertSameOrigin(request);
  enforceRateLimit(`account:${getClientIp(request)}`, LIMITS.accountWritePerIp);
  const { user } = await requireUserApi(request);
  const data = await readJson(request, userProfileSchema, 4096);
  const updated = await updateUserProfile(user.id, data);
  return json({ user: updated });
});
