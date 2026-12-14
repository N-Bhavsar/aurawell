"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, MapPin, Package, ShoppingBag } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import UserAvatar from "@/components/auth/UserAvatar";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/account", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/account/orders", label: "My Orders", icon: Package },
  { href: "/account/addresses", label: "Saved Addresses", icon: MapPin },
];

export default function AccountShell({ user: initialUser, children }) {
  const pathname = usePathname();
  const { user: ctxUser, logout } = useAuth();
  const user = ctxUser || initialUser;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr] lg:gap-8 items-start">
      <aside className="rounded-2xl sm:rounded-[2rem] border border-line bg-white p-4 sm:p-5 shadow-card lg:sticky lg:top-24">
        <div className="flex items-center gap-3 pb-4 border-b border-line">
          <UserAvatar user={user} sizeClass="size-12 text-base" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-serif text-lg font-semibold text-forest">{user?.name}</p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
          </div>
        </div>

        <nav aria-label="Account navigation" className="mt-4 flex gap-2 overflow-x-auto no-scrollbar lg:flex-col lg:gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
            const active = exact ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors",
                  active
                    ? "bg-forest text-white shadow-2xs"
                    : "text-ink hover:bg-sage/60 hover:text-forest"
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                <span>{label}</span>
              </Link>
            );
          })}

          <Link
            href="/shop"
            className="hidden lg:flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-sage/60 hover:text-forest"
          >
            <ShoppingBag className="size-4 shrink-0" aria-hidden />
            <span>Continue Shopping</span>
          </Link>

          <button
            type="button"
            onClick={logout}
            className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-medium text-crimson transition-colors hover:bg-rose/70 lg:mt-2 lg:border-t lg:border-line lg:pt-3 lg:rounded-t-none"
          >
            <LogOut className="size-4 shrink-0" aria-hidden />
            <span>Sign out</span>
          </button>
        </nav>
      </aside>

      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}
