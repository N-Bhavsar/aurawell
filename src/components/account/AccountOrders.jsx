"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, FileDown, Package, RotateCcw, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/CartProvider";
import { formatPaise } from "@/lib/pricing-rules";
import { cn } from "@/lib/utils";

const TIMELINE = ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"];
const LABELS = {
  PENDING: "Awaiting Payment",
  CONFIRMED: "Confirmed",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};
const BADGE_TONE = {
  PENDING: "bg-cream text-muted",
  CONFIRMED: "bg-sage text-forest",
  PROCESSING: "bg-sage text-forest",
  SHIPPED: "bg-peach text-tangerine",
  DELIVERED: "bg-leaf/15 text-leaf",
  CANCELLED: "bg-rose text-crimson",
};
const dateFormat = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" });

const FILTERS = [
  { key: "ALL", label: "All Orders" },
  { key: "ACTIVE", label: "In Progress" },
  { key: "DELIVERED", label: "Delivered" },
  { key: "CANCELLED", label: "Cancelled" },
];

export default function AccountOrders({ initialOrders }) {
  const router = useRouter();
  const { addItem } = useCart();
  const [filter, setFilter] = useState("ALL");

  const filtered = useMemo(() => {
    if (filter === "ACTIVE") {
      return initialOrders.filter((o) => ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"].includes(o.orderStatus));
    }
    if (filter === "DELIVERED") return initialOrders.filter((o) => o.orderStatus === "DELIVERED");
    if (filter === "CANCELLED") return initialOrders.filter((o) => o.orderStatus === "CANCELLED");
    return initialOrders;
  }, [initialOrders, filter]);

  const handleReorder = (order) => {
    let added = 0;
    for (const item of order.items) {
      if (!item.productId || !item.isActive || !item.slug) continue;
      addItem(
        {
          id: item.productId,
          slug: item.slug,
          name: item.name,
          price: item.unitPrice / 100,
          image: item.image,
          count: 30,
        },
        item.quantity
      );
      added += 1;
    }
    if (added > 0) router.push("/cart");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 sm:p-6 shadow-card">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-semibold text-forest">Order History</h2>
          <p className="text-xs sm:text-sm text-muted">Track shipments, download GST invoices, or reorder favorites.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors",
                filter === f.key ? "bg-forest text-white" : "bg-cream text-ink hover:bg-sage"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl sm:rounded-[2rem] border border-dashed border-line bg-white p-8 sm:p-12 text-center shadow-card">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-sage text-forest">
            <Package className="size-6" aria-hidden />
          </span>
          <h3 className="mt-4 font-serif text-xl font-semibold text-forest">No orders found</h3>
          <p className="mt-1 text-xs sm:text-sm text-muted">
            {filter === "ALL" ? "Once you place an order, it will appear right here." : "Try switching the filter above."}
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-forest-dark"
          >
            <ShoppingBag className="size-4" aria-hidden /> Browse Gummies
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((order) => {
            const reached = TIMELINE.indexOf(order.orderStatus);
            const canReorder = order.items.some((i) => i.productId && i.isActive && i.slug);

            return (
              <article key={order.id} className="rounded-2xl sm:rounded-[2rem] border border-line bg-white p-4.5 sm:p-6 shadow-card">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-forest">Order #{order.orderNumber}</span>
                      <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", BADGE_TONE[order.orderStatus] || "bg-cream text-muted")}>
                        {LABELS[order.orderStatus] || order.orderStatus}
                      </span>
                      <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-medium text-muted">
                        Payment: {order.paymentStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Placed on {dateFormat.format(new Date(order.createdAt))} · Delivering to {order.city}, {order.state} {order.postalCode}
                    </p>
                  </div>
                  <p className="font-serif text-xl font-bold text-forest">{formatPaise(order.totalAmount)}</p>
                </div>

                {order.orderStatus !== "CANCELLED" && order.paymentStatus === "PAID" && (
                  <ol className="my-4 grid grid-cols-4 gap-1.5 sm:gap-2 rounded-2xl bg-cream/60 p-3">
                    {TIMELINE.map((s, i) => (
                      <li key={s} className="flex flex-col items-center gap-1 text-center">
                        <span
                          className={cn(
                            "flex size-6 sm:size-7 items-center justify-center rounded-full text-[11px] font-semibold",
                            i <= reached ? "bg-leaf text-white" : "bg-white text-muted border border-line"
                          )}
                        >
                          {i <= reached ? <Check className="size-3.5" /> : i + 1}
                        </span>
                        <span className="text-[10px] sm:text-xs font-medium text-ink">{LABELS[s]}</span>
                      </li>
                    ))}
                  </ol>
                )}

                <ul className="mt-4 space-y-3">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 text-xs sm:text-sm">
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-xl border border-line/60 bg-cream">
                        <Image src={item.image} alt="" fill sizes="48px" className="object-contain p-1" />
                      </span>
                      <div className="min-w-0 flex-1">
                        {item.slug && item.isActive ? (
                          <Link href={`/shop/${item.slug}`} className="font-medium text-ink hover:text-forest hover:underline">
                            {item.name}
                          </Link>
                        ) : (
                          <span className="font-medium text-ink">{item.name}</span>
                        )}
                        <p className="text-xs text-muted">Qty: {item.quantity} × {formatPaise(item.unitPrice)}</p>
                      </div>
                      <span className="font-semibold text-forest">{formatPaise(item.totalPrice)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <p className="text-xs text-muted">
                    {order.addressLine1}
                    {order.addressLine2 ? `, ${order.addressLine2}` : ""}, {order.city}, {order.state} - {order.postalCode}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {order.paymentStatus === "PAID" && (
                      <a
                        href={`/api/account/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ivory px-4 py-2 text-xs font-semibold text-forest transition-colors hover:bg-sage"
                      >
                        <FileDown className="size-3.5" aria-hidden /> GST Invoice
                      </a>
                    )}
                    {canReorder && (
                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-forest-dark"
                      >
                        <RotateCcw className="size-3.5" aria-hidden /> Reorder
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
