"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export default function UserAvatar({ user, sizeClass = "size-8 text-xs", className }) {
  const [imgError, setImgError] = useState(false);
  const initials = (user?.name || user?.email || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  if (user?.avatarUrl && !imgError) {
    return (
      <img
        src={user.avatarUrl}
        alt={user.name || "Account avatar"}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={cn("rounded-full object-cover border border-line bg-sage", sizeClass, className)}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-forest font-serif font-semibold text-white",
        sizeClass,
        className
      )}
    >
      {initials || "A"}
    </span>
  );
}
