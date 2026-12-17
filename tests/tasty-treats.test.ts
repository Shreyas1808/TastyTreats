import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createBrowserClient } from "@supabase/ssr";
import {
  formatINR,
  formatOrderNumber,
  formatOrderStatusLabel,
  formatPaymentStatusLabel,
  formatEnquiryStatusLabel,
  getActivePickupSlots,
  getKolkataDateInfo,
  isBakeryOpenOnDate,
  isDateAllowedForProduct,
  isProductAvailableInKolkata,
  buildOpeningHoursFromSettings,
  DEFAULT_BUSINESS_SETTINGS,
  parseDeliveryAddress,
  resolveDeliveryAddress,
  formatDeliveryAddressLine,
  formatDeliveryStatusLabel,
  buildGoogleMapsPinHref,
  resolveOrderDeliveryStatus,
  DELIVERY_STATUS_STAGES,
} from "../src/lib/utils/format.ts";
import { getMenuImagePath } from "../src/lib/utils/menu-images.ts";
import {
  CANONICAL_SITE_URL,
  DISALLOWED_CRAWL_PATHS,
  buildSitemapEntries,
} from "../src/lib/seo.ts";

test("formatINR formats Indian Rupees cleanly without trailing .00", () => {
  assert.equal(formatINR(160), "₹160");
  assert.equal(formatINR(1200), "₹1,200");
  assert.equal(formatINR(45.5), "₹45.50");
});

test("Sourdough Bread availability in Asia/Kolkata is strictly Tuesday & Wednesday", () => {
  const sourdough = { is_available: true, availability_days: [2, 3] };
  const cinnamonRoll = {
    is_available: true,
    availability_days: [0, 1, 2, 3, 4, 5, 6],
  };

  const expectedByIsoDay = [
    { utc: "2026-12-07T06:30:00Z", day: "Monday", sourdoughAvail: false },
    { utc: "2026-12-08T06:30:00Z", day: "Tuesday", sourdoughAvail: true },
    { utc: "2026-12-09T06:30:00Z", day: "Wednesday", sourdoughAvail: true },
    { utc: "2026-12-10T06:30:00Z", day: "Thursday", sourdoughAvail: false },
    { utc: "2026-12-11T06:30:00Z", day: "Friday", sourdoughAvail: false },
    { utc: "2026-12-12T06:30:00Z", day: "Saturday", sourdoughAvail: false },
    { utc: "2026-12-13T06:30:00Z", day: "Sunday", sourdoughAvail: false },
  ];

  for (const row of expectedByIsoDay) {
    const dt = new Date(row.utc);
    const info = getKolkataDateInfo(dt);
    assert.equal(info.dayName, row.day);

    const sdRes = isProductAvailableInKolkata(sourdough, dt);
    assert.equal(sdRes.available, row.sourdoughAvail);
    assert.equal(sdRes.reason, "Available Tuesday & Wednesday");

    const crRes = isProductAvailableInKolkata(cinnamonRoll, dt);
    assert.equal(crRes.available, true);
    assert.equal(crRes.reason, null);
  }
});

test("Asia/Kolkata timezone boundary handles late-night UTC rollover into Tuesday IST", () => {
  // 2026-12-07 20:00 UTC is 2026-12-08 01:30 IST (Tuesday in Shivamogga)
  const lateUtcMonday = new Date("2026-12-07T20:00:00Z");
  const info = getKolkataDateInfo(lateUtcMonday);
  assert.equal(info.dayName, "Tuesday");
  assert.equal(info.dateStr, "2026-12-08");
  assert.equal(
    isProductAvailableInKolkata(
      { is_available: true, availability_days: [2, 3] },
      lateUtcMonday
    ).available,
    true
  );
});

test("Pickup slot normalization, opening hours, and date restriction helpers", () => {
  assert.deepEqual(getActivePickupSlots([]), []);
  assert.deepEqual(
    getActivePickupSlots([
      { id: "s1", label: "10:30 AM – 12:30 PM", is_active: true },
      { id: "s2", label: "2:00 PM – 4:00 PM", is_active: false },
      { id: "s3", label: "4:30 PM – 6:00 PM", is_active: true },
    ]).map((s) => s.label),
    ["10:30 AM – 12:30 PM", "4:30 PM – 6:00 PM"]
  );

  assert.equal(isDateAllowedForProduct([2, 3], "2026-12-08"), true);
  assert.equal(isDateAllowedForProduct([2, 3], "2026-12-10"), false);
  assert.equal(
    isBakeryOpenOnDate(DEFAULT_BUSINESS_SETTINGS.opening_days, "2026-12-13"),
    true
  );

  const schedule = buildOpeningHoursFromSettings(DEFAULT_BUSINESS_SETTINGS);
  assert.equal(schedule.length, 7);
  assert.equal(schedule[0].label, "Monday");
  assert.equal(schedule[0].open, "10 AM");
  assert.equal(schedule[0].close, "6 PM");
});

