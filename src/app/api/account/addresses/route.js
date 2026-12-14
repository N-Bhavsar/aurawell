import { assertSameOrigin, enforceRateLimit, getClientIp, handler, json, readJson } from "@/lib/server/http";
import { LIMITS } from "@/lib/server/rate-limit";
import { requireUserApi } from "@/lib/server/user-auth";
import { createUserAddress, listUserAddresses } from "@/lib/server/account";
import { userAddressSchema } from "@/lib/server/validation";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/account/addresses", async (request) => {
  const { user } = await requireUserApi(request);
  const addresses = await listUserAddresses(user.id);
  return json({ addresses });
});

export const POST = handler("POST /api/account/addresses", async (request) => {
  assertSameOrigin(request);
  enforceRateLimit(`account:${getClientIp(request)}`, LIMITS.accountWritePerIp);
  const { user } = await requireUserApi(request);
  const data = await readJson(request, userAddressSchema, 8192);
  const address = await createUserAddress(user.id, data);
  return json({ address }, { status: 201 });
});
