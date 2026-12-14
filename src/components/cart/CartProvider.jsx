"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { calculateCouponDiscount, calculateGst, calculateShipping, MAX_QUANTITY_PER_ITEM } from "@/lib/pricing-rules";
import CartToast from "@/components/cart/CartToast";

const CartContext = createContext(null);
const STORAGE_KEY = "aurawell-cart-v2";
const COUPON_STORAGE_KEY = "aurawell-coupon-v1";

/**
 * Guest cart stored in localStorage as { productId, slug, name, price, image, count, quantity }.
 * Prices here are for display only — the server re-prices every item at checkout.
 */
export default function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [coupon, setCoupon] = useState(null);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved)) {
        setItems(saved.filter((i) => i && typeof i.productId === "string" && Number.isInteger(i.quantity) && i.quantity > 0));
      }
      const savedCoupon = JSON.parse(localStorage.getItem(COUPON_STORAGE_KEY) || "null");
      if (savedCoupon && typeof savedCoupon.code === "string" && Number.isInteger(savedCoupon.discountPercent)) {
        setCoupon({
          code: savedCoupon.code,
          discountPercent: savedCoupon.discountPercent,
          minOrderAmount: Number(savedCoupon.minOrderAmount) || 0,
        });
      }
      localStorage.removeItem("aurawell-cart"); // pre-backend cart format
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {}
  }, [items, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      if (coupon) localStorage.setItem(COUPON_STORAGE_KEY, JSON.stringify(coupon));
      else localStorage.removeItem(COUPON_STORAGE_KEY);
    } catch {}
  }, [coupon, ready]);

  const addItem = useCallback((product, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) => (i.productId === product.id ? { ...i, quantity: Math.min(i.quantity + quantity, MAX_QUANTITY_PER_ITEM) } : i));
      }
      const { id, slug, name, price, image, count } = product;
      return [...prev, { productId: id, slug, name, price, image, count, quantity: Math.min(quantity, MAX_QUANTITY_PER_ITEM) }];
    });
    setToast({ product, quantity, key: Date.now() });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const updateQuantity = useCallback((productId, quantity) => {
    setItems((prev) =>
      quantity < 1
        ? prev.filter((i) => i.productId !== productId)
        : prev.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(quantity, MAX_QUANTITY_PER_ITEM) } : i))
    );
  }, []);

  const removeItem = useCallback((productId) => setItems((prev) => prev.filter((i) => i.productId !== productId)), []);
  const clearCart = useCallback(() => {
    setItems([]);
    setCoupon(null);
  }, []);

  const applyCoupon = useCallback((nextCoupon) => {
    if (!nextCoupon) {
      setCoupon(null);
      return;
    }
    setCoupon({
      code: nextCoupon.code,
      discountPercent: nextCoupon.discountPercent,
      minOrderAmount: Number(nextCoupon.minOrderAmount) || 0,
    });
  }, []);

  const removeCoupon = useCallback(() => setCoupon(null), []);

  /** Replaces display data with server-confirmed prices/names after a checkout quote. */
  const syncWithServer = useCallback((lines) => {
    const byId = new Map(lines.map((l) => [l.productId, l]));
    setItems((prev) =>
      prev.map((i) => {
        const line = byId.get(i.productId);
        return line ? { ...i, name: line.productName, price: line.unitPrice / 100, image: line.productImage } : i;
      })
    );
  }, []);

  const value = useMemo(() => {
    const count = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = items.reduce((sum, i) => sum + i.quantity * i.price, 0);
    const subtotalPaise = Math.round(subtotal * 100);
    const shippingPaise = calculateShipping(subtotalPaise);
    const meetsMinOrder = coupon && subtotalPaise >= (coupon.minOrderAmount || 0);
    const discountPaise = meetsMinOrder ? calculateCouponDiscount(subtotalPaise + shippingPaise, coupon) : 0;
    const productDiscountPaise = Math.min(discountPaise, subtotalPaise);
    const taxablePaise = Math.max(0, subtotalPaise - productDiscountPaise);
    const taxPaise = calculateGst(taxablePaise);
    const totalPaise = subtotalPaise + shippingPaise - discountPaise + taxPaise;
    return {
      items,
      ready,
      count,
      subtotal,
      shipping: shippingPaise / 100,
      discount: discountPaise / 100,
      tax: taxPaise / 100,
      total: totalPaise / 100,
      coupon,
      couponMinNotMet: Boolean(coupon && !meetsMinOrder && subtotalPaise > 0),
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      applyCoupon,
      removeCoupon,
      syncWithServer,
    };
  }, [items, coupon, ready, addItem, updateQuantity, removeItem, clearCart, applyCoupon, removeCoupon, syncWithServer]);

  return (
    <CartContext.Provider value={value}>
      {children}
      <CartToast toast={toast} onDismiss={dismissToast} />
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
