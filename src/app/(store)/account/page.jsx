import PageHeader from "@/components/ui/PageHeader";
import AccountShell from "@/components/account/AccountShell";
import AccountOverview from "@/components/account/AccountOverview";
import { requireUserPage } from "@/lib/server/user-auth";
import { getAccountSummary } from "@/lib/server/account";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My Account",
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const { user } = await requireUserPage("/account");
  const summary = await getAccountSummary(user);

  return (
    <>
      <PageHeader
        eyebrow="Customer Account"
        title={`Hello, ${user.name.split(" ")[0]}`}
        subtitle="Manage your profile, saved delivery addresses, and wellness orders."
        breadcrumbs={[{ label: "My Account" }]}
      />
      <section className="bg-ivory py-10 sm:py-14">
        <div className="container-page">
          <AccountShell user={summary.user}>
            <AccountOverview initialSummary={summary} />
          </AccountShell>
        </div>
      </section>
    </>
  );
}
