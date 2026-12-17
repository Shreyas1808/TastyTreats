"use client";

import Image from "next/image";
import { useState } from "react";

interface BrandLogoProps {
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  inverted?: boolean;
  priority?: boolean;
}

const SIZE_MAP = {
  sm: { box: "h-10 w-10", px: 40 },
  md: { box: "h-12 w-12", px: 48 },
  lg: { box: "h-20 w-20 sm:h-24 sm:w-24", px: 96 },
};

function canOptimizeWithNextImage(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const parsed = new URL(src);
    return (
      parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co")
    );
  } catch {
    return false;
  }
}

/**
 * Official Tasty Treats logo renderer.
 * Uses business_settings.logo_url if configured with explicit dimensions to prevent CLS,
 * falling back cleanly to the brand mark without triggering 404 requests.
 */
export function BrandLogo({
  logoUrl,
  size = "md",
  showText = true,
  inverted = false,
  priority = false,
}: BrandLogoProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const { box, px } = SIZE_MAP[size];
  const resolvedSrc = logoUrl?.trim() || null;

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className={`${box} relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border ${
          inverted
            ? "border-gold-300/40 bg-cream-50/10"
            : "border-sage-200 bg-cream-50 shadow-sm"
        }`}
      >
        {resolvedSrc && !imageFailed ? (
          canOptimizeWithNextImage(resolvedSrc) ? (
            <Image
              src={resolvedSrc}
              alt="Tasty Treats – Mythri's Home Kitchen Official Logo"
              width={px}
              height={px}
              sizes={`${px}px`}
              priority={priority}
              className="h-full w-full object-contain p-1"
              onError={() => setImageFailed(true)}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resolvedSrc}
              alt="Tasty Treats – Mythri's Home Kitchen Official Logo"
              width={px}
              height={px}
              loading={priority ? "eager" : "lazy"}
              decoding="async"
              className="h-full w-full object-contain p-1"
              onError={() => setImageFailed(true)}
            />
          )
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-forest-800 text-cream-50">
            <span className="font-serif text-base font-bold tracking-wider text-gold-300 sm:text-lg">
              TT
            </span>
          </div>
        )}
      </div>

      {showText && (
        <div className="flex flex-col leading-tight">
          <span
            className={`font-serif text-xl font-bold tracking-tight sm:text-2xl ${
              inverted ? "text-cream-50" : "text-forest-800"
            }`}
          >
            Tasty Treats
          </span>
          <span
            className={`text-[11px] font-medium tracking-[0.14em] uppercase ${
              inverted ? "text-gold-300" : "text-sage-600"
            }`}
          >
            Mythri&apos;s Home Kitchen
          </span>
        </div>
      )}
    </div>
  );
}
