"use client";

import { useState } from "react";
import { Tag, X } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { apiFetch } from "@/lib/api-client";
import { formatPaise } from "@/lib/pricing-rules";

/**
 * Coupon input & applied-badge widget.
 * If `onApply` / `onRemove` are passed (e.g. during Checkout Review), those drive server re-quoting;
 * otherwise it validates via `/api/coupons/validate` and stores the coupon in `CartProvider`.
 */
export default function CouponBox({ appliedCoupon, onApply, onRemove, disabled = false }) {
  const { items, coupon: cartCoupon, couponMinNotMet, applyCoupon, removeCoupon } = useCart();
  const activeCoupon = appliedCoupon !== undefined ? appliedCoupon : cartCoupon;
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleApply = async (e) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setError("Enter a coupon code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (onApply) {
        await onApply(cleaned);
      } else {
        const res = await apiFetch("/api/coupons/validate", {
          method: "POST",
          body: {
            code: cleaned,
            items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          },
        });
        applyCoupon(res.coupon);
      }
      setCode("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    setError("");
    try {
      if (onRemove) await onRemove();
      else removeCoupon();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 sm:mt-5 border-t border-line pt-4">
      {activeCoupon ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-leaf/30 bg-sage/60 px-3.5 py-2.5 text-xs sm:text-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Tag className="size-4 shrink-0 text-leaf" aria-hidden />
              <span className="truncate font-semibold text-forest">
                {activeCoupon.code}
                <span className="ml-1.5 font-normal text-ink">({activeCoupon.discountPercent}% off)</span>
              </span>
            </div>
            <button
              type="button"
              onClick={handleRemove}
              disabled={busy || disabled}
              aria-label={`Remove coupon ${activeCoupon.code}`}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-muted transition hover:bg-white hover:text-crimson disabled:opacity-50"
            >
              <X className="size-3.5" aria-hidden /> Remove
            </button>
          </div>
          {appliedCoupon === undefined && couponMinNotMet && activeCoupon.minOrderAmount > 0 && (
            <p className="text-xs text-tangerine">
              Add items to reach {formatPaise(activeCoupon.minOrderAmount)} subtotal to apply {activeCoupon.code}.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleApply} className="space-y-1.5">
          <label htmlFor="coupon-code-input" className="block text-xs font-medium text-muted">
            Have a coupon code?
          </label>
          <div className="flex gap-2">
            <input
              id="coupon-code-input"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (error) setError("");
              }}
              placeholder="Enter code (e.g. AURA10)"
              maxLength={32}
              disabled={busy || disabled}
              className="min-w-0 flex-1 rounded-xl border border-line bg-ivory px-3.5 py-2.5 text-xs sm:text-sm uppercase placeholder:normal-case text-ink placeholder:text-muted/70 focus:border-forest focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || disabled}
              className="shrink-0 rounded-xl border border-forest bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-forest transition hover:bg-forest hover:text-white disabled:opacity-50"
            >
              {busy ? "Checking…" : "Apply"}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-crimson">
          {error}
        </p>
      )}
    </div>
  );
}
