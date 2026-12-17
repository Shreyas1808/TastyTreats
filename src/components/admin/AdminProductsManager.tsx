"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X, Loader2, Shield, History, CheckCircle2 } from "lucide-react";
import { createAdminBrowserClient } from "@/lib/supabase/client";
import { formatINR, formatOrderDateIST } from "@/lib/utils/format";
import type {
  Category,
  PriceHistoryEntry,
  ProductWithCategory,
} from "@/types/database";

interface AdminProductsManagerProps {
  categories: Category[];
  initialProducts: ProductWithCategory[];
  initialHistory: PriceHistoryEntry[];
}

export function AdminProductsManager({
  categories,
  initialProducts,
  initialHistory,
}: AdminProductsManagerProps) {
  const router = useRouter();
  const [products, setProducts] =
    useState<ProductWithCategory[]>(initialProducts);
  const [history, setHistory] = useState<PriceHistoryEntry[]>(initialHistory);

  const [editingProduct, setEditingProduct] =
    useState<ProductWithCategory | null>(null);
  const [newPrice, setNewPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const grouped = useMemo(() => {
    return categories.map((cat) => ({
      category: cat,
      items: products.filter((p) => p.category_id === cat.id),
    }));
  }, [categories, products]);

  const openEditModal = (product: ProductWithCategory) => {
    setEditingProduct(product);
    setNewPrice(String(product.price));
    setErrorMsg(null);
  };

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || saving) return;

    const parsed = Number(newPrice);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100000) {
      setErrorMsg("Please enter a valid INR price between ₹1 and ₹1,00,000.");
      return;
    }

    const supabase = createAdminBrowserClient();
    if (!supabase) return;

    setSaving(true);
    setErrorMsg(null);

    const { error } = await supabase.rpc("admin_update_product_price", {
      p_product_id: editingProduct.id,
      p_new_price: parsed,
    });

    if (error) {
      setSaving(false);
      setErrorMsg(error.message || "Failed to update price.");
      return;
    }

    const rounded = Math.round(parsed * 100) / 100;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === editingProduct.id ? { ...p, price: rounded } : p
      )
    );

    const { data: freshHistory } = await supabase
      .from("price_history")
      .select("*, product:products(name)")
      .order("changed_at", { ascending: false })
      .limit(15);

    if (freshHistory) {
      setHistory(freshHistory as PriceHistoryEntry[]);
    }

    setSaving(false);
    setSuccessNotice(
      `Updated ${editingProduct.name} price to ${formatINR(rounded)}.`
    );
    setEditingProduct(null);
    void fetch("/api/admin/revalidate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "catalogue" }),
    }).catch(() => {});
    router.refresh();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sage-200 bg-white p-5 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-forest-800">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-forest-800">
              Menu Price Management ({products.length} Products)
            </h2>
            <p className="text-xs text-neutral-muted">
              Only existing product prices can be edited via the database price
              RPC. Changes update the live customer menu immediately while
              preserving historical order prices.
            </p>
          </div>
        </div>
      </div>

      {successNotice && (
        <div className="flex items-center justify-between rounded-2xl border border-sage-200 bg-sage-50 px-4 py-3 text-sm text-forest-800">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-sage-600" />
            {successNotice}
          </span>
          <button
            type="button"
            onClick={() => setSuccessNotice(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Grouped Products */}
      <div className="space-y-6">
        {grouped.map(({ category, items }) => (
          <div
            key={category.id}
            className="overflow-hidden rounded-2xl border border-sage-200/80 bg-white shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-sage-200 bg-sage-50/70 px-6 py-3.5">
              <h3 className="font-serif text-xl font-bold text-forest-800">
                {category.name}
              </h3>
              <span className="text-xs font-semibold text-neutral-muted">
                {items.length} items
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-sage-200/60 text-[11px] font-semibold tracking-wider text-neutral-muted uppercase">
                  <tr>
                    <th className="px-6 py-3">Product Name</th>
                    <th className="px-6 py-3">Category</th>
                    <th className="px-6 py-3">Current Price</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage-200/50">
                  {items.map((product) => (
                    <tr key={product.id} className="hover:bg-cream-50/60">
                      <td className="px-6 py-3.5 font-semibold text-forest-800">
                        {product.name}
                      </td>
                      <td className="px-6 py-3.5 text-xs text-neutral-muted">
                        {category.name}
                      </td>
                      <td className="px-6 py-3.5 font-bold text-forest-800">
                        {formatINR(product.price)}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(product)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-cream-50 px-3.5 py-1.5 text-xs font-semibold text-forest-800 transition hover:bg-sage-100"
                        >
                          <Pencil className="h-3.5 w-3.5 text-gold-600" />
                          <span>Edit Price</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Price History Log */}
      <div className="rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2 border-b border-sage-200/60 pb-3">
          <History className="h-5 w-5 text-gold-600" />
          <h3 className="font-serif text-xl font-bold text-forest-800">
            Recent Price Change History
          </h3>
        </div>

        {history.length === 0 ? (
          <p className="py-6 text-center text-xs text-neutral-muted">
            No price changes have been recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sage-200/60 text-neutral-muted uppercase">
                <tr>
                  <th className="pb-2.5">Product</th>
                  <th className="pb-2.5">Old Price</th>
                  <th className="pb-2.5">New Price</th>
                  <th className="pb-2.5">Changed At (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-200/50">
                {history.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 font-semibold text-forest-800">
                      {entry.product?.name ?? "Product"}
                    </td>
                    <td className="py-2.5 text-neutral-muted">
                      {formatINR(entry.old_price)}
                    </td>
                    <td className="py-2.5 font-bold text-forest-800">
                      {formatINR(entry.new_price)}
                    </td>
                    <td className="py-2.5 text-neutral-muted">
                      {formatOrderDateIST(entry.changed_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Price Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Product Price"
        >
          <div className="w-full max-w-md rounded-2xl border border-sage-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-sage-200 pb-3">
              <h3 className="font-serif text-2xl font-bold text-forest-800">
                Edit Price
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-full p-1.5 text-neutral-muted hover:bg-cream-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSavePrice} className="mt-5 space-y-4">
              {errorMsg && (
                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  {errorMsg}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold tracking-wide text-neutral-muted uppercase">
                  Product Name (Read-Only)
                </label>
                <input
                  type="text"
                  readOnly
                  value={editingProduct.name}
                  className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-sage-200 bg-cream-100 px-4 py-2.5 text-sm font-semibold text-forest-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wide text-neutral-muted uppercase">
                  Current Price
                </label>
                <input
                  type="text"
                  readOnly
                  value={formatINR(editingProduct.price)}
                  className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-sage-200 bg-cream-100 px-4 py-2.5 text-sm text-neutral-muted"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-new-price"
                  className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                >
                  New Price (INR) *
                </label>
                <input
                  id="edit-new-price"
                  type="number"
                  min={1}
                  max={100000}
                  step="1"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm font-semibold text-forest-800 focus:border-forest-800 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="rounded-full border border-sage-200 px-5 py-2.5 text-xs font-semibold text-forest-800 hover:bg-cream-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bakery-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
