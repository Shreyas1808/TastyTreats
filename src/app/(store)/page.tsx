import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Instagram,
  MapPin,
  Phone,
  Sparkles,
  Database,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { ProductCard } from "@/components/store/ProductCard";
import {
  getBusinessSettings,
  getStorefrontCatalogue,
} from "@/lib/queries/storefront";
import {
  BUSINESS_LOCATION,
  BUSINESS_TAGLINE,
  buildOpeningHoursFromSettings,
  buildTelHref,
} from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

const FEATURED_PRODUCT_NAMES = [
  "Classic Tiramisu",
  "Cinnamon Roll",
  "Korean Bun",
  "Nutella Cupcake",
  "Double Chocolate Brownie",
  "Lotus Biscoff Mini Cake",
];

export default async function HomePage() {
  const [{ settings }, catalogue] = await Promise.all([
    getBusinessSettings(),
    getStorefrontCatalogue(),
  ]);

  const byFeaturedNames = FEATURED_PRODUCT_NAMES.map((name) =>
    catalogue.products.find((p) => p.name === name)
  ).filter((p): p is NonNullable<typeof p> => Boolean(p));

  const displayFeatured =
    byFeaturedNames.length > 0
      ? byFeaturedNames
      : catalogue.products.slice(0, 6);

  const weeklyHours = buildOpeningHoursFromSettings(settings);

  return (
    <div>
      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-sage-200/70 bg-gradient-to-b from-cream-50 via-cream-100 to-sage-50/70">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-sage-200/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-gold-100/70 blur-3xl"
        />

        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-sage-200 bg-cream-50 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-forest-700 uppercase shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-gold-500" />
                <span>
                  {BUSINESS_TAGLINE} · {BUSINESS_LOCATION}
                </span>
              </div>

              <h1 className="mt-6 font-serif text-4xl font-bold leading-[1.1] tracking-tight text-forest-800 sm:text-5xl lg:text-6xl">
                Freshly Baked Happiness, Made With Love.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-muted sm:text-lg">
                Discover delightful treats, handcrafted with care at Mythri&apos;s
                Home Kitchen.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/menu"
                  className="bakery-btn-primary inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-semibold shadow-sm"
                >
                  <span>Explore Our Menu</span>
                  <ArrowRight className="h-4 w-4 text-gold-300" />
                </Link>

                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-full border border-forest-800/25 bg-cream-50 px-7 py-3.5 text-sm font-semibold text-forest-800 transition hover:border-forest-800 hover:bg-sage-50"
                >
                  <span>Contact Us</span>
                </Link>
              </div>
            </div>

            {/* Editorial Brand Card */}
            <div className="lg:col-span-5">
              <div className="bakery-card relative mx-auto max-w-md p-8 text-center sm:p-10">
                <div className="mx-auto flex justify-center">
                  <BrandLogo
                    logoUrl={settings.logo_url}
                    size="lg"
                    showText={false}
                    priority
                  />
                </div>
                <h2 className="mt-5 font-serif text-3xl font-bold text-forest-800">
                  Tasty Treats
                </h2>
                <p className="mt-1 text-xs font-semibold tracking-[0.2em] text-gold-600 uppercase">
                  {BUSINESS_TAGLINE}
                </p>

                <div className="mt-6 space-y-2.5 border-t border-sage-200/70 pt-6 text-sm text-neutral-muted">
                  <p className="flex items-center justify-center gap-2">
                    <MapPin className="h-4 w-4 text-sage-600" />
                    <span>{BUSINESS_LOCATION}</span>
                  </p>
                  <p className="flex items-center justify-center gap-2">
                    <Clock className="h-4 w-4 text-sage-600" />
                    <span>
                      Open Daily · {weeklyHours[0]?.open} – {weeklyHours[0]?.close}
                    </span>
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-center gap-3">
                  <a
                    href={buildTelHref(settings.phone)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-4 py-2 text-xs font-semibold text-forest-800 transition hover:bg-sage-200"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{settings.phone}</span>
                  </a>
                  <a
                    href={settings.maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-white px-4 py-2 text-xs font-semibold text-forest-800 transition hover:bg-cream-100"
                  >
                    <MapPin className="h-3.5 w-3.5 text-gold-600" />
                    <span>Directions</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED PRODUCTS */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-semibold tracking-[0.18em] text-gold-600 uppercase">
              From Our Kitchen
            </span>
            <h2 className="mt-2 font-serif text-3xl font-bold text-forest-800 sm:text-4xl">
              Featured Bakery Treats
            </h2>
          </div>

          <Link
            href="/menu"
            className="inline-flex items-center gap-2 text-sm font-semibold text-forest-800 transition hover:text-gold-600"
          >
            <span>View Full Menu</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {displayFeatured.length > 0 ? (
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {displayFeatured.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={index < 3}
              />
            ))}
          </div>
        ) : (
          <div className="bakery-card mt-10 flex flex-col items-center p-10 text-center">
            <Database className="h-8 w-8 text-sage-500" />
            <h3 className="mt-3 font-serif text-2xl font-semibold text-forest-800">
              Menu Loading Unavailable
            </h3>
            <p className="mt-2 max-w-md text-sm text-neutral-muted">
              {catalogue.error || "Unable to load featured products from Supabase."}
            </p>
          </div>
        )}
      </section>

      {/* CONTACT SUMMARY SECTION */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="bakery-card bg-gradient-to-br from-cream-50 to-sage-50/70 p-8 sm:p-12">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="text-xs font-semibold tracking-[0.18em] text-gold-600 uppercase">
                Get In Touch
              </span>
              <h2 className="mt-2 font-serif text-3xl font-bold text-forest-800 sm:text-4xl">
                Questions or Custom Cake Requests?
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-muted sm:text-base">
                Reach out directly by phone, follow our latest bakes on
                Instagram, find us on Google Maps in Shivamogga, or submit a
                customized cake enquiry.
              </p>
            </div>

            <div className="flex flex-col gap-3 lg:col-span-5">
              <a
                href={buildTelHref(settings.phone)}
                className="bakery-btn-primary flex items-center justify-center gap-2.5 rounded-full px-6 py-3.5 text-sm font-semibold"
              >
                <Phone className="h-4 w-4 text-gold-300" />
                <span>Call {settings.phone}</span>
              </a>

              <div className="grid grid-cols-2 gap-3">
                <a
                  href={settings.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-full border border-sage-200 bg-white px-4 py-3 text-xs font-semibold text-forest-800 transition hover:bg-cream-100 sm:text-sm"
                >
                  <Instagram className="h-4 w-4 text-gold-600" />
                  <span>Instagram</span>
                </a>
                <a
                  href={settings.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-full border border-sage-200 bg-white px-4 py-3 text-xs font-semibold text-forest-800 transition hover:bg-cream-100 sm:text-sm"
                >
                  <MapPin className="h-4 w-4 text-sage-600" />
                  <span>Google Maps</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
