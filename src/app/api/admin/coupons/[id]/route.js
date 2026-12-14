import { handler, json, assertSameOrigin, readJson, HttpError } from "@/lib/server/http";
import { requireAdminApi } from "@/lib/server/auth";
import { couponSchema, couponStatusSchema, idSchema } from "@/lib/server/validation";
import { prisma } from "@/lib/server/db";
import { deleteCoupon, toAdminCoupon, updateCoupon } from "@/lib/server/admin-coupons";

export const dynamic = "force-dynamic";

const patchCouponSchema = {
  parse(body) {
    const isStatusOnly =
      body &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      Object.keys(body).length === 1 &&
      "isActive" in body;
    return isStatusOnly ? couponStatusSchema.parse(body) : couponSchema.parse(body);
  },
};

async function couponId(params) {
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) throw new HttpError(404, "Coupon not found");
  return parsed.data;
}

export const GET = handler("GET /api/admin/coupons/[id]", async (request, { params }) => {
  await requireAdminApi(request);
  const coupon = await prisma.coupon.findUnique({ where: { id: await couponId(params) } });
  if (!coupon) throw new HttpError(404, "Coupon not found");
  return json({ coupon: toAdminCoupon(coupon) });
});

export const PATCH = handler("PATCH /api/admin/coupons/[id]", async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi(request);
  const id = await couponId(params);
  const data = await readJson(request, patchCouponSchema);
  const coupon = await updateCoupon(id, data);
  return json({ coupon: toAdminCoupon(coupon) });
});

export const DELETE = handler("DELETE /api/admin/coupons/[id]", async (request, { params }) => {
  assertSameOrigin(request);
  await requireAdminApi(request);
  await deleteCoupon(await couponId(params));
  return json({ ok: true, message: "Coupon deleted." });
});