test("Status and order number label formatters match live database enums", () => {
  assert.equal(formatOrderNumber(101), "#101");
  assert.equal(formatOrderStatusLabel("pending_payment"), "Payment Pending");
  assert.equal(
    formatOrderStatusLabel("payment_verification_required"),
    "Payment Verification Required"
  );
  assert.equal(formatOrderStatusLabel("ready"), "Ready for Pickup");
  assert.equal(
    formatPaymentStatusLabel("verification_submitted"),
    "Verification Submitted"
  );
  assert.equal(formatEnquiryStatusLabel("new"), "New");
});

test("Delivery address resolver, Google Maps coordinate URL, and 5-stage status resolver", () => {
  const details = {
    full_name: "Mythri",
    mobile_number: "9448490811",
    house_flat: "#42",
    street_area: "Vidyanagar",
    landmark: "Near Park",
    city: "Shivamogga",
    pincode: "577201",
  };
  const parsed = parseDeliveryAddress(JSON.stringify(details));
  assert.equal(parsed?.house_flat, "#42");
  assert.equal(parsed?.landmark, "Near Park");
  assert.equal(parsed?.pincode, "577201");
  assert.equal(
    formatDeliveryAddressLine(parsed),
    "#42, Vidyanagar, Near Park, Shivamogga, PIN 577201"
  );

  assert.equal(
    buildGoogleMapsPinHref(13.9299, 75.5681),
    "https://www.google.com/maps?q=13.9299%2C75.5681"
  );

  assert.deepEqual(DELIVERY_STATUS_STAGES, [
    "order_received",
    "preparing",
    "ready_for_dispatch",
    "out_for_delivery",
    "delivered",
  ]);
  assert.equal(formatDeliveryStatusLabel("ready_for_dispatch"), "Ready for Dispatch");

  const resolvedAddr = resolveDeliveryAddress({
    delivery_address: "Fallback text",
    delivery_address_details: details,
  });
  assert.equal(resolvedAddr?.city, "Shivamogga");

  assert.equal(
    resolveOrderDeliveryStatus({
      id: "1",
      order_number: 1,
      user_id: "u1",
      customer_name: "A",
      customer_phone: "9448490811",
      fulfillment_type: "delivery",
      pickup_date: null,
      pickup_slot: null,
      delivery_address: formatDeliveryAddressLine(details),
      delivery_address_details: details,
      delivery_latitude: 13.9299,
      delivery_longitude: 75.5681,
      delivery_instructions: "Ring bell",
      delivery_status: "ready_for_dispatch",
      customer_note: "Ring bell",
      subtotal: 160,
      delivery_fee: 0,
      total_amount: 160,
      payment_method: "upi",
      payment_status: "paid",
      payment_reference: null,
      payment_verified_by: null,
      payment_verified_at: null,
      status: "ready",
      idempotency_key: "k",
      created_at: "",
      updated_at: "",
      order_status_history: [],
    }),
    "ready_for_dispatch"
  );
});

test("Customer and Admin browser clients are distinct instances with separate cookie names", () => {
  const envSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/supabase/env.ts"),
    "utf8"
  );
  const clientSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/supabase/client.ts"),
    "utf8"
  );
  assert.ok(envSrc.includes('CUSTOMER_AUTH_COOKIE_NAME = "tt-customer-auth"'));
  assert.ok(envSrc.includes('ADMIN_AUTH_COOKIE_NAME = "tt-admin-auth"'));
  assert.ok(clientSrc.includes("export function createCustomerBrowserClient"));
  assert.ok(clientSrc.includes("export function createAdminBrowserClient"));
  assert.ok(clientSrc.includes("isSingleton: false"));

  const customer = createBrowserClient(
    "https://example.supabase.co",
    "sb_publishable_test_key",
    {
      isSingleton: false,
      cookieOptions: { name: "tt-customer-auth" },
    }
  );
  const admin = createBrowserClient(
    "https://example.supabase.co",
    "sb_publishable_test_key",
    {
      isSingleton: false,
      cookieOptions: { name: "tt-admin-auth" },
    }
  );

  assert.notEqual(customer, admin);
  assert.equal(
    (customer as unknown as { storageKey?: string }).storageKey,
    "tt-customer-auth"
  );
  assert.equal(
    (admin as unknown as { storageKey?: string }).storageKey,
    "tt-admin-auth"
  );
});

