import { AdminProductsManager } from "@/components/admin/AdminProductsManager";
import { createAdminServerClient } from "@/lib/supabase/server";
import type {
  Category,
  PriceHistoryEntry,
  ProductWithCategory,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const supabase = await createAdminServerClient();
  if (!supabase) return null;

  const [catRes, prodRes, historyRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, description, display_order, is_active, created_at")
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    supabase
      .from("products")
      .select(
        `
        id,
        category_id,
        name,
        description,
        price,
        image_url,
        is_available,
        availability_days,
        display_order,
        created_at,
        updated_at,
        category:categories (
          id,
          name,
          description,
          display_order
        )
      `
      )
      .order("display_order", { ascending: true }),
    supabase
      .from("price_history")
      .select("*, product:products(name)")
      .order("changed_at", { ascending: false })
      .limit(15),
  ]);

  const categories = (catRes.data as Category[]) ?? [];
  const products: ProductWithCategory[] = (prodRes.data ?? []).map((row) => {
    const rawCat = Array.isArray(row.category) ? row.category[0] : row.category;
    return {
      ...row,
      price: Number(row.price),
      availability_days: Array.isArray(row.availability_days)
        ? row.availability_days
        : [0, 1, 2, 3, 4, 5, 6],
      category: rawCat as ProductWithCategory["category"],
    };
  });
  const history = (historyRes.data as PriceHistoryEntry[]) ?? [];

  return (
    <AdminProductsManager
      categories={categories}
      initialProducts={products}
      initialHistory={history}
    />
  );
}
