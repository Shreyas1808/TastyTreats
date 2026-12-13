"use client";

import { ImageIcon } from "lucide-react";

interface ProductImageSlotProps {
  imageUrl: string | null;
  productName: string;
  aspectClass?: string;
}

/**
 * Product image container.
 * Renders the optimized product WebP image with consistent aspect ratio and object-cover,
 * or a subtle cream placeholder if no image is available.
 */
export function ProductImageSlot({
  imageUrl,
  productName,
  aspectClass = "aspect-[4/3]",
}: ProductImageSlotProps) {
  return (
    <div
      className={`${aspectClass} relative w-full overflow-hidden rounded-t-2xl border-b border-sage-200/60 bg-cream-200/70`}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={productName}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 text-sage-500/70"
          aria-label={`${productName} image placeholder`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-sage-200 bg-cream-50/90 shadow-xs">
            <ImageIcon className="h-5 w-5 text-sage-500" strokeWidth={1.6} />
          </div>
        </div>
      )}
    </div>
  );
}
