import { redirect } from "next/navigation";
import PageHeader from "@/components/ui/PageHeader";
import GoogleSignInCard from "@/components/auth/GoogleSignInCard";
import { env } from "@/lib/server/env";
import { getCurrentUser } from "@/lib/server/user-auth";
import { sanitizeNextPath } from "@/lib/server/google-oauth-helpers";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sign In",
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params?.next);
  const error = typeof params?.error === "string" ? params.error : "";

  const current = await getCurrentUser().catch(() => null);
  if (current) {
    redirect(nextPath);
  }

  return (
    <>
      <PageHeader
        eyebrow="Customer Account"
        title="Sign In to Aaurawell"
        subtitle="Access your orders, saved addresses, and GST invoices with one click."
        breadcrumbs={[{ label: "Sign In" }]}
      />
      <section className="bg-ivory py-12 sm:py-16">
        <div className="container-page">
          <GoogleSignInCard
            nextPath={nextPath}
            error={error}
            googleConfigured={env.isGoogleConfigured()}
          />
        </div>
      </section>
    </>
  );
}
