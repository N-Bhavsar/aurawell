"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Truck, ArrowRight, Phone, Mail, Sparkles, ShoppingBag, User, Package, MapPin, LogOut } from "lucide-react";
import Logo from "@/components/ui/Logo";
import { useAuth } from "@/components/auth/AuthProvider";
import UserAvatar from "@/components/auth/UserAvatar";
import { contact } from "@/data/site";

export default function MobileMenu({ links }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  const { user, logout } = useAuth();

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Close menu when route changes
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen(true)}
        className="inline-flex size-10 items-center justify-center rounded-full text-forest transition-colors hover:bg-sage active:bg-sage/80"
      >
        <Menu className="size-5" strokeWidth={1.8} />
      </button>

      {/* Portal to <body> */}
      {mounted &&
        createPortal(
          <div className="lg:hidden">
            {/* Backdrop */}
            <div
              className={`fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm transition-opacity duration-300 ${
                open ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
              onClick={() => setOpen(false)}
              aria-hidden
            />

            {/* Slide-out Drawer */}
            <aside
              id="mobile-menu"
              aria-label="Mobile navigation"
              inert={!open ? true : undefined}
              className={`fixed inset-y-0 right-0 z-50 flex w-[86%] max-w-sm flex-col bg-cream shadow-2xl transition-transform duration-300 ease-out ${
                open ? "visible translate-x-0" : "invisible translate-x-full"
              }`}
            >
              <div className="flex h-16 items-center justify-between border-b border-line px-5">
                <Logo markClassName="h-9 w-auto" />
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setOpen(false)}
                  className="inline-flex size-10 items-center justify-center rounded-full text-forest hover:bg-sage active:bg-sage/80"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* Menu content */}
              <div className="flex-1 overflow-y-auto px-4 py-5 no-scrollbar">
                {user ? (
                  <div className="mb-4 rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
                    <div className="flex items-center gap-3">
                      <UserAvatar user={user} sizeClass="size-10 text-sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-forest">{user.name}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-line pt-2.5 text-center text-[11px] font-medium">
                      <Link href="/account" onClick={() => setOpen(false)} className="flex flex-col items-center gap-1 rounded-xl py-1.5 text-ink hover:bg-sage/60">
                        <User className="size-3.5 text-forest" aria-hidden />
                        Account
                      </Link>
                      <Link href="/account/orders" onClick={() => setOpen(false)} className="flex flex-col items-center gap-1 rounded-xl py-1.5 text-ink hover:bg-sage/60">
                        <Package className="size-3.5 text-forest" aria-hidden />
                        Orders
                      </Link>
                      <Link href="/account/addresses" onClick={() => setOpen(false)} className="flex flex-col items-center gap-1 rounded-xl py-1.5 text-ink hover:bg-sage/60">
                        <MapPin className="size-3.5 text-forest" aria-hidden />
                        Addresses
                      </Link>
                    </div>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="mb-3 flex items-center justify-between rounded-2xl border border-forest/20 bg-white px-4 py-3 text-forest shadow-2xs transition active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-2.5">
                      <User className="size-4 text-forest" aria-hidden />
                      <span className="font-medium text-sm">Sign in with Google</span>
                    </div>
                    <ArrowRight className="size-4 text-forest" aria-hidden />
                  </Link>
                )}

                <Link
                  href="/shop"
                  onClick={() => setOpen(false)}
                  className="mb-4 flex items-center justify-between rounded-2xl bg-forest px-4 py-3 text-white shadow-sm transition active:scale-[0.99]"
                >
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="size-4 text-gold" />
                    <span className="font-medium text-sm">Shop All Gummies</span>
                  </div>
                  <ArrowRight className="size-4 text-gold" />
                </Link>

                <nav aria-label="Mobile links">
                  <ul className="space-y-1">
                    {links.map((link) => {
                      const isActive = pathname === link.href;
                      return (
                        <li key={link.label}>
                          <Link
                            href={link.href}
                            onClick={() => setOpen(false)}
                            className={`flex items-center justify-between rounded-xl px-4 py-3 font-serif text-lg transition-colors ${
                              isActive
                                ? "bg-sage/80 font-medium text-forest"
                                : "text-ink hover:bg-sage/50 active:bg-sage/70"
                            }`}
                          >
                            <span>{link.label}</span>
                            {isActive && (
                              <span className="size-1.5 rounded-full bg-leaf" />
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>

                <div className="mt-6 border-t border-line/80 pt-5">
                  <p className="px-4 text-xs font-semibold uppercase tracking-wider text-muted">
                    Our Gummies
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5 px-2">
                    {[
                      { name: "Daily Nutra", slug: "daily-nutra-gummy" },
                      { name: "Iron Glow", slug: "iron-glow-gummy" },
                      { name: "PMS Care", slug: "pms-care-gummy" },
                      { name: "Gut Comfort", slug: "gut-comfort-gummy" },
                    ].map((g) => (
                      <Link
                        key={g.slug}
                        href={`/shop/${g.slug}`}
                        onClick={() => setOpen(false)}
                        className="rounded-xl border border-line bg-white/70 px-3 py-2 text-xs font-medium text-forest hover:bg-sage/50 active:scale-95 transition truncate text-center"
                      >
                        {g.name}
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="mt-5 border-t border-line/80 pt-4">
                  <p className="px-4 text-xs font-semibold uppercase tracking-wider text-muted">
                    Quick Actions
                  </p>
                  <div className="mt-2 space-y-1">
                    <Link
                      href="/cart"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-4 py-2 text-sm font-medium text-ink hover:bg-sage/50 active:bg-sage/70"
                    >
                      <ShoppingBag className="size-4 text-forest" />
                      <span>Shopping Cart</span>
                    </Link>
                    <Link
                      href="/track-order"
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-4 py-2 text-sm font-medium text-ink hover:bg-sage/50 active:bg-sage/70"
                    >
                      <Truck className="size-4 text-forest" />
                      <span>Track Your Order</span>
                    </Link>
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-4 py-2 text-left text-sm font-medium text-crimson hover:bg-rose/60"
                      >
                        <LogOut className="size-4" />
                        <span>Sign out</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom drawer footer with safe-area bottom padding */}
              <div className="border-t border-line bg-white/80 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="flex flex-col gap-2 text-xs text-muted">
                  <a
                    href={`tel:${contact.phone.replace(/\s/g, "")}`}
                    className="flex items-center gap-2 text-forest hover:underline"
                  >
                    <Phone className="size-3.5 text-gold" /> {contact.phone}
                  </a>
                  <a
                    href={`mailto:${contact.email}`}
                    className="flex items-center gap-2 text-muted hover:text-forest"
                  >
                    <Mail className="size-3.5 text-gold" /> {contact.email}
                  </a>
                </div>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </div>
  );
}
