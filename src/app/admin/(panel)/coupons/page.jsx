import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/server/db";
import { getAdminBase } from "@/lib/server/admin-base";
import { formatPaise } from "@/lib/pricing-rules";
import CouponActions from "@/components/admin/CouponActions";
import { AdminPageHeader, Card, StatusBadge, adminButton, dateTime } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coupons" };

export default async function AdminCouponsPage() {
  const base = await getAdminBase();
  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { orders: true } } },
  });
  const now = new Date();

  return (
    <>
      <AdminPageHeader
        title="Coupons"
        description={`${coupons.length} coupon${coupons.length === 1 ? "" : "s"}`}
        action={
          <Link href={`${base}/coupons/new`} className={adminButton.primary}>
            <Plus className="size-4" aria-hidden /> Add Coupon
          </Link>
        }
      />

      <Card className="p-0 sm:p-0">
        {coupons.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">
            No coupon codes yet. Create one like <strong>AURA10</strong> for 10% off the total bill.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Code</th>
                  <th className="px-3 py-3 font-medium">Discount</th>
                  <th className="px-3 py-3 font-medium">Min Order</th>
                  <th className="px-3 py-3 font-medium">Usage</th>
                  <th className="px-3 py-3 font-medium">Expires</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => {
                  const expired = c.expiresAt && c.expiresAt <= now;
                  const exhausted = c.maxUses !== null && c.usedCount >= c.maxUses;
                  return (
                    <tr key={c.id} className="border-t border-line first:border-0">
                      <td className="px-5 py-3">
                        <p className="font-mono font-semibold tracking-wide text-forest">{c.code}</p>
                        {c.description && <p className="text-xs text-muted">{c.description}</p>}
                      </td>
                      <td className="px-3 py-3 font-medium">{c.discountPercent}% off</td>
                      <td className="px-3 py-3 text-muted">
                        {c.minOrderAmount > 0 ? formatPaise(c.minOrderAmount) : "None"}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {c.usedCount} / {c.maxUses ?? "∞"}
                      </td>
                      <td className="px-3 py-3 text-xs text-muted">
                        {c.expiresAt ? dateTime.format(c.expiresAt) : "Never"}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          <StatusBadge status={c.isActive ? "ACTIVE" : "INACTIVE"} />
                          {expired && <StatusBadge status="FAILED" label="EXPIRED" />}
                          {exhausted && <StatusBadge status="PENDING" label="LIMIT REACHED" />}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-3">
                          <CouponActions couponId={c.id} code={c.code} isActive={c.isActive} />
                          <Link href={`${base}/coupons/${c.id}/edit`} className="text-forest hover:underline">
                            Edit
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
