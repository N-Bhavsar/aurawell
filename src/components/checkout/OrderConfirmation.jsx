"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import Button from "@/components/ui/Button";
import { formatPaise } from "@/lib/pricing-rules";

export default function OrderConfirmation() {
  const { user } = useAuth();
  const orderNumber = useSearchParams().get("order");
  const [order, setOrder] = useState(null);

  // The verified order returned by /api/payment/verify is kept only for this browser tab.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("aurawell-last-order") || "null");
      if (saved?.orderNumber === orderNumber) setOrder(saved);
    } catch {}
  }, [orderNumber]);

  return (
    <div className="mx-auto max-w-lg rounded-2xl sm:rounded-[2rem] border border-line bg-white p-5 sm:p-12 text-center shadow-soft">
      <span className="mx-auto flex size-16 sm:size-20 items-center justify-center rounded-full bg-leaf text-white shadow-card">
        <Check className="size-8 sm:size-10" strokeWidth={2.5} aria-hidden />
      </span>
      <h1 className="mt-4 sm:mt-6 text-2xl sm:text-4xl font-semibold text-forest">Order Confirmed!</h1>
      <p className="mt-2 text-xs sm:text-sm text-muted">Thank you for choosing Aaurawell Nutra. Your payment was successful.</p>

      {orderNumber && /^AW[0-9A-Z]{6,20}$/.test(orderNumber) && (
        <p className="mt-4 sm:mt-6 inline-block rounded-full bg-sage px-4 py-1.5 sm:px-5 sm:py-2 text-xs sm:text-sm font-semibold text-forest">Order ID: #{orderNumber}</p>
      )}

      {order && (
        <div className="mt-5 sm:mt-6 rounded-2xl border border-line p-3.5 sm:p-4 text-left">
          <ul className="space-y-3">
            {order.items.map((item) => (
              <li key={item.name} className="flex items-center gap-3 text-xs sm:text-sm">
                <span className="relative size-11 sm:size-12 shrink-0 overflow-hidden rounded-xl bg-cream border border-line/60">
                  <Image src={item.image} alt="" fill sizes="48px" className="object-contain p-1" />
                </span>
                <span className="flex-1 font-medium">
                  {item.name} <span className="text-muted font-normal">× {item.quantity}</span>
                </span>
                <span className="font-semibold">{formatPaise(item.totalPrice)}</span>
              </li>
            ))}
          </ul>
          {(order.discountAmount > 0 || order.shippingAmount > 0 || order.taxAmount > 0) && (
            <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-xs sm:text-sm">
              <p className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span>{formatPaise(order.subtotal)}</span>
              </p>
              <p className="flex justify-between text-muted">
                <span>Shipping</span>
                <span>{order.shippingAmount > 0 ? formatPaise(order.shippingAmount) : "Free"}</span>
              </p>
              {order.discountAmount > 0 && (
                <p className="flex justify-between font-medium text-leaf">
                  <span>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</span>
                  <span>−{formatPaise(order.discountAmount)}</span>
                </p>
              )}
              {order.taxAmount > 0 && (
                <p className="flex justify-between text-muted">
                  <span>GST (5%)</span>
                  <span>{formatPaise(order.taxAmount)}</span>
                </p>
              )}
            </div>
          )}
          <p className="mt-3.5 sm:mt-4 flex justify-between border-t border-line pt-3 text-xs sm:text-sm font-semibold">
            <span>Total paid</span>
            <span className="font-serif text-base sm:text-lg text-forest">{formatPaise(order.totalAmount)}</span>
          </p>
        </div>
      )}

      <p className="mt-4 sm:mt-6 text-xs sm:text-sm leading-relaxed text-muted">
        A confirmation email is on its way. We&apos;ll keep you updated as your order is packed and shipped.
      </p>

      <div className="mt-6 sm:mt-8 flex flex-col gap-2.5 sm:gap-3">
        {user ? (
          <Button href="/account/orders" className="w-full py-3.5 text-sm font-semibold">
            View in My Orders <ArrowRight className="size-4" aria-hidden />
          </Button>
        ) : (
          <Button href="/track-order" className="w-full py-3.5 text-sm font-semibold">
            Track My Order <ArrowRight className="size-4" aria-hidden />
          </Button>
        )}
        <Button href="/shop" variant="outline" className="w-full py-3.5 text-sm font-semibold">
          Continue Shopping
        </Button>
      </div>
    </div>
  );
}
