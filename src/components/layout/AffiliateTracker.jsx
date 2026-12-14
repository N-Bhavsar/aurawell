"use client";

import { useEffect } from "react";
import { AFFILIATE_STORAGE_KEY, AFFILIATE_TTL_MS } from "@/lib/affiliates";

/** Captures ?ref=<code> on store visits, records the click on the server, and persists attribution. */
export default function AffiliateTracker() {
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(AFFILIATE_STORAGE_KEY) || "null");
      if (saved && typeof saved.expiresAt === "number" && saved.expiresAt <= Date.now()) {
        localStorage.removeItem(AFFILIATE_STORAGE_KEY);
      }

      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref")?.trim();
      if (!ref || ref.length < 2 || ref.length > 40) return;

      fetch("/api/affiliate/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: ref }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.ok && data.code) {
            localStorage.setItem(
              AFFILIATE_STORAGE_KEY,
              JSON.stringify({ code: data.code, expiresAt: Date.now() + AFFILIATE_TTL_MS })
            );
          }
        })
        .catch(() => {});
    } catch {}
  }, []);

  return null;
}
