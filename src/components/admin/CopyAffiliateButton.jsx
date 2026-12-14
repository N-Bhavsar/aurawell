"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/** Copies an affiliate link URL to clipboard and shows brief confirmation. */
export default function CopyAffiliateButton({ url, label = "Copy Link", className }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${url}`}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
        copied
          ? "border-forest bg-forest text-white"
          : "border-line bg-white text-forest hover:border-forest hover:bg-sage",
        className
      )}
    >
      {copied ? (
        <>
          <Check className="size-3.5" aria-hidden /> Copied
        </>
      ) : (
        <>
          <Copy className="size-3.5" aria-hidden /> {label}
        </>
      )}
    </button>
  );
}
