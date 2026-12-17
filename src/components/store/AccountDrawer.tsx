"use client";

import { useCallback, useEffect, useState } from "react";
import {
  X,
  User,
  Package,
  LogOut,
  LogIn,
  QrCode,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { createCustomerBrowserClient } from "@/lib/supabase/client";
import { useStore } from "@/components/store/StoreContext";
import {
  formatDeliveryAddressLine,
  formatDeliveryStatusLabel,
  formatINR,
  formatOrderDateIST,
  formatOrderNumber,
  formatOrderStatusLabel,
  formatPaymentStatusLabel,
  formatShortDateIST,
  resolveDeliveryAddress,
  resolveOrderDeliveryStatus,
} from "@/lib/utils/format";
import type { Order, OrderStatus } from "@/types/database";

const CONFIRMED_STATUSES = new Set<OrderStatus>([
  "confirmed",
  "preparing",
  "ready",
  "completed",
]);

function statusBadgeClass(status: OrderStatus | string) {
  switch (status) {
    case "confirmed":
    case "completed":
      return "bg-sage-100 text-forest-800 border-sage-200";
    case "preparing":
    case "ready":
      return "bg-gold-100 text-gold-600 border-gold-300";
    case "cancelled":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-amber-50 text-amber-800 border-amber-200";
  }
}

export function AccountDrawer() {
  const {
    userId,
    userEmail,
    profile,
    authLoading,
    isAccountOpen,
    setIsAccountOpen,
    accountTab,
    setAccountTab,
    signInWithGoogle,
    signOut,
    refreshProfile,
    setActivePaymentOrder,
    showToast,
  } = useStore();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
    }
  }, [profile]);

  const fetchMyOrders = useCallback(async () => {
    if (!userId) return;
    const supabase = createCustomerBrowserClient();
    if (!supabase) return;

    setLoadingOrders(true);
    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        id,
        order_number,
        user_id,
        customer_name,
        customer_phone,
        fulfillment_type,
        pickup_date,
        pickup_slot,
        delivery_address,
        delivery_address_details,
        delivery_latitude,
        delivery_longitude,
        delivery_instructions,
        delivery_status,
        customer_note,
        subtotal,
        delivery_fee,
        total_amount,
        payment_method,
        payment_status,
        payment_reference,
        status,
        created_at,
        updated_at,
        order_items (
          id,
          order_id,
          product_id,
          product_name_snapshot,
          unit_price_snapshot,
          quantity,
          line_total
        ),
        order_status_history (
          id,
          order_id,
          status,
          note,
          created_at
        )
      `
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      showToast("error", "Unable to load your orders right now.");
    } else {
      setOrders((data as Order[]) ?? []);
    }
    setLoadingOrders(false);
  }, [showToast, userId]);

  useEffect(() => {
    if (isAccountOpen && userId && accountTab === "orders") {
      void fetchMyOrders();
    }
  }, [accountTab, fetchMyOrders, isAccountOpen, userId]);

  if (!isAccountOpen) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    const supabase = createCustomerBrowserClient();
    if (!supabase) return;

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      showToast("error", "Please enter your full name.");
      return;
    }

    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: trimmedName,
        phone: phone.trim() || null,
      })
      .eq("id", userId);

    setSavingProfile(false);
    if (error) {
      showToast("error", error.message || "Failed to update profile.");
      return;
    }

    await refreshProfile();
    showToast("success", "Profile updated.");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-forest-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Customer Account"
    >
      <div
        className="fixed inset-0"
        onClick={() => setIsAccountOpen(false)}
        aria-hidden="true"
      />

      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-cream-50 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-sage-200/70 px-6 py-4">
          <h2 className="font-serif text-2xl font-semibold text-forest-800">
            {userId ? "My Account" : "Customer Sign In"}
          </h2>
          <button
            type="button"
            onClick={() => setIsAccountOpen(false)}
            className="rounded-full p-2 text-neutral-muted transition hover:bg-cream-200 hover:text-forest-800"
            aria-label="Close account drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {!userId ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 py-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-sage-200 bg-sage-50 text-forest-800">
              <User className="h-7 w-7" />
            </div>
            <h3 className="mt-5 font-serif text-2xl font-semibold text-forest-800">
              Welcome to Tasty Treats
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-neutral-muted">
              Sign in securely with your Google account to save your profile,
              place pickup orders, and track order confirmations.
            </p>

            <button
              type="button"
              disabled={authLoading}
              onClick={() => signInWithGoogle("/menu")}
              className="bakery-btn-primary mt-6 inline-flex items-center gap-2.5 rounded-full px-6 py-3.5 text-sm font-semibold disabled:opacity-60"
            >
              {authLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4 text-gold-300" />
              )}
              <span>Continue with Google</span>
            </button>
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex border-b border-sage-200/70 px-6">
              <button
                type="button"
                onClick={() => setAccountTab("profile")}
                className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                  accountTab === "profile"
                    ? "border-gold-500 text-forest-800"
                    : "border-transparent text-neutral-muted hover:text-forest-800"
                }`}
              >
                <User className="h-4 w-4" />
                <span>Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setAccountTab("orders")}
                className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${
                  accountTab === "orders"
                    ? "border-gold-500 text-forest-800"
                    : "border-transparent text-neutral-muted hover:text-forest-800"
                }`}
              >
                <Package className="h-4 w-4" />
                <span>Order History</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6">
              {accountTab === "profile" ? (
                <form onSubmit={handleSaveProfile} className="space-y-5">
                  <div className="rounded-2xl border border-sage-200/70 bg-cream-100/80 p-4 text-xs text-neutral-muted">
                    <p>
                      <span className="font-semibold text-forest-800">
                        Signed in as:
                      </span>{" "}
                      {profile?.email || userEmail}
                    </p>
                    {profile?.created_at && (
                      <p className="mt-1">
                        <span className="font-semibold text-forest-800">
                          Member since:
                        </span>{" "}
                        {formatOrderDateIST(profile.created_at)}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-full-name"
                      className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                    >
                      Full Name
                    </label>
                    <input
                      id="profile-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm text-neutral-ink focus:border-forest-800 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-email"
                      className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                    >
                      Email Address
                    </label>
                    <input
                      id="profile-email"
                      type="email"
                      readOnly
                      value={profile?.email || userEmail || ""}
                      className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-sage-200/70 bg-cream-200/60 px-4 py-2.5 text-sm text-neutral-muted"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-phone"
                      className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                    >
                      Phone Number
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      placeholder="10-digit mobile number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm text-neutral-ink focus:border-forest-800 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="bakery-btn-primary flex-1 rounded-full px-5 py-3 text-sm font-semibold disabled:opacity-60"
                    >
                      {savingProfile ? "Saving..." : "Save Profile"}
                    </button>

                    <button
                      type="button"
                      onClick={() => signOut()}
                      className="inline-flex items-center gap-2 rounded-full border border-sage-200 bg-cream-100 px-5 py-3 text-sm font-semibold text-forest-800 transition hover:bg-cream-200"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-neutral-muted">
                      Your recent pickup &amp; bakery orders
                    </p>
                    <button
                      type="button"
                      onClick={() => void fetchMyOrders()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-cream-100 px-3 py-1.5 text-xs font-semibold text-forest-800 hover:bg-sage-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${loadingOrders ? "animate-spin" : ""}`}
                      />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {loadingOrders ? (
                    <div className="flex items-center justify-center py-12 text-neutral-muted">
                      <Loader2 className="h-6 w-6 animate-spin" />
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="rounded-2xl border border-sage-200/70 bg-cream-100/70 p-8 text-center">
                      <Package className="mx-auto h-8 w-8 text-sage-500" />
                      <p className="mt-3 font-serif text-xl font-semibold text-forest-800">
                        No orders yet
                      </p>
                      <p className="mt-1 text-xs text-neutral-muted">
                        When you place an order from the menu, it will appear here.
                      </p>
                    </div>
                  ) : (
                    orders.map((order) => {
                      const isConfirmed = CONFIRMED_STATUSES.has(order.status);
                      const needsPaymentAction =
                        order.payment_status === "pending" ||
                        order.payment_status === "verification_submitted";
                      const cancelHistory = (order.order_status_history ?? []).find(
                        (h) => h.new_status === "cancelled" && h.note
                      );

                      return (
                        <div
                          key={order.id}
                          className="rounded-2xl border border-sage-200/80 bg-white p-4 shadow-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold tracking-wide text-forest-800">
                                Order {formatOrderNumber(order.order_number)}
                              </p>
                              <p className="text-[11px] text-neutral-muted">
                                {formatOrderDateIST(order.created_at)}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                                order.status
                              )}`}
                            >
                              {formatOrderStatusLabel(order.status)}
                            </span>
                          </div>

                          {isConfirmed && (
                            <div className="mt-3 flex items-start gap-2 rounded-xl border border-sage-200 bg-sage-50 p-3 text-xs text-forest-800">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage-600" />
                              <p className="font-medium">
                                Your order has been successfully confirmed! Thank
                                you for choosing Tasty Treats.
                              </p>
                            </div>
                          )}

                          {order.status === "cancelled" && cancelHistory?.note && (
                            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                              <span className="font-semibold">Cancelled:</span>{" "}
                              {cancelHistory.note}
                            </div>
                          )}

                          {/* Line Items */}
                          <ul className="mt-3 space-y-1.5 border-t border-sage-200/60 pt-3 text-xs">
                            {(order.order_items ?? []).map((item) => (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="text-neutral-ink">
                                  {item.product_name} × {item.quantity} (
                                  {formatINR(item.unit_price)})
                                </span>
                                <span className="font-semibold text-forest-800">
                                  {formatINR(item.line_total)}
                                </span>
                              </li>
                            ))}
                          </ul>

                          {/* Schedule & Totals */}
                          <div className="mt-3 space-y-1 border-t border-sage-200/60 pt-3 text-xs">
                            {order.fulfillment_type === "pickup" &&
                              order.pickup_date && (
                                <p className="flex items-center gap-1.5 text-neutral-muted">
                                  <Clock className="h-3.5 w-3.5 text-sage-600" />
                                  <span>
                                    Pickup: {formatShortDateIST(order.pickup_date)} ·{" "}
                                    {order.pickup_slot}
                                  </span>
                                </p>
                              )}
                            {order.fulfillment_type === "delivery" && (() => {
                              const parsedAddr = resolveDeliveryAddress(order);
                              const deliveryStage =
                                resolveOrderDeliveryStatus(order);
                              return (
                                <div className="space-y-1 rounded-xl bg-cream-100/70 p-2.5 text-neutral-muted">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold text-forest-800">
                                      Home Delivery
                                    </span>
                                    <span className="rounded-full bg-sage-100 px-2 py-0.5 text-[10px] font-semibold text-forest-800">
                                      {formatDeliveryStatusLabel(deliveryStage)}
                                    </span>
                                  </div>
                                  <p className="text-neutral-ink">
                                    {formatDeliveryAddressLine(parsedAddr)}
                                  </p>
                                  {(order.delivery_instructions ||
                                    order.customer_note) && (
                                    <p>
                                      Instructions:{" "}
                                      {order.delivery_instructions ||
                                        order.customer_note}
                                    </p>
                                  )}
                                  {order.delivery_latitude !== null &&
                                    order.delivery_longitude !== null && (
                                      <p className="text-[11px] text-sage-600">
                                        Pinned location:{" "}
                                        {Number(order.delivery_latitude).toFixed(
                                          4
                                        )}
                                        ,{" "}
                                        {Number(order.delivery_longitude).toFixed(
                                          4
                                        )}
                                      </p>
                                    )}
                                </div>
                              );
                            })()}
                            <div className="flex items-center justify-between pt-1">
                              <span className="text-neutral-muted">
                                Payment:{" "}
                                <strong className="text-forest-800">
                                  {formatPaymentStatusLabel(order.payment_status)}
                                </strong>
                              </span>
                              <span className="text-sm font-bold text-forest-800">
                                Total: {formatINR(order.total_amount)}
                              </span>
                            </div>
                          </div>

                          {needsPaymentAction && order.status !== "cancelled" && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsAccountOpen(false);
                                setActivePaymentOrder(order);
                              }}
                              className="bakery-btn-gold mt-3 flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"
                            >
                              <QrCode className="h-4 w-4" />
                              <span>
                                {order.payment_reference
                                  ? "View UPI QR / Update Reference"
                                  : "Pay via UPI QR & Submit Reference"}
                              </span>
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
