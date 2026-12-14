import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, IndianRupee, MousePointerClick, Pencil, Percent, ShoppingBag } from "lucide-react";
import { getAdminAffiliate } from "@/lib/server/admin-affiliates";
import { getAdminBase } from "@/lib/server/admin-base";
import { env } from "@/lib/server/env";
import { idSchema } from "@/lib/server/validation";
import { buildAffiliateDirectUrl, buildAffiliateShortUrl, formatConversionRate } from "@/lib/affiliates";
import { formatPaise } from "@/lib/pricing-rules";
import CopyAffiliateButton from "@/components/admin/CopyAffiliateButton";
import { AdminPageHeader, Card, StatusBadge, adminButton, dateTime } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Affiliate Link Details" };

export default async function AdminAffiliateDetailPage({ params }) {
  const base = await getAdminBase();
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) notFound();

  const affiliate = await getAdminAffiliate(parsed.data);
  if (!affiliate) notFound();

  const storeUrl = env.appUrl;
  const shortUrl = buildAffiliateShortUrl(storeUrl, affiliate.code);
  const directUrl = buildAffiliateDirectUrl(storeUrl, affiliate.code, affiliate.destinationPath);

  const stats = [
    { label: "Paid orders", value: affiliate.paidOrders, note: `${affiliate.totalOrders} total (${affiliate.pendingOrders} pending, ${affiliate.failedOrders} failed)`, icon: ShoppingBag },
    { label: "Paid revenue", value: formatPaise(affiliate.revenue), note: affiliate.refundedOrders ? `${affiliate.refundedOrders} refunded` : "Confirmed sales", icon: IndianRupee },
    { label: "Total clicks", value: affiliate.clicks, note: `Lands on ${affiliate.destinationPath}`, icon: MousePointerClick },
    { label: "Conversion rate", value: formatConversionRate(affiliate.paidOrders, affiliate.clicks), note: "Paid orders / clicks", icon: Percent },
  ];

  return (
    <>
      <Link href={`${base}/affiliates`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-forest hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> All affiliate links
      </Link>

      <AdminPageHeader
        title={affiliate.name}
        description={`Code: ${affiliate.code} · Created ${dateTime.format(affiliate.createdAt)}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={affiliate.isActive ? "ACTIVE" : "INACTIVE"} />
            <Link href={`${base}/orders?affiliate=${encodeURIComponent(affiliate.code)}`} className={adminButton.outline}>
              Filter in Orders
            </Link>
            <Link href={`${base}/affiliates/${affiliate.id}/edit`} className={adminButton.primary}>
              <Pencil className="size-4" aria-hidden /> Edit Link
            </Link>
          </div>
        }
      />

      <Card className="mb-6 space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-cream/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Short Tracking Link (Recommended)</p>
              <CopyAffiliateButton url={shortUrl} label="Copy" />
            </div>
            <p className="mt-2 break-all font-mono text-sm text-forest">{shortUrl}</p>
            <p className="mt-1 text-xs text-muted">Tracks click, saves attribution cookie for 30 days, and redirects to {affiliate.destinationPath}.</p>
          </div>

          <div className="rounded-2xl border border-line bg-cream/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Direct Query Link</p>
              <CopyAffiliateButton url={directUrl} label="Copy" />
            </div>
            <p className="mt-2 break-all font-mono text-sm text-ink">{directUrl}</p>
            <p className="mt-1 text-xs text-muted">Works on any page of the store with <code>?ref={affiliate.code}</code>.</p>
          </div>
        </div>
        {affiliate.notes && (
          <p className="text-sm text-muted">
            <span className="font-medium text-ink">Notes:</span> {affiliate.notes}
          </p>
        )}
      </Card>

      <ul className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, note, icon: Icon }) => (
          <li key={label}>
            <Card className="h-full">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted">{label}</p>
                <span className="flex size-9 items-center justify-center rounded-full bg-sage text-forest">
                  <Icon className="size-4" aria-hidden />
                </span>
              </div>
              <p className="mt-3 font-serif text-3xl font-semibold text-forest">{value}</p>
              <p className="mt-1 text-xs text-muted">{note}</p>
            </Card>
          </li>
        ))}
      </ul>

      <Card className="p-0 sm:p-0">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="text-xl">Orders from this link</h2>
            <p className="text-xs text-muted">Showing latest {affiliate.orders.length} order{affiliate.orders.length === 1 ? "" : "s"}</p>
          </div>
          <a href={shortUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-xs font-medium text-forest hover:underline">
            Test link <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>

        {affiliate.orders.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">
            No orders have come from this link yet. Share the link above to start tracking orders.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Order</th>
                  <th className="px-3 py-3 font-medium">Customer</th>
                  <th className="px-3 py-3 font-medium">Date</th>
                  <th className="px-3 py-3 font-medium">Payment</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody>
                {affiliate.orders.map((o) => (
                  <tr key={o.id} className="border-t border-line first:border-0 hover:bg-ivory">
                    <td className="px-5 py-3">
                      <Link href={`${base}/orders/${o.id}`} className="font-medium text-forest hover:underline">
                        {o.orderNumber}
                      </Link>
                      <p className="text-xs text-muted">{o._count.items} item{o._count.items === 1 ? "" : "s"}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p>{o.customerName}</p>
                      <p className="text-xs text-muted">{o.customerEmail}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-muted">{dateTime.format(o.createdAt)}</td>
                    <td className="px-3 py-3"><StatusBadge status={o.paymentStatus} /></td>
                    <td className="px-3 py-3"><StatusBadge status={o.orderStatus} /></td>
                    <td className="px-5 py-3 text-right font-medium">{formatPaise(o.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
