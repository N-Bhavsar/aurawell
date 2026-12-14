import { z } from "zod";
import { handler, json, getClientIp, enforceRateLimit, assertSameOrigin, readJson } from "@/lib/server/http";
import { LIMITS } from "@/lib/server/rate-limit";
import { cartLineSchema, couponCodeSchema } from "@/lib/server/validation";
import { quoteCart } from "@/lib/server/orders";
import { MAX_ITEMS_PER_ORDER } from "@/lib/pricing-rules";

export const dynamic = "force-dynamic";

const schema = z
  .object({
    code: couponCodeSchema,
    items: z.array(cartLineSchema).min(1, "Your cart is empty").max(MAX_ITEMS_PER_ORDER),
  })
  .strict();

// Validates a coupon code against the current cart and returns the server-calculated discount.
export const POST = handler("POST /api/coupons/validate", async (request) => {
  assertSameOrigin(request);
  enforceRateLimit(`coupon:${getClientIp(request)}`, LIMITS.couponValidatePerIp);
  const { code, items } = await readJson(request, schema);
  const quote = await quoteCart(items, code);
  return json({
    coupon: quote.coupon,
    subtotal: quote.subtotal,
    discountAmount: quote.discountAmount,
    shippingAmount: quote.shippingAmount,
    taxAmount: quote.taxAmount,
    totalAmount: quote.totalAmount,
  });
});
