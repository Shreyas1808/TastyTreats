"use client";

import { useState } from "react";

interface BrandLogoProps {
  logoUrl?: string | null;
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  inverted?: boolean;
}

const SIZE_MAP = {
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-20 w-20 sm:h-24 sm:w-24",
};

/**
 * Official Tasty Treats logo renderer.
 * Uses business_settings.logo_url if uploaded, otherwise checks /brand/tasty-treats-logo.png.
 * Falls back cleanly to a non-distorted brand mark only if the asset is not yet supplied.
 */
export function BrandLogo({
  logoUrl,
  size = "md",
  showText = true,
  inverted = false,
}: BrandLogoProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const resolvedSrc = logoUrl || "/brand/tasty-treats-logo.png";

  return (
    <div className="inline-flex items-center gap-3">
      <div
        className={`${SIZE_MAP[size]} relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border ${
          inverted
            ? "border-gold-300/40 bg-cream-50/10"
            : "border-sage-200 bg-cream-50 shadow-sm"
        }`}
      >
        {!imageFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolvedSrc}
            alt="Tasty Treats – Mythri's Home Kitchen Official Logo"
            className="h-full w-full object-contain p-1"
            onError={() => setImageFailed(true)}
          />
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
