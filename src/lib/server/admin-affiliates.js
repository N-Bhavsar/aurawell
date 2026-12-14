import "server-only";
import { revalidatePath } from "next/cache";
import { prisma } from "./db.js";
import { HttpError } from "./http.js";

export function revalidateAffiliates(id) {
  revalidatePath("/admin/affiliates");
  revalidatePath("/affiliates");
  if (id) {
    revalidatePath(`/admin/affiliates/${id}`);
    revalidatePath(`/affiliates/${id}`);
  }
}

/** Lists all affiliate links with aggregated paid order counts, total order counts, and paid revenue. */
export async function listAdminAffiliates() {
  const [links, paidStats, allStats] = await Promise.all([
    prisma.affiliateLink.findMany({
      orderBy: { createdAt: "desc" },
    }),
    prisma.order.groupBy({
      by: ["affiliateLinkId"],
      where: { affiliateLinkId: { not: null }, paymentStatus: "PAID" },
      _count: { _all: true },
      _sum: { totalAmount: true },
    }),
    prisma.order.groupBy({
      by: ["affiliateLinkId"],
      where: { affiliateLinkId: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const paidByLink = new Map(paidStats.map((s) => [s.affiliateLinkId, { count: s._count._all, revenue: s._sum.totalAmount ?? 0 }]));
  const totalByLink = new Map(allStats.map((s) => [s.affiliateLinkId, s._count._all]));

  return links.map((link) => {
    const paid = paidByLink.get(link.id);
    const totalOrders = totalByLink.get(link.id) ?? 0;
    return {
      ...link,
      paidOrders: paid?.count ?? 0,
      totalOrders,
      revenue: paid?.revenue ?? 0,
    };
  });
}

/** Fetches one affiliate link with order breakdown and recent attributed orders. */
export async function getAdminAffiliate(id) {
  const [link, statusCounts, paidRevenue, orders] = await Promise.all([
    prisma.affiliateLink.findUnique({ where: { id } }),
    prisma.order.groupBy({
      by: ["paymentStatus"],
      where: { affiliateLinkId: id },
      _count: { _all: true },
    }),
    prisma.order.aggregate({
      where: { affiliateLinkId: id, paymentStatus: "PAID" },
      _sum: { totalAmount: true },
    }),
    prisma.order.findMany({
      where: { affiliateLinkId: id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        customerEmail: true,
        totalAmount: true,
        paymentStatus: true,
        orderStatus: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
  ]);

  if (!link) return null;

  const byPayment = Object.fromEntries(statusCounts.map((s) => [s.paymentStatus, s._count._all]));
  const paidOrders = byPayment.PAID ?? 0;
  const totalOrders = statusCounts.reduce((sum, s) => sum + s._count._all, 0);

  return {
    ...link,
    paidOrders,
    totalOrders,
    pendingOrders: byPayment.PENDING ?? 0,
    failedOrders: byPayment.FAILED ?? 0,
    refundedOrders: byPayment.REFUNDED ?? 0,
    revenue: paidRevenue._sum.totalAmount ?? 0,
    orders,
  };
}

export async function createAffiliateLink(data) {
  const link = await prisma.affiliateLink.create({ data });
  revalidateAffiliates(link.id);
  return link;
}

export async function updateAffiliateLink(id, data) {
  const existing = await prisma.affiliateLink.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Affiliate link not found");
  const link = await prisma.affiliateLink.update({ where: { id }, data });
  revalidateAffiliates(id);
  return link;
}

export async function deleteAffiliateLink(id) {
  const existing = await prisma.affiliateLink.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new HttpError(404, "Affiliate link not found");
  await prisma.affiliateLink.delete({ where: { id } });
  revalidateAffiliates(id);
}
