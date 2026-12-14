// Pricing rules shared by the server (authoritative) and the cart UI (display only).
// All amounts are in paise.

export const CURRENCY = "INR";
export const FREE_SHIPPING_THRESHOLD = 59900; // ₹599
export const SHIPPING_FEE = 4900; // ₹49
export const MAX_QUANTITY_PER_ITEM = 10;
export const MAX_ITEMS_PER_ORDER = 20;

export function calculateShipping(subtotal) {
  return subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

/**
 * Calculates coupon discount in paise against the total bill (subtotal + shipping).
 * @param {number} billBeforeDiscount
 * @param {{ discountPercent?: number } | null | undefined} coupon
 */
export function calculateCouponDiscount(billBeforeDiscount, coupon) {
  const pct = Number(coupon?.discountPercent) || 0;
  if (billBeforeDiscount <= 0 || pct <= 0) return 0;
  return Math.min(billBeforeDiscount, Math.round((billBeforeDiscount * pct) / 100));
}

/**
 * Calculates order totals from server-trusted unit prices.
 * Prices on the storefront are inclusive of GST, so taxAmount is 0 and is kept for reporting.
 * @param {{ unitPrice: number, quantity: number }[]} lines
 * @param {{ discountPercent?: number } | null} [coupon]
 */
export function calculateTotals(lines, coupon = null) {
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
  const shippingAmount = calculateShipping(subtotal);
  const billBeforeDiscount = subtotal + shippingAmount;
  const discountAmount = calculateCouponDiscount(billBeforeDiscount, coupon);
  const taxAmount = 0;
  const totalAmount = billBeforeDiscount - discountAmount + taxAmount;
  return { subtotal, discountAmount, shippingAmount, taxAmount, totalAmount };
}

export function formatPaise(paise, currency = CURRENCY) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}
