import { handler, json, assertSameOrigin, readJson } from "@/lib/server/http";
import { requireAdminApi } from "@/lib/server/auth";
import { couponSchema } from "@/lib/server/validation";
import { prisma } from "@/lib/server/db";
import { createCoupon, toAdminCoupon } from "@/lib/server/admin-coupons";

export const dynamic = "force-dynamic";

export const GET = handler("GET /api/admin/coupons", async (request) => {
  await requireAdminApi(request);
  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { orders: true } } },
  });
  return json({ coupons: coupons.map(toAdminCoupon) });
});

export const POST = handler("POST /api/admin/coupons", async (request) => {
  assertSameOrigin(request);
  await requireAdminApi(request);
  const data = await readJson(request, couponSchema);
  const coupon = await createCoupon(data);
  return json({ coupon: toAdminCoupon(coupon) }, { status: 201 });
});
