import { notFound } from "next/navigation";
import CouponForm from "@/components/admin/CouponForm";
import { AdminPageHeader } from "@/components/admin/ui";
import { prisma } from "@/lib/server/db";
import { toAdminCoupon } from "@/lib/server/admin-coupons";
import { idSchema } from "@/lib/server/validation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit Coupon" };

export default async function EditCouponPage({ params }) {
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) notFound();
  const coupon = await prisma.coupon.findUnique({ where: { id: parsed.data } });
  if (!coupon) notFound();

  return (
    <>
      <AdminPageHeader title="Edit Coupon" description={coupon.code} />
      <CouponForm coupon={toAdminCoupon(coupon)} />
    </>
  );
}
