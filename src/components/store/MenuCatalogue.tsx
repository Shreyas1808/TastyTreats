"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, CalendarClock, Database } from "lucide-react";
import { ProductCard } from "@/components/store/ProductCard";
import { useStore } from "@/components/store/StoreContext";
import { getKolkataDateInfo } from "@/lib/utils/format";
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
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (products.length > 0) {
      reconcileCartWithProducts(products);
    }
  }, [products, reconcileCartWithProducts]);

  const kolkataInfo = useMemo(() => getKolkataDateInfo(), []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        selectedCategoryId === "all" || product.category_id === selectedCategoryId;
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        (product.category?.name ?? "").toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [products, searchQuery, selectedCategoryId]);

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
      <div className="flex flex-col gap-4 rounded-2xl border border-sage-200/80 bg-cream-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 text-xs text-forest-800 sm:text-sm">
          <CalendarClock className="h-4 w-4 shrink-0 text-gold-600" />
          <span>
            Today in Shivamogga:{" "}
            <strong>
              {kolkataInfo.dayName} ({kolkataInfo.dateStr})
            </strong>{" "}
            {kolkataInfo.dayOfWeek === 2 || kolkataInfo.dayOfWeek === 3
              ? "— Sourdough Bread is available today!"
              : "— Sourdough Bread is available Tuesday & Wednesday."}
          </span>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-muted" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search menu items..."
            aria-label="Search menu items"
            className="w-full rounded-full border border-sage-200 bg-white py-2 pr-4 pl-10 text-sm text-neutral-ink focus:border-forest-800 focus:outline-none"
          />
        </div>
      </div>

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
          const count = products.filter((p) => p.category_id === cat.id).length;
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
          {groupedSections.map(({ category, items }) => (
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
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
