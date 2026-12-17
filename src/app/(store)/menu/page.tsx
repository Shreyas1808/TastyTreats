import type { Metadata } from "next";
import { MenuCatalogue } from "@/components/store/MenuCatalogue";
import { getStorefrontCatalogue } from "@/lib/queries/storefront";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Menu | Tasty Treats – Mythri's Home Kitchen",
  description:
    "Browse handcrafted tiramisu, cinnamon rolls, sourdough bread, berliners, cupcakes, brownies, mini cakes, and plum cakes from Tasty Treats in Shivamogga.",
  alternates: {
    canonical: "/menu",
  },
};

export default async function MenuPage() {
  const { categories, products, isDatabaseConnected, error } =
    await getStorefrontCatalogue();

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mb-10 max-w-2xl">
        <span className="text-xs font-semibold tracking-[0.18em] text-gold-600 uppercase">
          Handcrafted Menu
        </span>
        <h1 className="mt-2 font-serif text-4xl font-bold text-forest-800 sm:text-5xl">
          Our Bakery Catalogue
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-neutral-muted sm:text-base">
          Browse all freshly prepared treats from Mythri&apos;s Home Kitchen.
          All prices are in Indian Rupees (INR) and updated live from our kitchen
          catalogue.
        </p>
      </div>

      <MenuCatalogue
        categories={categories}
        products={products}
        isDatabaseConnected={isDatabaseConnected}
        error={error}
      />
    </div>
  );
}
