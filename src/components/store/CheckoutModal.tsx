"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  MapPin,
  Calendar,
  Clock,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { createCustomerBrowserClient } from "@/lib/supabase/client";
import { useStore } from "@/components/store/StoreContext";
import {
  formatINR,
  getActivePickupSlots,
  getKolkataDateInfo,
  isBakeryOpenOnDate,
  isDateAllowedForProduct,
} from "@/lib/utils/format";
import type { FulfillmentType, Order } from "@/types/database";

function generateUuidV4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function CheckoutModal() {
  const router = useRouter();
  const {
    businessSettings,
    userId,
    userEmail,
    profile,
    cartItems,
    subtotal,
    isCheckoutOpen,
    setIsCheckoutOpen,
    clearCart,
    syncCartToDatabase,
    setActivePaymentOrder,
    showToast,
  } = useStore();

  const kolkataToday = useMemo(() => getKolkataDateInfo().dateStr, []);
  const activePickupSlots = useMemo(
    () => getActivePickupSlots(businessSettings.pickup_slots),
    [businessSettings.pickup_slots]
  );

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>("pickup");
  const [pickupDate, setPickupDate] = useState(kolkataToday);
  const [pickupSlot, setPickupSlot] = useState("");
  const [customerNote, setCustomerNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  useEffect(() => {
    if (isCheckoutOpen) {
      setCustomerName(profile?.full_name || "");
      setCustomerPhone(profile?.phone || "");
      setCustomerEmail(profile?.email || userEmail || "");
      setFulfillmentType("pickup");
      setPickupDate(getKolkataDateInfo().dateStr);
      setPickupSlot(activePickupSlots[0]?.label ?? "");
      setFormError(null);
      setIdempotencyKey(generateUuidV4());
    }
  }, [activePickupSlots, isCheckoutOpen, profile, userEmail]);

  if (!isCheckoutOpen) return null;

  const deliveryEnabled = businessSettings.delivery_enabled;
  const bakeryOpenForPickup = isBakeryOpenOnDate(
    businessSettings.opening_days,
    pickupDate
  );

  const restrictedCartItems = cartItems.filter(
    (item) =>
      item.availability_days &&
      item.availability_days.length > 0 &&
      item.availability_days.length < 7 &&
      !isDateAllowedForProduct(item.availability_days, pickupDate)
  );

  const pickupSlotsUnavailable =
    fulfillmentType === "pickup" && activePickupSlots.length === 0;

  const handleSelectDelivery = () => {
    setIsCheckoutOpen(false);
    router.push("/delivery");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    if (!userId) {
      setFormError("Please sign in with Google before submitting an order.");
      return;
    }

    if (cartItems.length === 0) {
      setFormError("Your cart is empty.");
      return;
    }

    if (customerName.trim().length < 2) {
      setFormError("Please enter your full name.");
      return;
    }

    const phoneDigits = customerPhone.replace(/[^0-9]/g, "");
    if (phoneDigits.length < 10) {
      setFormError("Please enter a valid 10-digit contact number.");
      return;
    }

    if (fulfillmentType === "pickup") {
      if (activePickupSlots.length === 0 || !pickupSlot) {
        setFormError(
          "Pickup time slots will be announced shortly. Orders cannot be placed until slots are configured."
        );
        return;
      }
      if (!bakeryOpenForPickup) {
        setFormError("Tasty Treats is closed on the selected pickup date.");
        return;
      }
      if (restrictedCartItems.length > 0) {
        setFormError(
          `${restrictedCartItems
            .map((i) => i.name)
            .join(", ")} can only be scheduled for pickup on Tuesday or Wednesday.`
        );
        return;
      }
    }

    if (fulfillmentType === "delivery") {
      setIsCheckoutOpen(false);
      router.push("/delivery");
      return;
    }

    const supabase = createCustomerBrowserClient();
    if (!supabase) {
      setFormError("Database connection is not configured.");
      return;
    }

    setSubmitting(true);

    // Ensure cart_items in PostgreSQL are synced before calling create_order
    const synced = await syncCartToDatabase();
    if (!synced) {
      setSubmitting(false);
      setFormError("Could not sync your cart items to the server. Please try again.");
      return;
    }

    // Also persist customer phone on profile if missing
    if (!profile?.phone && customerPhone.trim()) {
      await supabase
        .from("profiles")
        .update({ phone: customerPhone.trim() })
        .eq("id", userId);
    }

    const { data, error } = await supabase.rpc("create_order", {
      p_customer_name: customerName.trim(),
      p_customer_phone: customerPhone.trim(),
      p_fulfillment_type: "pickup",
      p_pickup_date: pickupDate,
      p_pickup_slot: pickupSlot,
      p_delivery_address: null,
      p_delivery_latitude: null,
      p_delivery_longitude: null,
      p_customer_note: customerNote.trim() || null,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      setSubmitting(false);
      setFormError(error.message || "Could not create your order. Please verify details.");
      return;
    }

    // Handle string UUID, { id }, { order_id }, or array return shapes from RPC
    const firstRow = Array.isArray(data) ? data[0] : data;
    const createdOrderId =
      typeof firstRow === "string"
        ? firstRow
        : ((firstRow as { order_id?: string; id?: string } | null)?.order_id ??
          (firstRow as { id?: string } | null)?.id ??
          null);

    let fullOrder: Order | null = null;

    if (createdOrderId) {
      const { data: orderData } = await supabase
        .from("orders")
        .select("*, order_items (*)")
        .eq("id", createdOrderId)
        .single();
      fullOrder = (orderData as Order) ?? null;
    } else {
      const { data: orderData } = await supabase
        .from("orders")
        .select("*, order_items (*)")
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();
      fullOrder = (orderData as Order) ?? null;
    }

    await clearCart();
    setSubmitting(false);
    setIsCheckoutOpen(false);

    if (fullOrder) {
      setActivePaymentOrder(fullOrder);
    } else {
      showToast("success", "Order created! Please complete UPI payment from your Order History.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
    >
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-sage-200 bg-cream-50 shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-sage-200/70 bg-cream-50/95 px-6 py-4 backdrop-blur-sm">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-forest-800">
              Checkout
            </h2>
            <p className="text-xs text-neutral-muted">
              All prices are revalidated from our live kitchen menu.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCheckoutOpen(false)}
            className="rounded-full p-2 text-neutral-muted transition hover:bg-cream-200 hover:text-forest-800"
            aria-label="Close checkout"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {formError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          {/* Customer Details */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="checkout-name"
                className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
              >
                Customer Name *
              </label>
              <input
                id="checkout-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="checkout-phone"
                className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
              >
                Contact Number *
              </label>
              <input
                id="checkout-phone"
                type="tel"
                required
                placeholder="94484 90811"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="checkout-email"
                className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
              >
                Email *
              </label>
              <input
                id="checkout-email"
                type="email"
                required
                readOnly={Boolean(userEmail)}
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
              />
            </div>
          </div>

          {/* Fulfillment Preference */}
          <div>
            <span className="block text-xs font-semibold tracking-wide text-forest-800 uppercase">
              Fulfillment Method
            </span>

            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setFulfillmentType("pickup")}
                className={`flex flex-col items-start gap-1 rounded-xl border px-4 py-3 text-left transition ${
                  fulfillmentType === "pickup"
                    ? "border-forest-800 bg-forest-800 text-cream-50"
                    : "border-sage-200 bg-white text-forest-800 hover:bg-sage-50"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Clock className="h-4 w-4 text-gold-300" />
                  <span>Pickup</span>
                </span>
                <span
                  className={`text-[11px] ${
                    fulfillmentType === "pickup"
                      ? "text-cream-200/80"
                      : "text-neutral-muted"
                  }`}
                >
                  Customer collects the order
                </span>
              </button>

              {deliveryEnabled && (
                <button
                  type="button"
                  onClick={handleSelectDelivery}
                  className="flex flex-col items-start gap-1 rounded-xl border border-sage-200 bg-white px-4 py-3 text-left text-forest-800 transition hover:border-forest-800 hover:bg-sage-50"
                >
                  <span className="flex w-full items-center justify-between text-sm font-semibold">
                    <span className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-gold-600" />
                      <span>Delivery</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-sage-600" />
                  </span>
                  <span className="text-[11px] text-neutral-muted">
                    Order is delivered to your address
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Pickup Scheduling */}
          {fulfillmentType === "pickup" && (
            <div className="space-y-4 rounded-2xl border border-sage-200/80 bg-cream-100/70 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pickup-date"
                    className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-forest-800 uppercase"
                  >
                    <Calendar className="h-3.5 w-3.5 text-sage-600" />
                    <span>Pickup Date *</span>
                  </label>
                  <input
                    id="pickup-date"
                    type="date"
                    required
                    min={kolkataToday}
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                  />
                  {!bakeryOpenForPickup && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      Closed on the selected day.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="pickup-slot"
                    className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-forest-800 uppercase"
                  >
                    <Clock className="h-3.5 w-3.5 text-sage-600" />
                    <span>Pickup Time Slot *</span>
                  </label>
                  {activePickupSlots.length > 0 ? (
                    <select
                      id="pickup-slot"
                      required
                      value={pickupSlot}
                      onChange={(e) => setPickupSlot(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                    >
                      {activePickupSlots.map((slot) => (
                        <option key={slot.id} value={slot.label}>
                          {slot.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                      Pickup time slots will be announced shortly.
                    </div>
                  )}
                </div>
              </div>

              {restrictedCartItems.length > 0 && (
                <p className="text-xs font-medium text-amber-800">
                  Note: {restrictedCartItems.map((i) => i.name).join(", ")} is only
                  available for Tuesday or Wednesday pickup.
                </p>
              )}
            </div>
          )}

          {/* Notes */}
          <div>
            <label
              htmlFor="order-notes"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Additional Order Notes (Optional)
            </label>
            <textarea
              id="order-notes"
              rows={2}
              placeholder="Allergies, packaging preferences, or pickup note..."
              value={customerNote}
              onChange={(e) => setCustomerNote(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          {/* Summary */}
          <div className="rounded-2xl border border-sage-200/80 bg-white p-4">
            <h3 className="font-serif text-lg font-semibold text-forest-800">
              Order Summary
            </h3>
            <ul className="mt-2.5 space-y-1.5 text-xs">
              {cartItems.map((item) => (
                <li
                  key={item.product_id}
                  className="flex justify-between text-neutral-ink"
                >
                  <span>
                    {item.name} × {item.quantity}
                  </span>
                  <span className="font-semibold">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-sage-200/70 pt-3 text-base font-bold text-forest-800">
              <span>Amount Payable (UPI)</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-neutral-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-sage-600" />
              <span>
                Next step: Scan our UPI QR code. Orders are confirmed after manual
                owner verification.
              </span>
            </p>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setIsCheckoutOpen(false)}
              className="rounded-full border border-sage-200 px-6 py-3 text-sm font-semibold text-forest-800 hover:bg-cream-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                submitting ||
                pickupSlotsUnavailable ||
                !bakeryOpenForPickup ||
                restrictedCartItems.length > 0
              }
              className="bakery-btn-primary inline-flex items-center justify-center gap-2 rounded-full px-8 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {submitting ? "Creating Order..." : "Place Order & View UPI QR"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
