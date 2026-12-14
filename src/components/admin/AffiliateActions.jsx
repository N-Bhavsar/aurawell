"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, PowerOff, Trash2 } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminProvider";
import { cn } from "@/lib/utils";

/** Quick activate / deactivate / delete actions for an affiliate link row in the admin table. */
export default function AffiliateActions({ affiliateId, name, isActive }) {
  const router = useRouter();
  const { adminFetch } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      await adminFetch(`/api/admin/affiliates/${affiliateId}`, {
        method: "PATCH",
        body: { isActive: !isActive },
      });
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete affiliate link "${name}"? Existing orders will keep their attribution code.`)) return;
    setBusy(true);
    setError("");
    try {
      await adminFetch(`/api/admin/affiliates/${affiliateId}`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-end">
      <div className="inline-flex items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:opacity-50",
            isActive
              ? "border-line bg-white text-muted hover:border-crimson/40 hover:bg-rose hover:text-crimson"
              : "border-forest/30 bg-sage text-forest hover:bg-forest hover:text-white"
          )}
        >
          {isActive ? (
            <>
              <PowerOff className="size-3.5" aria-hidden /> {busy ? "Updating…" : "Deactivate"}
            </>
          ) : (
            <>
              <Check className="size-3.5" aria-hidden /> {busy ? "Activating…" : "Activate"}
            </>
          )}
        </button>
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          aria-label={`Delete ${name}`}
          className="inline-flex items-center justify-center rounded-full border border-line bg-white p-1.5 text-muted transition-colors hover:border-crimson/40 hover:bg-rose hover:text-crimson disabled:opacity-50"
        >
          <Trash2 className="size-3.5" aria-hidden />
        </button>
      </div>
      {error && (
        <span role="alert" className="mt-1 text-xs text-crimson">
          {error}
        </span>
      )}
    </div>
  );
}
