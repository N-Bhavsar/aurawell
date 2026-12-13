"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, PowerOff } from "lucide-react";
import { useAdmin } from "@/components/admin/AdminProvider";
import { cn } from "@/lib/utils";

/** Quick activate / deactivate toggle for a product row in the admin products table. */
export default function ProductActions({ productId, name, isActive }) {
  const router = useRouter();
  const { adminFetch } = useAdmin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    if (isActive && !window.confirm(`Deactivate ${name}? It will be hidden from the store.`)) return;
    setBusy(true);
    setError("");
    try {
      await adminFetch(`/api/admin/products/${productId}`, {
        method: "PATCH",
        body: isActive ? { isActive: false, isFeatured: false } : { isActive: true },
      });
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-end">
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
      {error && (
        <span role="alert" className="mt-1 text-xs text-crimson">
          {error}
        </span>
      )}
    </div>
  );
}
