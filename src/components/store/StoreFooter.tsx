"use client";

import Link from "next/link";
import { Phone, Instagram, MapPin, Clock } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { useStore } from "@/components/store/StoreContext";
import {
  BUSINESS_LOCATION,
  BUSINESS_TAGLINE,
  buildOpeningHoursFromSettings,
  buildTelHref,
} from "@/lib/utils/format";

export function StoreFooter() {
  const { businessSettings } = useStore();
  const weeklyHours = buildOpeningHoursFromSettings(businessSettings);

  return (
    <footer className="border-t border-sage-200/70 bg-forest-900 text-cream-100">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <BrandLogo logoUrl={businessSettings.logo_url} size="md" inverted />
            <p className="text-sm leading-relaxed text-cream-200/80">
              Handcrafted artisanal treats prepared in small batches at{" "}
              {BUSINESS_TAGLINE}, {BUSINESS_LOCATION}.
            </p>
          </div>

          {/* Navigation */}
          <div>
            <h3 className="font-serif text-lg font-semibold text-gold-300">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-cream-200/90">
              <li>
                <Link href="/" className="transition hover:text-gold-300">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/menu" className="transition hover:text-gold-300">
                  Menu
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition hover:text-gold-300">
                  Contact &amp; Custom Cake Enquiry
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-serif text-lg font-semibold text-gold-300">
              Visit &amp; Connect
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-cream-200/90">
              <li>
                <a
                  href={buildTelHref(businessSettings.phone)}
                  className="inline-flex items-center gap-2.5 transition hover:text-gold-300"
                >
                  <Phone className="h-4 w-4 text-gold-300" />
                  <span>{businessSettings.phone}</span>
                </a>
              </li>
              <li>
                <a
                  href={businessSettings.instagram_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 transition hover:text-gold-300"
                >
                  <Instagram className="h-4 w-4 text-gold-300" />
                  <span>@tasty_treats_shivamogga</span>
                </a>
              </li>
              <li>
                <a
                  href={businessSettings.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 transition hover:text-gold-300"
                >
                  <MapPin className="h-4 w-4 text-gold-300" />
                  <span>View on Google Maps</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Business Hours */}
          <div>
            <h3 className="flex items-center gap-2 font-serif text-lg font-semibold text-gold-300">
              <Clock className="h-4 w-4" />
              <span>Opening Hours</span>
            </h3>
            <ul className="mt-4 space-y-1.5 text-xs text-cream-200/85">
              {weeklyHours.map((entry) => (
                <li key={entry.dow} className="flex justify-between gap-4">
                  <span className="font-medium text-cream-100">{entry.label}</span>
                  <span>
                    {entry.is_open ? `${entry.open} – ${entry.close}` : "Closed"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-cream-50/10 pt-6 text-xs text-cream-200/60 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {businessSettings.business_name}. All
            rights reserved.
          </p>
          <p>
            {BUSINESS_LOCATION} · {businessSettings.timezone}
          </p>
        </div>
      </div>
    </footer>
  );
}
