import { assertSameOrigin, handler, json } from "@/lib/server/http";
import { destroyUserSession, requireUserApi } from "@/lib/server/user-auth";

export const dynamic = "force-dynamic";

export const POST = handler("POST /api/auth/logout", async (request) => {
  assertSameOrigin(request);
  await requireUserApi(request);
  await destroyUserSession();
  return json({ ok: true });
});
