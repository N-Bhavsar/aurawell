"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, MapPin, PackageCheck, ShieldCheck, Truck } from "lucide-react";

const ERROR_MESSAGES = {
  cancelled: "Google sign-in was cancelled. You can try again whenever you're ready.",
  email_unverified: "Your Google account email must be verified before signing in.",
  inactive: "This account is currently deactivated. Please contact support@aaurawell.com.",
  not_configured: "Google Sign-In is not configured yet. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your environment.",
  oauth_failed: "We couldn't complete your Google sign-in. Please try again.",
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 shrink-0" aria-hidden>
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29a11.98 11.98 0 0 0 0 10.76l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const perks = [
  { icon: PackageCheck, title: "Order History & Invoices", text: "Track every order and download GST tax invoices in one click." },
  { icon: MapPin, title: "Saved Delivery Addresses", text: "Save Home or Work addresses for faster 1-click checkout." },
  { icon: CheckCircle2, title: "Instant Reordering", text: "Restock your daily gummies in seconds without searching again." },
];

export default function GoogleSignInCard({ nextPath = "/account", error = "", googleConfigured = true }) {
  const errorText = ERROR_MESSAGES[error] || (error ? ERROR_MESSAGES.oauth_failed : "");
  const oauthHref = `/api/auth/google?next=${encodeURIComponent(nextPath)}`;

  return (
    <div className="mx-auto grid max-w-4xl gap-6 sm:gap-8 lg:grid-cols-[1.05fr_0.95fr] items-stretch">
      <div className="flex flex-col justify-between rounded-2xl sm:rounded-[2rem] border border-line bg-white p-6 sm:p-10 shadow-card">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage px-3.5 py-1 text-xs font-semibold text-forest">
            <ShieldCheck className="size-3.5" aria-hidden /> Fast & Secure Sign-In
          </span>
          <h2 className="mt-4 font-serif text-2xl sm:text-3xl font-semibold text-forest">
            Welcome to Aaurawell
          </h2>
          <p className="mt-2 text-xs sm:text-sm leading-relaxed text-muted">
            Sign in with your Google account to manage orders, download GST invoices, and speed through checkout.
          </p>

          {errorText && (
            <p role="alert" className="mt-5 flex items-start gap-2.5 rounded-2xl bg-rose px-4 py-3 text-xs sm:text-sm text-crimson">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>{errorText}</span>
            </p>
          )}

          {!googleConfigured && !errorText && (
            <p role="status" className="mt-5 flex items-start gap-2.5 rounded-2xl bg-peach/70 px-4 py-3 text-xs sm:text-sm text-ink">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-tangerine" aria-hidden />
              <span>
                Google OAuth credentials are not configured in <code className="font-mono text-xs">.env</code> yet. Add{" "}
                <code className="font-mono text-xs">GOOGLE_CLIENT_ID</code> and{" "}
                <code className="font-mono text-xs">GOOGLE_CLIENT_SECRET</code> to enable sign-in.
              </span>
            </p>
          )}

          <div className="mt-7">
            <a
              href={oauthHref}
              className="flex w-full items-center justify-center gap-3 rounded-full border border-line bg-ivory px-6 py-3.5 text-sm font-semibold text-ink shadow-card transition-all hover:border-forest/40 hover:bg-sage/40 active:scale-[0.99]"
            >
              <GoogleIcon />
              <span>Continue with Google</span>
            </a>
          </div>
        </div>

        <div className="mt-8 border-t border-line pt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-xs text-muted">
          <span>Just looking up a guest order?</span>
          <Link href="/track-order" className="inline-flex items-center gap-1.5 font-semibold text-forest hover:underline">
            <Truck className="size-3.5" aria-hidden /> Track an Order
          </Link>
        </div>
      </div>

      <div className="rounded-2xl sm:rounded-[2rem] border border-line bg-gradient-to-br from-forest to-forest-dark p-6 sm:p-10 text-white shadow-soft flex flex-col justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">Member Benefits</p>
          <h3 className="mt-2 font-serif text-2xl font-semibold text-white">Your Wellness Hub</h3>
          <ul className="mt-6 space-y-5">
            {perks.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-gold">
                  <Icon className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-white/75">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-8 border-t border-white/15 pt-4 text-[11px] text-white/70">
          By signing in, you agree to our{" "}
          <Link href="/policies/terms" className="underline hover:text-white">Terms</Link> and{" "}
          <Link href="/policies/privacy" className="underline hover:text-white">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}
