import "server-only";
import { prisma } from "./db.js";
import { HttpError } from "./http.js";
import { formatPaise } from "../pricing-rules.js";

/**
 * Validates a coupon code against active status, expiry, usage limits, and minimum subtotal.
 * Throws a 400 HttpError with a clear message if the coupon cannot be applied.
 */
export async function validateCouponForSubtotal(code, subtotal) {
  const normalized = String(code ?? "").trim().toUpperCase();
  if (!normalized) return null;

  const coupon = await prisma.coupon.findUnique({ where: { code: normalized } });
  if (!coupon) throw new HttpError(400, "Invalid coupon code.");
  if (!coupon.isActive) throw new HttpError(400, "This coupon code is no longer active.");
  if (coupon.expiresAt && coupon.expiresAt <= new Date()) {
    throw new HttpError(400, "This coupon code has expired.");
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    throw new HttpError(400, "This coupon code has reached its usage limit.");
  }
  if (subtotal < coupon.minOrderAmount) {
    throw new HttpError(400, `Minimum order of ${formatPaise(coupon.minOrderAmount)} required for this coupon.`);
  }
  return coupon;
}
