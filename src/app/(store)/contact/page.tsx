import type { Metadata } from "next";
import { Phone, Instagram, MapPin, Clock, ExternalLink } from "lucide-react";
import { CustomCakeEnquiryForm } from "@/components/store/CustomCakeEnquiryForm";
import { getBusinessSettings } from "@/lib/queries/storefront";
import {
  BUSINESS_LOCATION,
  buildOpeningHoursFromSettings,
  buildTelHref,
} from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact & Custom Cake Enquiry | Tasty Treats – Shivamogga",
  description:
    "Contact Tasty Treats – Mythri's Home Kitchen in Shivamogga, view opening hours, or submit a customized cake enquiry.",
  alternates: {
    canonical: "/contact",
  },
};

export default async function ContactPage() {
  const { settings } = await getBusinessSettings();
  const weeklyHours = buildOpeningHoursFromSettings(settings);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      {/* Page Intro */}
      <div className="mb-10 max-w-2xl">
        <span className="text-xs font-semibold tracking-[0.18em] text-gold-600 uppercase">
          Contact &amp; Custom Orders
        </span>
        <h1 className="mt-2 font-serif text-4xl font-bold text-forest-800 sm:text-5xl">
          {settings.business_name}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-neutral-muted sm:text-base">
          Located in {BUSINESS_LOCATION}. Call us directly, connect on Instagram,
          open Google Maps for directions, or send a customized cake enquiry.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left column: Contact Info, Hours, Map */}
        <div className="space-y-6 lg:col-span-5">
          <div className="bakery-card p-6 space-y-5">
            <h2 className="font-serif text-2xl font-bold text-forest-800">
              Reach Us Directly
            </h2>

            <div className="space-y-3">
              <a
                href={buildTelHref(settings.phone)}
                className="bakery-btn-primary flex w-full items-center justify-between rounded-2xl px-5 py-3.5 text-sm font-semibold"
              >
                <span className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-gold-300" />
                  <span>Call {settings.phone}</span>
                </span>
                <span className="text-xs text-cream-200/80">Tap to call</span>
              </a>

              <a
                href={settings.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-between rounded-2xl border border-sage-200 bg-white px-5 py-3.5 text-sm font-semibold text-forest-800 transition hover:bg-sage-50"
              >
                <span className="flex items-center gap-3">
                  <Instagram className="h-4 w-4 text-gold-600" />
                  <span>Instagram (@tasty_treats_shivamogga)</span>
                </span>
                <ExternalLink className="h-4 w-4 text-neutral-muted" />
              </a>

              <a
                href={settings.maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-between rounded-2xl border border-sage-200 bg-white px-5 py-3.5 text-sm font-semibold text-forest-800 transition hover:bg-sage-50"
              >
                <span className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-sage-600" />
                  <span>Open in Google Maps</span>
                </span>
                <ExternalLink className="h-4 w-4 text-neutral-muted" />
              </a>
            </div>
          </div>

          {/* 7-Day Business Hours */}
          <div className="bakery-card p-6">
            <div className="flex items-center gap-2.5 border-b border-sage-200/70 pb-3">
              <Clock className="h-5 w-5 text-gold-600" />
              <h2 className="font-serif text-2xl font-bold text-forest-800">
                Business Hours
              </h2>
            </div>

            <ul className="mt-4 divide-y divide-sage-200/50 text-sm">
              {weeklyHours.map((entry) => (
                <li key={entry.dow} className="flex justify-between py-2">
                  <span className="font-medium text-forest-800">
                    {entry.label}
                  </span>
                  <span className="text-neutral-muted">
                    {entry.is_open ? `${entry.open} – ${entry.close}` : "Closed"}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Embedded Map */}
          <div className="bakery-card overflow-hidden">
            <div className="border-b border-sage-200/70 px-6 py-4">
              <h2 className="font-serif text-xl font-bold text-forest-800">
                Shivamogga Location
              </h2>
            </div>
            <div className="aspect-[16/10] w-full bg-cream-200">
              <iframe
                title="Tasty Treats Shivamogga Location Map"
                src="https://maps.google.com/maps?q=Shivamogga,Karnataka,India&t=&z=13&ie=UTF8&iwloc=&output=embed"
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <div className="bg-cream-50 px-6 py-3 text-xs text-neutral-muted">
              <a
                href={settings.maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-forest-800 underline decoration-gold-500 underline-offset-2"
              >
                Open exact Tasty Treats pin on Google Maps →
              </a>
            </div>
          </div>
        </div>

        {/* Right column: Customized Cake Enquiry Form */}
        <div className="lg:col-span-7">
          <CustomCakeEnquiryForm />
        </div>
      </div>
    </div>
  );
}
