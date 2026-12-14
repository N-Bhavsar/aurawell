import { handler, json, getClientIp, enforceRateLimit, assertSameOrigin, readJson } from "@/lib/server/http";
import { LIMITS } from "@/lib/server/rate-limit";
import { checkoutSchema } from "@/lib/server/validation";
import { createCheckout } from "@/lib/server/orders";
import { getCurrentUser } from "@/lib/server/user-auth";
import { AFFILIATE_COOKIE_NAME } from "@/lib/affiliates";

export const dynamic = "force-dynamic";

// Creates a PENDING order from server-side prices and a matching Razorpay order.
export const POST = handler("POST /api/orders/create", async (request) => {
  assertSameOrigin(request);
  enforceRateLimit(`checkout:${getClientIp(request)}`, LIMITS.checkoutPerIp);
  const data = await readJson(request, checkoutSchema);
  const cookieAffiliateCode = request.cookies.get(AFFILIATE_COOKIE_NAME)?.value;
  const current = await getCurrentUser().catch(() => null);
  const payload = await createCheckout({
    ...data,
    affiliateCode: cookieAffiliateCode || data.affiliateCode,
    userId: current?.user?.id ?? null,
    saveAddress: Boolean(data.saveAddress),
  });
  return json(payload, { status: 201 });
});
