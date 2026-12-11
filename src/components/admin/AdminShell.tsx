"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  ShoppingBag,
  IndianRupee,
  Cake,
  Settings,
  LogOut,
  Menu,
  X,
  Bell,
  ExternalLink,
  ChevronRight,
} from "lucide-react";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { createAdminBrowserClient } from "@/lib/supabase/client";

interface AdminShellProps {
  children: React.ReactNode;
  adminEmail: string;
  adminName: string;
  logoUrl: string | null;
  pendingPaymentsCount: number;
  newEnquiriesCount: number;
}

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/products", label: "Products & Prices", icon: IndianRupee },
  { href: "/admin/enquiries", label: "Customized Enquiries", icon: Cake },
  { href: "/admin/settings", label: "Business Settings", icon: Settings },
];

const PAGE_TITLES: Record<string, string> = {
  "/admin": "Dashboard Overview",
  "/admin/orders": "Order Management",
  "/admin/products": "Products & Prices",
  "/admin/enquiries": "Customized Cake Enquiries",
  "/admin/settings": "Business Settings",
};

export function AdminShell({
  children,
  adminEmail,
  adminName,
  logoUrl,
  pendingPaymentsCount,
  newEnquiriesCount,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const pageTitle = PAGE_TITLES[pathname] ?? "Admin Dashboard";
  const totalNotifications = pendingPaymentsCount + newEnquiriesCount;

  const handleLogout = async () => {
    const supabase = createAdminBrowserClient();
    if (supabase) {
      // Explicitly sign out locally so customer session in `tt-customer-auth` stays intact
      await supabase.auth.signOut({ scope: "local" });
    }
    router.replace("/admin/login");
  };

  const SidebarNavContent = () => (
    <div className="flex h-full flex-col justify-between bg-forest-900 px-4 py-6 text-cream-100">
      <div>
        <div className="px-2 pb-6 border-b border-cream-50/10">
          <BrandLogo logoUrl={logoUrl} size="sm" inverted />
        </div>

        <nav aria-label="Admin navigation" className="mt-6 space-y-1.5">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileDrawerOpen(false)}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-sage-600/35 text-cream-50 ring-1 ring-gold-300/40"
                    : "text-cream-200/80 hover:bg-cream-50/10 hover:text-cream-50"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-gold-300" : "text-cream-200/70"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.href === "/admin/orders" && pendingPaymentsCount > 0 && (
                  <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[11px] font-bold text-white">
                    {pendingPaymentsCount}
                  </span>
                )}
                {item.href === "/admin/enquiries" && newEnquiriesCount > 0 && (
                  <span className="rounded-full bg-sage-500 px-2 py-0.5 text-[11px] font-bold text-white">
                    {newEnquiriesCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-cream-50/10 pt-4">
        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium text-cream-200/80 transition hover:bg-cream-50/10 hover:text-cream-50"
        >
          <span>View Customer Storefront</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-200 transition hover:bg-red-500/15 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-cream-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarNavContent />
        </div>
      </aside>

      {/* Mobile Collapsible Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-forest-900/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 h-full w-72 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="absolute top-4 right-4 rounded-full p-1.5 text-cream-200 hover:bg-cream-50/10"
              aria-label="Close navigation drawer"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarNavContent />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-sage-200/80 bg-white/95 px-4 py-3.5 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-sage-200 bg-cream-50 text-forest-800 lg:hidden"
                aria-label="Open admin menu"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div>
                <div className="flex items-center gap-1.5 text-xs text-neutral-muted">
                  <span>Admin</span>
                  <ChevronRight className="h-3 w-3" />
                  <span className="font-medium text-forest-800">{pageTitle}</span>
                </div>
                <h1 className="font-serif text-xl font-bold text-forest-800 sm:text-2xl">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Notifications */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-sage-200 bg-cream-50 text-forest-800 transition hover:bg-sage-50"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {totalNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-white">
                      {totalNotifications}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-sage-200 bg-white p-4 shadow-xl">
                    <p className="text-xs font-bold tracking-wider text-forest-800 uppercase">
                      Action Queue
                    </p>
                    <div className="mt-3 space-y-2 text-xs">
                      <Link
                        href="/admin/orders"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5 text-amber-900 hover:bg-amber-100"
                      >
                        <span>Pending Payment Verifications</span>
                        <strong className="rounded-full bg-amber-200 px-2 py-0.5">
                          {pendingPaymentsCount}
                        </strong>
                      </Link>
                      <Link
                        href="/admin/enquiries"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-center justify-between rounded-xl bg-sage-50 px-3 py-2.5 text-forest-800 hover:bg-sage-100"
                      >
                        <span>New Cake Enquiries</span>
                        <strong className="rounded-full bg-sage-200 px-2 py-0.5">
                          {newEnquiriesCount}
                        </strong>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Admin Profile */}
              <div className="hidden items-center gap-2.5 rounded-full border border-sage-200 bg-cream-50 py-1.5 pr-4 pl-2 sm:flex">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-forest-800 text-xs font-bold text-gold-300">
                  {adminName.charAt(0).toUpperCase()}
                </div>
                <div className="leading-tight">
                  <p className="text-xs font-semibold text-forest-800">
                    {adminName}
                  </p>
                  <p className="text-[10px] text-neutral-muted">{adminEmail}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                title="Logout"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-sage-200 bg-cream-50 text-forest-800 transition hover:bg-red-50 hover:text-red-700"
                aria-label="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
