"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Link2, Trash2 } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminProvider";
import CopyAffiliateButton from "@/components/admin/CopyAffiliateButton";
import { Card, adminButton } from "@/components/admin/ui";
import FormField, { inputClass } from "@/components/ui/FormField";
import {
  buildAffiliateDirectUrl,
  buildAffiliateShortUrl,
  slugifyAffiliateCode,
} from "@/lib/affiliates";

export default function AffiliateForm({ affiliate, storeUrl, products = [] }) {
  const router = useRouter();
  const { adminFetch, adminUrl } = useAdmin();
  const isNew = !affiliate;

  const [form, setForm] = useState(() =>
    affiliate
      ? {
          name: affiliate.name ?? "",
          code: affiliate.code ?? "",
          destinationPath: affiliate.destinationPath ?? "/",
          notes: affiliate.notes ?? "",
          isActive: Boolean(affiliate.isActive),
        }
      : {
          name: "",
          code: "",
          destinationPath: "/",
          notes: "",
          isActive: true,
        }
  );
  const [codeTouched, setCodeTouched] = useState(!isNew);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const handleNameChange = (e) => {
    const nextName = e.target.value;
    setForm((f) => ({
      ...f,
      name: nextName,
      ...(!codeTouched ? { code: slugifyAffiliateCode(nextName) } : {}),
    }));
  };

  const handleCodeChange = (e) => {
    setCodeTouched(true);
    set("code", e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setMessage(null);

    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toLowerCase(),
      destinationPath: form.destinationPath.trim() || "/",
      notes: form.notes.trim() || null,
      isActive: form.isActive,
    };

    try {
      const res = await adminFetch(
        isNew ? "/api/admin/affiliates" : `/api/admin/affiliates/${affiliate.id}`,
        {
          method: isNew ? "POST" : "PATCH",
          body: payload,
        }
      );
      const targetId = res?.affiliate?.id ?? affiliate?.id;
      router.push(adminUrl(targetId ? `/affiliates/${targetId}` : "/affiliates"));
      router.refresh();
    } catch (err) {
      setErrors(err.fields || {});
      setMessage({ tone: "error", text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete affiliate link "${affiliate.name}"? Existing orders will keep their attribution code.`)) return;
    setSaving(true);
    setMessage(null);
    try {
      await adminFetch(`/api/admin/affiliates/${affiliate.id}`, { method: "DELETE" });
      router.push(adminUrl("/affiliates"));
      router.refresh();
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
      setSaving(false);
    }
  };

  const presetPaths = [
    { label: "Home page (/)", path: "/" },
    { label: "Shop catalog (/shop)", path: "/shop" },
    ...products.map((p) => ({ label: `Product: ${p.name}`, path: `/shop/${p.slug}` })),
  ];
  const isPreset = presetPaths.some((p) => p.path === form.destinationPath);
  const previewShortUrl = form.code ? buildAffiliateShortUrl(storeUrl, form.code) : "";
  const previewDirectUrl = form.code ? buildAffiliateDirectUrl(storeUrl, form.code, form.destinationPath) : "";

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
        <h2 className="text-xl">Affiliate Link Details</h2>
        <p className="mt-1 text-xs text-muted">
          Create a unique tracking link for a creator, campaign, or channel. Every order placed by visitors arriving through this link is tracked automatically for 30 days.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <FormField
              label="Affiliate / Campaign Name"
              name="name"
              required
              maxLength={80}
              placeholder="Priya Instagram"
              value={form.name}
              onChange={handleNameChange}
              error={errors.name}
            />
            <p className="mt-1 text-xs text-muted">Display name shown in the admin panel.</p>
          </div>

          <div>
            <FormField
              label="Affiliate Code"
              name="code"
              required
              maxLength={40}
              placeholder="priya-ig"
              value={form.code}
              onChange={handleCodeChange}
              error={errors.code}
            />
            <p className="mt-1 text-xs text-muted">Lowercase letters, numbers, hyphens or underscores.</p>
          </div>

          <div className="sm:col-span-2">
            <label className="block">
              <span className="mb-1.5 block text-xs sm:text-sm font-medium text-ink">Landing Page Preset</span>
              <select
                value={isPreset ? form.destinationPath : "__custom__"}
                onChange={(e) => {
                  if (e.target.value !== "__custom__") set("destinationPath", e.target.value);
                }}
                className={inputClass}
              >
                {presetPaths.map((p) => (
                  <option key={p.path} value={p.path}>
                    {p.label}
                  </option>
                ))}
                <option value="__custom__">Custom store path…</option>
              </select>
            </label>
          </div>

          <div className="sm:col-span-2">
            <FormField
              label="Destination Path"
              name="destinationPath"
              maxLength={200}
              placeholder="/"
              value={form.destinationPath}
              onChange={(e) => set("destinationPath", e.target.value)}
              error={errors.destinationPath}
            />
            <p className="mt-1 text-xs text-muted">Where visitors land on your store when they click the short link (e.g. <code>/</code> or <code>/shop</code>).</p>
          </div>

          <FormField
            label="Notes (optional)"
            name="notes"
            maxLength={300}
            placeholder="Partner handle, email, or campaign details"
            className="sm:col-span-2"
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            error={errors.notes}
          />

          <label className="flex items-center gap-2.5 text-sm font-medium text-ink sm:col-span-2 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => set("isActive", e.target.checked)}
              className="size-4 rounded border-line accent-forest"
            />
            Active (track clicks and attribute orders from this link)
          </label>
        </div>

        {previewShortUrl && (
          <div className="mt-6 rounded-2xl border border-line bg-cream/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest">
                <Link2 className="size-3.5" aria-hidden /> Shareable Link Preview
              </span>
              <CopyAffiliateButton url={previewShortUrl} label="Copy Short Link" />
            </div>
            <p className="break-all font-mono text-xs text-ink">{previewShortUrl}</p>
            <p className="break-all text-xs text-muted">
              Direct URL: <span className="font-mono">{previewDirectUrl}</span>
            </p>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className={adminButton.primary}>
            <Check className="size-4" aria-hidden /> {saving ? "Saving…" : isNew ? "Create Affiliate Link" : "Save Changes"}
          </button>
          <Link href={adminUrl(isNew ? "/affiliates" : `/affiliates/${affiliate.id}`)} className={adminButton.outline}>
            Cancel
          </Link>
        </div>

        {!isNew && (
          <button type="button" onClick={handleDelete} disabled={saving} className={adminButton.danger}>
            <Trash2 className="size-4" aria-hidden /> Delete Link
          </button>
        )}
      </div>
    </form>
  );
}
