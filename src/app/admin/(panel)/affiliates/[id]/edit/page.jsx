import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import AffiliateForm from "@/components/admin/AffiliateForm";
import { AdminPageHeader } from "@/components/admin/ui";
import { getAdminBase, getStoreUrl } from "@/lib/server/admin-base";
import { prisma } from "@/lib/server/db";
import { idSchema } from "@/lib/server/validation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Edit Affiliate Link" };

export default async function EditAffiliatePage({ params }) {
  const [base, storeUrl] = await Promise.all([getAdminBase(), getStoreUrl()]);
  const parsed = idSchema.safeParse((await params).id);
  if (!parsed.success) notFound();

  const [affiliate, products] = await Promise.all([
    prisma.affiliateLink.findUnique({ where: { id: parsed.data } }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { name: true, slug: true },
    }),
  ]);
  if (!affiliate) notFound();

  return (
    <>
      <Link href={`${base}/affiliates/${affiliate.id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-forest hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Back to {affiliate.name}
      </Link>
      <AdminPageHeader title="Edit Affiliate Link" description={affiliate.code} />
      <AffiliateForm affiliate={affiliate} storeUrl={storeUrl} products={products} />
    </>
  );
}
