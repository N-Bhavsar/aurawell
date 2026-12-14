import AffiliateForm from "@/components/admin/AffiliateForm";
import { AdminPageHeader } from "@/components/admin/ui";
import { getStoreUrl } from "@/lib/server/admin-base";
import { prisma } from "@/lib/server/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create Affiliate Link" };

export default async function NewAffiliatePage() {
  const [storeUrl, products] = await Promise.all([
    getStoreUrl(),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: { name: true, slug: true },
    }),
  ]);

  return (
    <>
      <AdminPageHeader
        title="Create Affiliate Link"
        description="Generate a trackable URL and monitor every order it brings in."
      />
      <AffiliateForm storeUrl={storeUrl} products={products} />
    </>
  );
}
