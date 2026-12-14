"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, LogOut, MapPin, Package, User } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import UserAvatar from "@/components/auth/UserAvatar";
import { cn } from "@/lib/utils";

export default function UserMenuButton({ className }) {
  const { user, ready, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!ready) {
    return (
      <span
        aria-hidden
        className={cn("inline-flex size-9 sm:size-10 items-center justify-center rounded-full bg-sage/50 animate-pulse", className)}
      />
    );
  }

  if (!user) {
    return (
      <Link
        href="/login"
        aria-label="Sign in to your account"
        className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-white/80 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-forest transition-colors hover:bg-sage active:scale-95"
      >
        <User className="size-4" strokeWidth={1.8} aria-hidden />
        <span className="hidden sm:inline">Sign in</span>
      </Link>
    );
  }

  const firstName = user.name?.trim().split(/\s+/)[0] || "Account";

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-line bg-white/90 py-1 pl-1 pr-2 sm:pr-3 text-xs sm:text-sm font-medium text-forest transition-colors hover:bg-sage active:scale-95"
      >
        <UserAvatar user={user} sizeClass="size-7 sm:size-8 text-[11px]" />
        <span className="hidden md:inline max-w-[96px] truncate">{firstName}</span>
        <ChevronDown className={cn("hidden md:inline size-3.5 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-line bg-white shadow-soft z-50"
        >
          <div className="border-b border-line bg-cream/60 px-4 py-3">
            <p className="truncate text-sm font-semibold text-forest">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <div className="p-1.5 space-y-0.5">
            <Link
              href="/account"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink transition-colors hover:bg-sage/60 hover:text-forest"
            >
              <User className="size-4 text-forest" aria-hidden />
              My Account
            </Link>
            <Link
              href="/account/orders"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink transition-colors hover:bg-sage/60 hover:text-forest"
            >
              <Package className="size-4 text-forest" aria-hidden />
              My Orders
            </Link>
            <Link
              href="/account/addresses"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-ink transition-colors hover:bg-sage/60 hover:text-forest"
            >
              <MapPin className="size-4 text-forest" aria-hidden />
              Saved Addresses
            </Link>
          </div>
          <div className="border-t border-line p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                logout();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-crimson transition-colors hover:bg-rose/60"
            >
              <LogOut className="size-4" aria-hidden />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
