"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Trash2 } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminProvider";
import { Card, adminButton } from "@/components/admin/ui";
import FormField from "@/components/ui/FormField";

function toLocalInput(dateValue) {
  if (!dateValue) return "";
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function CouponForm({ coupon }) {
  const router = useRouter();
  const { adminFetch, adminUrl } = useAdmin();
  const isNew = !coupon;

  const [form, setForm] = useState(() =>
    coupon
      ? {
          code: coupon.code ?? "",
          description: coupon.description ?? "",
          discountPercent: String(coupon.discountPercent ?? 10),
          minOrderAmount: coupon.minOrderAmount ? String(coupon.minOrderAmount) : "",
          maxUses: coupon.maxUses != null ? String(coupon.maxUses) : "",
          expiresAt: toLocalInput(coupon.expiresAt),
          isActive: Boolean(coupon.isActive),
        }
      : {
          code: "",
          description: "",
          discountPercent: "10",
          minOrderAmount: "",
          maxUses: "",
          expiresAt: "",
          isActive: true,
        }
  );
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setMessage(null);

    const payload = {
      code: form.code.trim().toUpperCase(),
      description: form.description.trim() || null,
      discountPercent: Number(form.discountPercent),
      minOrderAmount: form.minOrderAmount === "" ? 0 : Number(form.minOrderAmount),
      maxUses: form.maxUses === "" ? null : Number(form.maxUses),
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
      isActive: form.isActive,
    };

    try {
      await adminFetch(isNew ? "/api/admin/coupons" : `/api/admin/coupons/${coupon.id}`, {
        method: isNew ? "POST" : "PATCH",
        body: payload,
      });
      router.push(adminUrl("/coupons"));
      router.refresh();
    } catch (err) {
      setErrors(err.fields || {});
      setMessage({ tone: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete coupon ${coupon.code}? Past orders keep their discount record.`)) return;
    setSaving(true);
    setMessage(null);
    try {
      await adminFetch(`/api/admin/coupons/${coupon.id}`, { method: "DELETE" });
      router.push(adminUrl("/coupons"));
      router.refresh();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      {message && (
        <p
          role="alert"
          className={
            message.tone === "error"
              ? "rounded-2xl bg-rose px-4 py-3 text-sm text-crimson"
              : "rounded-2xl bg-sage px-4 py-3 text-sm text-forest"
          }
        >
          {message.text}
        </p>
      )}

      <Card>
        <h2 className="text-xl">Coupon Details</h2>
        <p className="mt-1 text-xs text-muted">
          Customers can enter this code in the cart or checkout to get a percentage discount off their total bill.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <FormField
              label="Coupon Code"
              name="code"
              required
              maxLength={32}
              placeholder="AURA10"
              value={form.code}
              onChange={(e) => set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
              error={errors.code}
            />
            <p className="mt-1 text-xs text-muted">Letters, numbers, hyphens or underscores (e.g. SAVE10).</p>
          </div>

          <div>
            <FormField
              label="Discount Percentage (%)"
              name="discountPercent"
              type="number"
              required
              min={1}
              max={99}
              step={1}
              value={form.discountPercent}
              onChange={(e) => set("discountPercent", e.target.value)}
              error={errors.discountPercent}
            />
            <p className="mt-1 text-xs text-muted">Applied to the total bill (1–99%).</p>
          </div>

          <FormField
            label="Description (optional)"
            name="description"
            maxLength={160}
            placeholder="10% off on your total order"
            className="sm:col-span-2"
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            error={errors.description}
          />

          <div>
            <FormField
              label="Minimum Order Subtotal (₹, optional)"
              name="minOrderAmount"
              type="number"
              min={0}
              step="0.01"
              placeholder="0 (no minimum)"
              value={form.minOrderAmount}
              onChange={(e) => set("minOrderAmount", e.target.value)}
              error={errors.minOrderAmount}
            />
          </div>

          <div>
            <FormField
              label="Max Total Uses (optional)"
              name="maxUses"
              type="number"
              min={1}
              step={1}
              placeholder="Unlimited"
              value={form.maxUses}
              onChange={(e) => set("maxUses", e.target.value)}
              error={errors.maxUses}
            />
          </div>

          <div className="sm:col-span-2">
            <FormField
              label="Expiry Date & Time (optional)"
              name="expiresAt"
              type="datetime-local"
              value={form.expiresAt}
              onChange={(e) => set("expiresAt", e.target.value)}
              error={errors.expiresAt}
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-ink sm:col-span-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => set("isActive", e.target.checked)}
              className="size-4 rounded border-line accent-forest"
            />
            Active (customers can apply this coupon)
          </label>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className={adminButton.primary}>
            <Check className="size-4" aria-hidden /> {saving ? "Saving…" : isNew ? "Create Coupon" : "Save Changes"}
          </button>
          <Link href={adminUrl("/coupons")} className={adminButton.outline}>
            Cancel
          </Link>
        </div>

        {!isNew && (
          <button type="button" onClick={handleDelete} disabled={saving} className={adminButton.danger}>
            <Trash2 className="size-4" aria-hidden /> Delete Coupon
          </button>
        )}
      </div>
    </form>
  );
}
