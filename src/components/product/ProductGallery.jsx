"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function ProductGallery({ product }) {
  const images = product.gallery.map((src, i) => ({
    src,
    alt: i === 0 ? `${product.name} — front of bottle` : `${product.name} — image ${i + 1}`,
    fit: i === 0 ? "object-contain p-2 sm:p-4" : "object-contain",
  }));
  const [active, setActive] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const openButton = useRef(null);
  const closeButton = useRef(null);

  const touchStartX = useRef(null);
  const touchStartY = useRef(null);

  const step = useCallback((dir) => setActive((i) => (i + dir + images.length) % images.length), [images.length]);

  const close = useCallback(() => {
    setFullscreen(false);
    openButton.current?.focus();
  }, []);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diffX = touchStartX.current - e.changedTouches[0].clientX;
    const diffY = touchStartY.current - e.changedTouches[0].clientY;
    if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
      if (diffX > 0) step(1);
      else step(-1);
    }
    touchStartX.current = null;
    touchStartY.current = null;
  };

  // Keyboard controls + scroll lock while the viewer is open.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen, close, step]);

  return (
    <div className="flex min-w-0 flex-col-reverse gap-3 sm:gap-4 sm:flex-row">
      {/* Thumbnails row */}
      <ul className="no-scrollbar flex gap-2 overflow-x-auto py-1 sm:flex-col sm:overflow-visible">
        {images.map((img, i) => (
          <li key={`${img.src}-${i}`} className="shrink-0">
            <button
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show image ${i + 1}`}
              aria-pressed={active === i}
              className={cn(
                "relative block size-14 sm:size-20 overflow-hidden rounded-xl sm:rounded-2xl border-2 bg-white transition-all active:scale-95",
                active === i ? "border-forest shadow-xs" : "border-line opacity-75 hover:opacity-100 hover:border-sage-dark"
              )}
            >
              <Image src={img.src} alt="" fill sizes="80px" className="object-contain p-1" />
            </button>
          </li>
        ))}
      </ul>

      {/* Main Image viewer with swipe gestures */}
      <div
        className="group relative aspect-square flex-1 overflow-hidden rounded-2xl sm:rounded-[2rem] border border-line bg-white shadow-card select-none"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <Image
          key={images[active].src}
          src={images[active].src}
          alt={images[active].alt}
          fill
          priority
          sizes="(min-width: 1024px) 560px, 100vw"
          className={cn(images[active].fit, "object-center transition-opacity duration-300")}
        />

        {/* Mobile floating swipe arrows */}
        {images.length > 1 && (
          <div className="pointer-events-none absolute inset-x-2 top-1/2 flex -translate-y-1/2 justify-between">
            <button
              type="button"
              aria-label="Previous image"
              onClick={(e) => {
                e.stopPropagation();
                step(-1);
              }}
              className="pointer-events-auto flex size-8 sm:size-10 items-center justify-center rounded-full bg-white/80 text-forest shadow-xs backdrop-blur-xs transition hover:bg-white active:scale-95"
            >
              <ChevronLeft className="size-4 sm:size-5" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={(e) => {
                e.stopPropagation();
                step(1);
              }}
              className="pointer-events-auto flex size-8 sm:size-10 items-center justify-center rounded-full bg-white/80 text-forest shadow-xs backdrop-blur-xs transition hover:bg-white active:scale-95"
            >
              <ChevronRight className="size-4 sm:size-5" />
            </button>
          </div>
        )}

        {/* Mobile pagination dots with thumb-friendly tap targets */}
        {images.length > 1 && (
          <>
            <div className="pointer-events-none absolute bottom-2.5 inset-x-0 flex justify-center sm:hidden">
              <div className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-white/85 px-2 py-0.5 shadow-2xs backdrop-blur-xs">
                {images.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Go to slide ${i + 1}`}
                    onClick={() => setActive(i)}
                    className="flex items-center justify-center p-1 active:scale-95"
                  >
                    <span
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        active === i ? "w-5 bg-forest shadow-xs" : "w-1.5 bg-forest/35"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Flipkart-style 1/4 slide counter */}
            <span className="absolute bottom-3 right-3 z-10 rounded-full bg-ink/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs sm:hidden">
              {active + 1}/{images.length}
            </span>
          </>
        )}

        <button
          ref={openButton}
          type="button"
          onClick={() => setFullscreen(true)}
          aria-label="View image fullscreen"
          className="absolute top-3 right-3 sm:top-4 sm:right-4 flex size-9 sm:size-11 items-center justify-center rounded-full bg-white/90 text-forest shadow-card backdrop-blur-xs transition hover:scale-105 hover:bg-white"
        >
          <Maximize2 className="size-4 sm:size-5" />
        </button>
      </div>

      {fullscreen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${product.name} images`}
            className="fixed inset-0 z-[60] flex flex-col bg-ink/95 backdrop-blur-sm pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.target === e.currentTarget && close()}
          >
            <div className="flex items-center justify-between px-4 py-3 text-white sm:px-6">
              <p className="text-sm">
                {product.name} <span className="text-white/60">· {active + 1} / {images.length}</span>
              </p>
              <button
                ref={closeButton}
                type="button"
                onClick={close}
                aria-label="Close fullscreen"
                className="flex size-11 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
              >
                <X className="size-6" />
              </button>
            </div>

            <div
              className="relative flex-1 select-none"
              onClick={(e) => e.target === e.currentTarget && close()}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <Image
                key={`fs-${images[active].src}`}
                src={images[active].src}
                alt={images[active].alt}
                fill
                sizes="100vw"
                className="object-contain p-2 sm:p-8"
              />
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous image"
                    className="absolute top-1/2 left-3 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/25 sm:left-6"
                  >
                    <ChevronLeft className="size-6" />
                  </button>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next image"
                    className="absolute top-1/2 right-3 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/25 sm:right-6"
                  >
                    <ChevronRight className="size-6" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <ul className="no-scrollbar flex justify-center gap-2 overflow-x-auto px-4 py-4">
                {images.map((img, i) => (
                  <li key={`fs-thumb-${i}`} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setActive(i)}
                      aria-label={`Show image ${i + 1}`}
                      aria-pressed={active === i}
                      className={cn(
                        "relative block size-12 sm:size-14 overflow-hidden rounded-xl border-2 transition",
                        active === i ? "border-white scale-105" : "border-white/20 opacity-60 hover:opacity-100"
                      )}
                    >
                      <Image src={img.src} alt="" fill sizes="56px" className="object-contain p-1" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
