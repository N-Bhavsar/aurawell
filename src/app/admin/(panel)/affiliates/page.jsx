import Link from "next/link";
import { IndianRupee, Link2, MousePointerClick, Plus, ShoppingBag } from "lucide-react";
import { listAdminAffiliates } from "@/lib/server/admin-affiliates";
import { getAdminBase } from "@/lib/server/admin-base";
import { env } from "@/lib/server/env";
import { buildAffiliateShortUrl, formatConversionRate } from "@/lib/affiliates";
import { formatPaise } from "@/lib/pricing-rules";
import AffiliateActions from "@/components/admin/AffiliateActions";
import CopyAffiliateButton from "@/components/admin/CopyAffiliateButton";
import { AdminPageHeader, Card, StatusBadge, adminButton } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Affiliates" };

export default async function AdminAffiliatesPage() {
  const [base, affiliates] = await Promise.all([getAdminBase(), listAdminAffiliates()]);
  const storeUrl = env.appUrl;

  const totalClicks = affiliates.reduce((sum, a) => sum + a.clicks, 0);
  const totalPaidOrders = affiliates.reduce((sum, a) => sum + a.paidOrders, 0);
  const totalRevenue = affiliates.reduce((sum, a) => sum + a.revenue, 0);

  const summary = [
    { label: "Affiliate links", value: affiliates.length, note: `${affiliates.filter((a) => a.isActive).length} active`, icon: Link2 },
    { label: "Total clicks", value: totalClicks, note: "Across all links", icon: MousePointerClick },
    { label: "Orders from links", value: totalPaidOrders, note: `${formatConversionRate(totalPaidOrders, totalClicks)} conversion`, icon: ShoppingBag },
    { label: "Affiliate revenue", value: formatPaise(totalRevenue), note: "From paid orders", icon: IndianRupee },
  ];

  return (
    <>
      <AdminPageHeader
        title="Affiliate Links"
        description="Create trackable affiliate links and see how many orders come from each link."
        action={
          <Link href={`${base}/affiliates/new`} className={adminButton.primary}>
            <Plus className="size-4" aria-hidden /> Create Affiliate Link
          </Link>
        }
      />

      <ul className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.map(({ label, value, note, icon: Icon }) => (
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
        {affiliates.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-muted">
              No affiliate links yet. Create your first link to share with partners or campaigns and track incoming orders.
            </p>
            <Link href={`${base}/affiliates/new`} className={`${adminButton.primary} mt-4`}>
              <Plus className="size-4" aria-hidden /> Create Affiliate Link
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Affiliate</th>
                  <th className="px-3 py-3 font-medium">Share Link</th>
                  <th className="px-3 py-3 text-right font-medium">Clicks</th>
                  <th className="px-3 py-3 text-right font-medium">Orders</th>
                  <th className="px-3 py-3 text-right font-medium">Revenue</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {affiliates.map((a) => {
                  const shortUrl = buildAffiliateShortUrl(storeUrl, a.code);
                  const unpaidCount = Math.max(0, a.totalOrders - a.paidOrders);
                  return (
                    <tr key={a.id} className="border-t border-line first:border-0 hover:bg-ivory">
                      <td className="px-5 py-3">
                        <Link href={`${base}/affiliates/${a.id}`} className="font-semibold text-forest hover:underline">
                          {a.name}
                        </Link>
                        <p className="text-xs text-muted">
                          <span className="font-mono">{a.code}</span> · goes to <span className="font-mono">{a.destinationPath}</span>
                        </p>
                        {a.notes && <p className="mt-0.5 line-clamp-1 text-xs text-muted">{a.notes}</p>}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <code className="max-w-[200px] truncate rounded-lg bg-cream px-2 py-1 text-xs text-ink" title={shortUrl}>
                            /r/{a.code}
                          </code>
                          <CopyAffiliateButton url={shortUrl} label="Copy" />
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-medium text-ink">{a.clicks}</td>
                      <td className="px-3 py-3 text-right">
                        <Link href={`${base}/affiliates/${a.id}`} className="font-semibold text-forest hover:underline">
                          {a.paidOrders} paid
                        </Link>
                        {unpaidCount > 0 && (
                          <p className="text-xs text-muted">{a.totalOrders} total</p>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-medium">
                        {formatPaise(a.revenue)}
                        <p className="text-xs text-muted">{formatConversionRate(a.paidOrders, a.clicks)} conv.</p>
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={a.isActive ? "ACTIVE" : "INACTIVE"} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-3">
                          <AffiliateActions affiliateId={a.id} name={a.name} isActive={a.isActive} />
                          <Link href={`${base}/affiliates/${a.id}`} className="text-forest hover:underline">
                            Orders
                          </Link>
                          <Link href={`${base}/affiliates/${a.id}/edit`} className="text-forest hover:underline">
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
