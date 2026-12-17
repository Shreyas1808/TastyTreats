"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, ShoppingBag, User, LogIn } from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { useStore } from "@/components/store/StoreContext";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/contact", label: "Contact" },
];

export function StoreHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const {
    businessSettings,
    userId,
    profile,
    totalItems,
    setIsCartOpen,
    setIsAccountOpen,
    setAccountTab,
  } = useStore();

  const openAccount = () => {
    setAccountTab("profile");
    setIsAccountOpen(true);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-sage-200/70 bg-cream-50/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-sage-500 rounded-xl"
        >
          <BrandLogo logoUrl={businessSettings.logo_url} size="md" priority />
        </Link>

        {/* Desktop Navigation: strictly Home, Menu, Contact */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative py-1.5 text-sm font-medium tracking-wide transition-colors ${
                  active
                    ? "text-forest-800 after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:rounded-full after:bg-gold-500"
                    : "text-neutral-muted hover:text-forest-800"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Actions (Customer auth & cart only) */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative inline-flex items-center gap-2 rounded-full border border-sage-200 bg-cream-100 px-3.5 py-2 text-sm font-medium text-forest-800 transition hover:border-sage-500 hover:bg-sage-50"
            aria-label={`Open shopping cart with ${totalItems} items`}
          >
            <ShoppingBag className="h-4 w-4 text-forest-800" />
            <span className="hidden sm:inline">Cart</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-forest-800 px-1.5 text-xs font-semibold text-cream-50">
              {totalItems}
            </span>
          </button>

          <button
            type="button"
            onClick={openAccount}
            className="hidden items-center gap-2 rounded-full border border-forest-800/15 bg-forest-800 px-4 py-2 text-sm font-medium text-cream-50 transition hover:bg-forest-900 sm:inline-flex"
          >
            {userId ? (
              <>
                <User className="h-4 w-4 text-gold-300" />
                <span className="max-w-[120px] truncate">
                  {profile?.full_name?.split(" ")[0] || "Account"}
                </span>
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4 text-gold-300" />
                <span>Sign In</span>
              </>
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((o) => !o)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sage-200 bg-cream-100 text-forest-800 md:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Mobile Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-sage-200/70 bg-cream-50 px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-xl px-4 py-3 text-base font-medium transition ${
                    active
                      ? "bg-sage-100 text-forest-800"
                      : "text-neutral-ink hover:bg-cream-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex flex-col gap-2 border-t border-sage-200/70 pt-3">
            <button
              type="button"
              onClick={openAccount}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-forest-800 px-4 py-3 text-sm font-semibold text-cream-50"
            >
              {userId ? (
                <>
                  <User className="h-4 w-4 text-gold-300" />
                  <span>{profile?.full_name || "My Account & Orders"}</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4 text-gold-300" />
                  <span>Sign In with Google</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