test("Admin login uses email/password & recovery only without Google OAuth or sign-up", () => {
  const adminLoginSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/admin/login/page.tsx"),
    "utf8"
  );
  assert.ok(adminLoginSrc.includes("createAdminBrowserClient"));
  assert.ok(adminLoginSrc.includes("signInWithPassword"));
  assert.ok(adminLoginSrc.includes("resetPasswordForEmail"));
  assert.ok(adminLoginSrc.includes('signOut({ scope: "local" })'));
  assert.ok(!adminLoginSrc.includes("signInWithOAuth"));
  assert.ok(!adminLoginSrc.includes("Sign In with Google"));
  assert.ok(!adminLoginSrc.includes("signUp("));
});

test("All 25 menu items resolve to existing optimized WebP files", () => {
  const expectedItems = [
    "Classic Tiramisu",
    "Berries Blast Tiramisu",
    "Lemon Meringue Tiramisu",
    "Cinnamon Roll",
    "Sourdough Bread",
    "Korean Bun",
    "Chocolate Berliner",
    "Lotus Biscoff Berliner",
    "Blueberry Berliner",
    "Nutella Cupcake",
    "Death By Chocolate Cupcake",
    "Lotus Biscoff Cupcake",
    "Blueberry Cupcake",
    "Butterscotch Cupcake",
    "Double Chocolate Brownie",
    "Brownie",
    "Almond Brownie",
    "Death By Chocolate Mini Cake",
    "Butterscotch Mini Cake",
    "Vanilla Mini Cake",
    "Lotus Biscoff Mini Cake",
    "Chocolate Truffle Mini Cake",
    "Plum Cake - 250g",
    "Plum Cake - 500g",
    "Plum Cake - 1kg",
  ];

  for (const name of expectedItems) {
    const imgPath = getMenuImagePath(name);
    assert.ok(imgPath, `Missing WebP path for ${name}`);
    assert.ok(imgPath.endsWith(".webp"), `Not WebP: ${imgPath}`);
    const fullPath = path.join(process.cwd(), "public", imgPath);
    assert.ok(fs.existsSync(fullPath), `Missing file on disk: ${fullPath}`);
    const header = fs.readFileSync(fullPath).subarray(0, 12);
    assert.equal(header.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(header.subarray(8, 12).toString("ascii"), "WEBP");
  }
});

test("Sitemap and robots config enforce canonical domain and exclude private routes", () => {
  assert.equal(CANONICAL_SITE_URL, "https://tastytreatssmg.in");

  const entries = buildSitemapEntries({}, new Date("2026-12-15T00:00:00Z"));
  const urls = entries.map((entry) => entry.url);

  assert.deepEqual(urls, [
    "https://tastytreatssmg.in/",
    "https://tastytreatssmg.in/menu",
    "https://tastytreatssmg.in/contact",
  ]);

  for (const excluded of DISALLOWED_CRAWL_PATHS) {
    assert.ok(
      !urls.some((u) => u.includes(excluded)),
      `Sitemap should not contain excluded path ${excluded}`
    );
  }

  assert.ok(DISALLOWED_CRAWL_PATHS.includes("/admin"));
  assert.ok(DISALLOWED_CRAWL_PATHS.includes("/api"));
  assert.ok(DISALLOWED_CRAWL_PATHS.includes("/auth"));
  assert.ok(DISALLOWED_CRAWL_PATHS.includes("/delivery"));

  const middlewareSrc = fs.readFileSync(
    path.join(process.cwd(), "src/middleware.ts"),
    "utf8"
  );
  assert.ok(middlewareSrc.includes("sitemap\\\\.xml"));
  assert.ok(middlewareSrc.includes("robots\\\\.txt"));
});

test("Performance optimizations preserve admin security and lazy overlay boundaries", () => {
  const overlaysSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/store/StoreOverlays.tsx"),
    "utf8"
  );
  assert.ok(overlaysSrc.includes("next/dynamic"));
  assert.ok(overlaysSrc.includes("CartDrawer"));
  assert.ok(overlaysSrc.includes("AccountDrawer"));
  assert.ok(overlaysSrc.includes("CheckoutModal"));
  assert.ok(overlaysSrc.includes("UpiPaymentModal"));

  const revalidateSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/admin/revalidate/route.ts"),
    "utf8"
  );
  assert.ok(revalidateSrc.includes("createAdminServerClient"));
  assert.ok(revalidateSrc.includes("DESIGNATED_ADMIN_EMAIL"));
  assert.ok(revalidateSrc.includes("revalidateTag"));

  const publicSrc = fs.readFileSync(
    path.join(process.cwd(), "src/lib/supabase/public.ts"),
    "utf8"
  );
  assert.ok(!publicSrc.includes("SUPABASE_SERVICE_ROLE_KEY"));
  assert.ok(!publicSrc.includes("cookies("));
});
