import PageHeader from "@/components/ui/PageHeader";
import AccountShell from "@/components/account/AccountShell";
import AccountAddresses from "@/components/account/AccountAddresses";
import { requireUserPage } from "@/lib/server/user-auth";
import { listUserAddresses, toPublicUser } from "@/lib/server/account";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Saved Addresses",
  robots: { index: false, follow: false },
};

export default async function AccountAddressesPage() {
  const { user } = await requireUserPage("/account/addresses");
  const addresses = await listUserAddresses(user.id);
  const publicUser = toPublicUser(user);

  return (
    <>
      <PageHeader
        eyebrow="Customer Account"
        title="Saved Addresses"
        subtitle="Manage your saved delivery addresses for faster checkout."
        breadcrumbs={[{ label: "My Account", href: "/account" }, { label: "Saved Addresses" }]}
      />
      <section className="bg-ivory py-10 sm:py-14">
        <div className="container-page">
          <AccountShell user={publicUser}>
            <AccountAddresses initialAddresses={addresses} user={publicUser} />
          </AccountShell>
        </div>
      </section>
    </>
  );
}
