"use client";

import { useEffect, useMemo, useState } from "react";
import { Database } from "lucide-react";
import { ProductCard } from "@/components/store/ProductCard";
import { useStore } from "@/components/store/StoreContext";
import type { Category, ProductWithCategory } from "@/types/database";

interface MenuCatalogueProps {
  categories: Category[];
  products: ProductWithCategory[];
  isDatabaseConnected: boolean;
  error: string | null;
}

export function MenuCatalogue({
  categories,
  products,
  isDatabaseConnected,
  error,
}: MenuCatalogueProps) {
  const { reconcileCartWithProducts } = useStore();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");

  useEffect(() => {
    if (products.length > 0) {
      reconcileCartWithProducts(products);
    }
  }, [products, reconcileCartWithProducts]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const product of products) {
      counts[product.category_id] = (counts[product.category_id] ?? 0) + 1;
    }
    return counts;
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter(
      (product) =>
        selectedCategoryId === "all" || product.category_id === selectedCategoryId
    );
  }, [products, selectedCategoryId]);

  const groupedSections = useMemo(() => {
    const activeCats =
      selectedCategoryId === "all"
        ? categories
        : categories.filter((c) => c.id === selectedCategoryId);

    return activeCats
      .map((cat) => ({
        category: cat,
        items: filteredProducts.filter((p) => p.category_id === cat.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, filteredProducts, selectedCategoryId]);

  if (!isDatabaseConnected || error) {
    return (
      <div className="bakery-card mx-auto max-w-2xl p-8 text-center">
        <Database className="mx-auto h-10 w-10 text-sage-500" />
        <h2 className="mt-4 font-serif text-2xl font-semibold text-forest-800">
          Menu Catalogue Unavailable
        </h2>
        <p className="mt-2 text-sm text-neutral-muted">
          {error || "Unable to connect to Supabase to display the live menu."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Category Tabs */}
      <div
        role="tablist"
        aria-label="Menu categories"
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedCategoryId === "all"}
          onClick={() => setSelectedCategoryId("all")}
          className={`rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
            selectedCategoryId === "all"
              ? "bg-forest-800 text-cream-50 shadow-xs"
              : "border border-sage-200 bg-cream-50 text-forest-800 hover:bg-sage-50"
          }`}
        >
          All ({products.length})
        </button>

        {categories.map((cat) => {
          const count = categoryCounts[cat.id] ?? 0;
          const active = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? "bg-forest-800 text-cream-50 shadow-xs"
                  : "border border-sage-200 bg-cream-50 text-forest-800 hover:bg-sage-50"
              }`}
            >
              {cat.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Products Grid by Category */}
      {groupedSections.length === 0 ? (
        <div className="bakery-card p-10 text-center">
          <p className="font-serif text-2xl font-semibold text-forest-800">
            No matching treats found
          </p>
          <p className="mt-1 text-sm text-neutral-muted">
            Try selecting another category or clearing your search filter.
          </p>
        </div>
      ) : (
        <div className="space-y-12">
          {groupedSections.map(({ category, items }, groupIdx) => (
            <section key={category.id} aria-labelledby={`cat-${category.id}`}>
              <div className="mb-6 flex items-baseline justify-between border-b border-sage-200/80 pb-3">
                <h2
                  id={`cat-${category.id}`}
                  className="font-serif text-2xl font-bold text-forest-800 sm:text-3xl"
                >
                  {category.name}
                </h2>
                <span className="text-xs font-medium text-neutral-muted">
                  {items.length} {items.length === 1 ? "item" : "items"}
                </span>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((product, itemIdx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    priority={groupIdx === 0 && itemIdx < 3}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
