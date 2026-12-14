import PageHeader from "@/components/ui/PageHeader";
import AccountShell from "@/components/account/AccountShell";
import AccountOrders from "@/components/account/AccountOrders";
import { requireUserPage } from "@/lib/server/user-auth";
import { listUserOrders, toPublicUser } from "@/lib/server/account";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Orders",
  robots: { index: false, follow: false },
};

export default async function AccountOrdersPage() {
  const { user } = await requireUserPage("/account/orders");
  const orders = await listUserOrders(user);

  return (
    <>
      <PageHeader
        eyebrow="Customer Account"
        title="My Orders"
        subtitle="Track order status, download GST tax invoices, and reorder anytime."
        breadcrumbs={[{ label: "My Account", href: "/account" }, { label: "My Orders" }]}
      />
      <section className="bg-ivory py-10 sm:py-14">
        <div className="container-page">
          <AccountShell user={toPublicUser(user)}>
            <AccountOrders initialOrders={orders} />
          </AccountShell>
        </div>
      </section>
    </>
  );
}
