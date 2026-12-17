"use client";

import Image from "next/image";
import { ImageIcon } from "lucide-react";

interface ProductImageSlotProps {
  imageUrl: string | null;
  productName: string;
  aspectClass?: string;
  priority?: boolean;
}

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
 * Product image container.
 * Uses responsive Next.js Image optimization (AVIF/WebP + lazy loading below the fold)
 * inside a fixed-aspect-ratio container to prevent layout shifts.
 */
export function ProductImageSlot({
  imageUrl,
  productName,
  aspectClass = "aspect-[4/3]",
  priority = false,
}: ProductImageSlotProps) {
  return (
    <div
      className={`${aspectClass} relative w-full overflow-hidden rounded-t-2xl border-b border-sage-200/60 bg-cream-200/70`}
    >
      {imageUrl ? (
        canOptimizeWithNextImage(imageUrl) ? (
          <Image
            src={imageUrl}
            alt={productName}
            fill
            sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 360px"
            priority={priority}
            className="object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={productName}
            width={800}
            height={600}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
        )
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
