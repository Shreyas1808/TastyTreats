"use client";

import { memo, useMemo } from "react";
import { Plus, CalendarClock, Ban } from "lucide-react";
import { ProductImageSlot } from "@/components/shared/ProductImageSlot";
import { useStore } from "@/components/store/StoreContext";
import { formatINR, isProductAvailableInKolkata } from "@/lib/utils/format";
import { getMenuImagePath } from "@/lib/utils/menu-images";
import type { ProductWithCategory } from "@/types/database";

interface ProductCardProps {
  product: ProductWithCategory;
  priority?: boolean;
}

interface ProductCardViewProps {
  product: ProductWithCategory;
  inCartQty: number;
  priority: boolean;
  onAddToCart: (product: ProductWithCategory) => void;
}

const ProductCardView = memo(function ProductCardView({
  product,
  inCartQty,
  priority,
  onAddToCart,
}: ProductCardViewProps) {
  const availability = useMemo(
    () => isProductAvailableInKolkata(product),
    [product]
  );

  const resolvedImageUrl = product.image_url || getMenuImagePath(product.name);

  return (
    <article className="bakery-card group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <ProductImageSlot
        imageUrl={resolvedImageUrl}
        productName={product.name}
        priority={priority}
      />

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-forest-700 uppercase">
              {product.category?.name ?? "Bakery"}
            </span>

            {!availability.available ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                <Ban className="h-3 w-3" />
                Unavailable Today
              </span>
            ) : availability.dayRestricted && availability.reason ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-sage-200 bg-sage-50 px-2.5 py-0.5 text-[11px] font-medium text-forest-700">
                <CalendarClock className="h-3 w-3 text-gold-600" />
                Available Today
              </span>
            ) : null}
          </div>

          <h3 className="mt-3 font-serif text-xl font-semibold leading-snug text-forest-800">
            {product.name}
          </h3>

          {availability.reason && (
            <p
              className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                availability.available ? "text-sage-600" : "text-amber-700"
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              <span>{availability.reason}</span>
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-sage-200/50 pt-4">
          <span className="text-lg font-bold text-forest-800">
            {formatINR(product.price)}
          </span>

          <button
            type="button"
            disabled={!availability.available}
            onClick={() => onAddToCart(product)}
            className={`inline-flex touch-manipulation items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition ${
              availability.available
                ? "bakery-btn-primary cursor-pointer"
                : "cursor-not-allowed border border-sage-200 bg-cream-200/80 text-neutral-muted opacity-75"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {availability.available
                ? inCartQty > 0
                  ? `Add (${inCartQty})`
                  : "Add to Cart"
                : "Unavailable"}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
});

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const { addToCart, cartQuantityMap } = useStore();
  const inCartQty = cartQuantityMap[product.id] ?? 0;

  return (
    <ProductCardView
      product={product}
      inCartQty={inCartQty}
      priority={priority}
      onAddToCart={addToCart}
    />
  );
}
