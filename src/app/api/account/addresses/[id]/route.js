import { assertSameOrigin, enforceRateLimit, getClientIp, handler, HttpError, json, readJson } from "@/lib/server/http";
import { LIMITS } from "@/lib/server/rate-limit";
import { requireUserApi } from "@/lib/server/user-auth";
import { deleteUserAddress, updateUserAddress } from "@/lib/server/account";
import { idSchema, userAddressSchema } from "@/lib/server/validation";

export const dynamic = "force-dynamic";

export const PATCH = handler("PATCH /api/account/addresses/[id]", async (request, { params }) => {
  assertSameOrigin(request);
  enforceRateLimit(`account:${getClientIp(request)}`, LIMITS.accountWritePerIp);
  const { user } = await requireUserApi(request);
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) throw new HttpError(404, "Address not found");
  const data = await readJson(request, userAddressSchema, 8192);
  const address = await updateUserAddress(user.id, parsed.data, data);
  return json({ address });
});

export const DELETE = handler("DELETE /api/account/addresses/[id]", async (request, { params }) => {
  assertSameOrigin(request);
  enforceRateLimit(`account:${getClientIp(request)}`, LIMITS.accountWritePerIp);
  const { user } = await requireUserApi(request);
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) throw new HttpError(404, "Address not found");
  await deleteUserAddress(user.id, parsed.data);
  return json({ ok: true });
});
