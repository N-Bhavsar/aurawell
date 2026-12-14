"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin, Package, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import FormField from "@/components/ui/FormField";
import { formatPaise } from "@/lib/pricing-rules";
import { cn } from "@/lib/utils";

const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

const ORDER_BADGE = {
  PENDING: "bg-cream text-muted",
  CONFIRMED: "bg-sage text-forest",
  PROCESSING: "bg-sage text-forest",
  SHIPPED: "bg-peach text-tangerine",
  DELIVERED: "bg-leaf/15 text-leaf",
  CANCELLED: "bg-rose text-crimson",
};

export default function AccountOverview({ initialSummary }) {
  const { authFetch, setUser } = useAuth();
  const [name, setName] = useState(initialSummary.user.name || "");
  const [phone, setPhone] = useState(initialSummary.user.phone || "");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "", fields: {} });

  const latestOrder = initialSummary.orders[0] ?? null;

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatus({ type: "", text: "", fields: {} });
    try {
      const data = await authFetch("/api/account/profile", {
        method: "PATCH",
        body: { name: name.trim(), phone: phone.trim() || null },
      });
      setUser(data.user);
      setName(data.user.name);
      setPhone(data.user.phone || "");
      setStatus({ type: "success", text: "Profile details updated.", fields: {} });
    } catch (err) {
      setStatus({ type: "error", text: err.message, fields: err.fields || {} });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          href="/account/orders"
          className="rounded-2xl border border-line bg-white p-5 shadow-card transition-shadow hover:shadow-soft"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Total Orders</span>
            <Package className="size-4 text-forest" aria-hidden />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-forest">{initialSummary.stats.totalOrders}</p>
          <p className="mt-1 text-xs text-muted">{initialSummary.stats.paidOrders} paid orders</p>
        </Link>

        <Link
          href="/account/addresses"
          className="rounded-2xl border border-line bg-white p-5 shadow-card transition-shadow hover:shadow-soft"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">Saved Addresses</span>
            <MapPin className="size-4 text-forest" aria-hidden />
          </div>
          <p className="mt-2 font-serif text-3xl font-semibold text-forest">{initialSummary.stats.savedAddresses}</p>
          <p className="mt-1 text-xs text-muted">Manage delivery spots</p>
        </Link>

        <div className="rounded-2xl border border-line bg-gradient-to-br from-sage/70 to-cream p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-forest">Google Verified</span>
            <ShieldCheck className="size-4 text-leaf" aria-hidden />
          </div>
          <p className="mt-2 truncate font-serif text-lg font-semibold text-forest">Active Account</p>
          <p className="mt-1 text-xs text-muted">
            Member since {dateFormat.format(new Date(initialSummary.user.createdAt))}
          </p>
        </div>
      </div>

      <section className="rounded-2xl sm:rounded-[2rem] border border-line bg-white p-5 sm:p-8 shadow-card">
        <h2 className="font-serif text-xl sm:text-2xl font-semibold text-forest">Profile Details</h2>
        <p className="mt-1 text-xs sm:text-sm text-muted">
          Keep your name and mobile number updated for faster checkout and delivery updates.
        </p>

        <form onSubmit={saveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
          <FormField
            label="Full Name"
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={80}
            error={status.fields.name}
          />
          <FormField
            label="Mobile Number"
            name="phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit mobile number"
            maxLength={16}
            error={status.fields.phone}
          />
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs sm:text-sm font-medium text-ink">Google Email</label>
            <input
              type="email"
              value={initialSummary.user.email}
              disabled
              className="w-full rounded-xl border border-line bg-cream/70 px-4 py-3 text-sm text-muted cursor-not-allowed"
            />
          </div>

          {status.text && (
            <p
              role={status.type === "error" ? "alert" : "status"}
              className={cn(
                "sm:col-span-2 flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm",
                status.type === "error" ? "bg-rose text-crimson" : "bg-sage/60 text-forest"
              )}
            >
              {status.type === "success" && <CheckCircle2 className="size-4 shrink-0" aria-hidden />}
              {status.text}
            </p>
          )}

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-forest px-6 py-2.5 text-sm font-semibold text-white shadow-card transition-colors hover:bg-forest-dark disabled:opacity-60"
            >
              {busy ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl sm:rounded-[2rem] border border-line bg-white p-5 sm:p-8 shadow-card">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-forest">Recent Order</h2>
          <Link href="/account/orders" className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-forest hover:underline">
            View all <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>

        {latestOrder ? (
          <div className="mt-4 rounded-2xl border border-line bg-cream/35 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-forest">Order #{latestOrder.orderNumber}</p>
                <p className="text-xs text-muted">
                  Placed on {dateFormat.format(new Date(latestOrder.createdAt))} · {latestOrder.items.length} item(s)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={cn("rounded-full px-3 py-1 text-[11px] font-semibold", ORDER_BADGE[latestOrder.orderStatus] || "bg-cream text-muted")}>
                  {latestOrder.orderStatus}
                </span>
                <span className="font-serif text-base font-bold text-forest">{formatPaise(latestOrder.totalAmount)}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-line p-6 text-center">
            <p className="text-sm text-muted">You haven&apos;t placed any orders yet.</p>
            <Link href="/shop" className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2.5 text-xs font-semibold text-white hover:bg-forest-dark">
              Explore Wellness Gummies <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
