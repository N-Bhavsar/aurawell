import AffiliateForm from "@/components/admin/AffiliateForm";
import { AdminPageHeader } from "@/components/admin/ui";
import { prisma } from "@/lib/server/db";
import { env } from "@/lib/server/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create Affiliate Link" };

export default async function NewAffiliatePage() {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { name: true, slug: true },
  });

  return (
    <>
      <AdminPageHeader
        title="Create Affiliate Link"
        description="Generate a trackable URL and monitor every order it brings in."
      />
      <AffiliateForm storeUrl={env.appUrl} products={products} />
    </>
  );
}
