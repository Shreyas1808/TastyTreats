"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Eye,
  X,
  CheckCircle2,
  Phone,
  MapPin,
  Clock,
  ShieldCheck,
  Loader2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Truck,
  ExternalLink,
} from "lucide-react";
import { createAdminBrowserClient } from "@/lib/supabase/client";
import {
  buildGoogleMapsPinHref,
  buildTelHref,
  DELIVERY_STATUS_STAGES,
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
import type {
  DeliveryStatus,
  Order,
  OrderStatus,
  PaymentStatus,
} from "@/types/database";

interface AdminOrdersManagerProps {
  initialOrders: Order[];
}

const PAGE_SIZE = 10;

const PAYMENT_STATUSES: PaymentStatus[] = [
  "pending",
  "verification_submitted",
  "paid",
  "rejected",
];

const ORDER_STATUSES: OrderStatus[] = [
  "pending_payment",
  "payment_verification_required",
  "confirmed",
  "preparing",
  "ready",
  "completed",
  "cancelled",
];

export function AdminOrdersManager({ initialOrders }: AdminOrdersManagerProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>(initialOrders);

  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [fulfillmentFilter, setFulfillmentFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelPromptOpen, setCancelPromptOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [confirmVerifyOpen, setConfirmVerifyOpen] = useState(false);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      const orderNumStr = String(order.order_number);
      const matchesSearch =
        !q ||
        orderNumStr.includes(q) ||
        `#${orderNumStr}`.includes(q) ||
        order.customer_name.toLowerCase().includes(q) ||
        order.customer_phone.toLowerCase().includes(q);
      const matchesDate =
        !dateFilter ||
        order.created_at.startsWith(dateFilter) ||
        order.pickup_date === dateFilter;
      const matchesPayment =
        paymentFilter === "all" || order.payment_status === paymentFilter;
      const matchesStatus =
        statusFilter === "all" || order.status === statusFilter;
      const matchesFulfillment =
        fulfillmentFilter === "all" ||
        order.fulfillment_type === fulfillmentFilter;
      return (
        matchesSearch &&
        matchesDate &&
        matchesPayment &&
        matchesStatus &&
        matchesFulfillment
      );
    });
  }, [
    orders,
    searchTerm,
    dateFilter,
    paymentFilter,
    statusFilter,
    fulfillmentFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedOrders = filteredOrders.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const reloadSingleOrder = async (orderId: string) => {
    const supabase = createAdminBrowserClient();
    if (!supabase) return;
    const { data } = await supabase
      .from("orders")
      .select("*, order_items (*), order_status_history (*)")
      .eq("id", orderId)
      .single();

    if (data) {
      const updated = data as Order;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      setSelectedOrder(updated);
    }
    router.refresh();
  };

  const handleVerifyPayment = async () => {
    if (!selectedOrder || actionLoading) return;
    const supabase = createAdminBrowserClient();
    if (!supabase) return;

    setActionLoading(true);
    setActionError(null);
    const { error } = await supabase.rpc("admin_verify_payment_and_confirm", {
      p_order_id: selectedOrder.id,
      p_note: "Manual UPI payment verified by owner.",
    });
    setActionLoading(false);

    if (error) {
      setActionError(error.message);
      return;
    }

    setConfirmVerifyOpen(false);
    await reloadSingleOrder(selectedOrder.id);
  };

  const handleUpdateStatus = async (newStatus: OrderStatus, reason?: string) => {
    if (!selectedOrder || actionLoading) return;
    const supabase = createAdminBrowserClient();
    if (!supabase) return;

    setActionLoading(true);
    setActionError(null);
    const { error } = await supabase.rpc("admin_update_order_status", {
      p_order_id: selectedOrder.id,
      p_new_status: newStatus,
      p_reason: reason ?? null,
    });
    setActionLoading(false);

    if (error) {
      setActionError(error.message);
      return;
    }

    setCancelPromptOpen(false);
    setCancelReason("");
    await reloadSingleOrder(selectedOrder.id);
  };

  const handleUpdateDeliveryStage = async (stage: DeliveryStatus) => {
    if (!selectedOrder || actionLoading) return;
    const supabase = createAdminBrowserClient();
    if (!supabase) return;

    setActionLoading(true);
    setActionError(null);

    const { error } = await supabase.rpc("admin_update_delivery_status", {
      p_order_id: selectedOrder.id,
      p_new_delivery_status: stage,
    });
    setActionLoading(false);

    if (error) {
      setActionError(error.message || "Failed to update delivery status.");
      return;
    }

    await reloadSingleOrder(selectedOrder.id);
  };

  const selectedDeliveryAddr = selectedOrder
    ? resolveDeliveryAddress(selectedOrder)
    : null;
  const selectedDeliveryStage = selectedOrder
    ? resolveOrderDeliveryStatus(selectedOrder)
    : "order_received";

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="rounded-2xl border border-sage-200/80 bg-white p-5 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-neutral-muted" />
            <input
              type="search"
              placeholder="Search order # or customer..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-sage-200 bg-cream-50 py-2.5 pr-4 pl-10 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          <input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
          />

          <select
            aria-label="Filter by fulfillment type"
            value={fulfillmentFilter}
            onChange={(e) => {
              setFulfillmentFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
          >
            <option value="all">All Fulfilment Types</option>
            <option value="pickup">Pickup Orders</option>
            <option value="delivery">Delivery Orders</option>
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
          >
            <option value="all">All Payment Statuses</option>
            {PAYMENT_STATUSES.map((ps) => (
              <option key={ps} value={ps}>
                {formatPaymentStatusLabel(ps)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
          >
            <option value="all">All Order Statuses</option>
            {ORDER_STATUSES.map((os) => (
              <option key={os} value={os}>
                {formatOrderStatusLabel(os)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-2xl border border-sage-200/80 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-semibold tracking-wider text-forest-800 uppercase">
              <tr>
                <th className="px-4 py-3.5">Order ID</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Amount</th>
                <th className="px-4 py-3.5">Order Date</th>
                <th className="px-4 py-3.5">Payment</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Fulfilment</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-200/60">
              {pagedOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-sm text-neutral-muted"
                  >
                    No orders match your current filters.
                  </td>
                </tr>
              ) : (
                pagedOrders.map((order) => {
                  const isDelivery = order.fulfillment_type === "delivery";
                  const deliveryStage = isDelivery
                    ? resolveOrderDeliveryStatus(order)
                    : null;

                  return (
                    <tr key={order.id} className="hover:bg-cream-50/70">
                      <td className="px-4 py-3.5 font-semibold text-forest-800">
                        {formatOrderNumber(order.order_number)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-neutral-ink">
                          {order.customer_name}
                        </p>
                        <p className="text-xs text-neutral-muted">
                          {order.customer_phone}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-forest-800">
                        {formatINR(order.total_amount)}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-neutral-muted">
                        {formatOrderDateIST(order.created_at)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            order.payment_status === "paid"
                              ? "bg-sage-100 text-forest-800"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {formatPaymentStatusLabel(order.payment_status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full border border-sage-200 bg-cream-50 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800">
                          {isDelivery && order.status !== "cancelled"
                            ? formatDeliveryStatusLabel(deliveryStage)
                            : formatOrderStatusLabel(order.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-neutral-muted">
                        {!isDelivery ? (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-sage-50 px-2 py-0.5 text-[11px] font-semibold text-forest-800">
                              <Clock className="h-3 w-3 text-sage-600" />
                              Pickup
                            </span>
                            <p className="mt-1 font-medium text-forest-800">
                              {order.pickup_date
                                ? formatShortDateIST(order.pickup_date)
                                : "—"}
                            </p>
                            <p>{order.pickup_slot || "—"}</p>
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-0.5 text-[11px] font-semibold text-gold-600">
                              <Truck className="h-3 w-3" />
                              Delivery Order
                            </span>
                            <p className="mt-1 max-w-[180px] truncate text-[11px] text-neutral-muted">
                              {formatDeliveryAddressLine(
                                resolveDeliveryAddress(order)
                              )}
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActionError(null);
                            setConfirmVerifyOpen(false);
                            setCancelPromptOpen(false);
                            setSelectedOrder(order);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-white px-3 py-1.5 text-xs font-semibold text-forest-800 transition hover:bg-sage-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View Details</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-sage-200/70 px-4 py-3 text-xs text-neutral-muted">
          <span>
            Showing {pagedOrders.length} of {filteredOrders.length} orders
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-sage-200 p-1.5 disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-semibold text-forest-800">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-sage-200 p-1.5 disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Order Details Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-forest-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Order Details"
        >
          <div
            className="fixed inset-0"
            onClick={() => setSelectedOrder(null)}
            aria-hidden="true"
          />

          <aside className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-sage-200 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold text-gold-600 uppercase">
                    Order Details
                  </p>
                  {selectedOrder.fulfillment_type === "delivery" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2.5 py-0.5 text-[10px] font-bold text-gold-600 uppercase">
                      <Truck className="h-3 w-3" />
                      Delivery Order
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sage-100 px-2.5 py-0.5 text-[10px] font-bold text-forest-800 uppercase">
                      <Clock className="h-3 w-3" />
                      Pickup Order
                    </span>
                  )}
                </div>
                <h2 className="mt-0.5 font-serif text-2xl font-bold text-forest-800">
                  Order {formatOrderNumber(selectedOrder.order_number)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-full p-2 text-neutral-muted hover:bg-cream-100"
                aria-label="Close order details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6 text-sm">
              {actionError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {/* Customer Info */}
              <div className="rounded-2xl border border-sage-200/80 bg-cream-50 p-4">
                <h3 className="font-serif text-lg font-bold text-forest-800">
                  Customer Information
                </h3>
                <div className="mt-2 space-y-1 text-xs">
                  <p className="font-semibold text-neutral-ink">
                    {selectedOrder.customer_name}
                  </p>
                  <a
                    href={buildTelHref(selectedOrder.customer_phone)}
                    className="inline-flex items-center gap-1.5 font-semibold text-forest-800 underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    <span>{selectedOrder.customer_phone}</span>
                  </a>
                </div>
              </div>

              {/* Fulfillment Info */}
              {selectedOrder.fulfillment_type === "pickup" ? (
                <div className="rounded-2xl border border-sage-200/80 bg-cream-50 p-4 text-xs">
                  <h3 className="font-serif text-lg font-bold text-forest-800">
                    Pickup Schedule
                  </h3>
                  <div className="mt-2 flex items-center gap-2 text-neutral-ink">
                    <Clock className="h-4 w-4 text-sage-600" />
                    <span>
                      {selectedOrder.pickup_date
                        ? formatShortDateIST(selectedOrder.pickup_date)
                        : "—"}{" "}
                      · {selectedOrder.pickup_slot || "—"}
                    </span>
                  </div>
                  {selectedOrder.customer_note && (
                    <p className="mt-2 border-t border-sage-200/60 pt-2 text-neutral-muted">
                      <strong>Notes:</strong> {selectedOrder.customer_note}
                    </p>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-gold-300/60 bg-cream-50 p-4 text-xs space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 font-serif text-lg font-bold text-forest-800">
                      <Truck className="h-4 w-4 text-gold-600" />
                      <span>Delivery Destination</span>
                    </h3>
                    <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800">
                      {selectedOrder.status === "cancelled"
                        ? "Cancelled"
                        : formatDeliveryStatusLabel(selectedDeliveryStage)}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-neutral-ink">
                    <p>
                      <strong>Address:</strong>{" "}
                      {formatDeliveryAddressLine(selectedDeliveryAddr)}
                    </p>
                    <p>
                      <strong>Landmark:</strong>{" "}
                      {selectedDeliveryAddr?.landmark || "—"}
                    </p>
                    <p>
                      <strong>Pincode:</strong>{" "}
                      {selectedDeliveryAddr?.pincode || "—"}
                    </p>
                    <p>
                      <strong>Delivery Instructions:</strong>{" "}
                      {selectedOrder.delivery_instructions ||
                        selectedOrder.customer_note ||
                        "—"}
                    </p>
                  </div>

                  {selectedOrder.delivery_latitude !== null &&
                  selectedOrder.delivery_longitude !== null ? (
                    <div className="space-y-2 border-t border-sage-200/70 pt-2.5">
                      <p className="text-neutral-muted">
                        <strong>Confirmed Coordinates:</strong>{" "}
                        <span className="font-mono text-forest-800">
                          {Number(selectedOrder.delivery_latitude).toFixed(6)},{" "}
                          {Number(selectedOrder.delivery_longitude).toFixed(6)}
                        </span>
                      </p>
                      <a
                        href={buildGoogleMapsPinHref(
                          Number(selectedOrder.delivery_latitude),
                          Number(selectedOrder.delivery_longitude)
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-forest-800 px-4 py-2 font-semibold text-cream-50 transition hover:bg-forest-900"
                      >
                        <MapPin className="h-3.5 w-3.5 text-gold-300" />
                        <span>Open in Google Maps</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ) : (
                    <p className="border-t border-sage-200/70 pt-2 text-neutral-muted">
                      No GPS pin shared (manual address provided).
                    </p>
                  )}
                </div>
              )}

              {/* Items with Price Snapshots */}
              <div className="rounded-2xl border border-sage-200/80 bg-white p-4">
                <h3 className="font-serif text-lg font-bold text-forest-800">
                  Order Items (Price Snapshots)
                </h3>
                <ul className="mt-3 divide-y divide-sage-200/60 text-xs">
                  {(selectedOrder.order_items ?? []).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p className="font-semibold text-forest-800">
                          {item.product_name}
                        </p>
                        <p className="text-neutral-muted">
                          {formatINR(item.unit_price)} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-bold text-forest-800">
                        {formatINR(item.line_total)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex justify-between border-t border-sage-200 pt-3 text-sm font-bold text-forest-800">
                  <span>Total Amount</span>
                  <span>{formatINR(selectedOrder.total_amount)}</span>
                </div>
              </div>

              {/* Payment Reference & Manual Verification */}
              <div className="rounded-2xl border border-sage-200/80 bg-cream-50 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-forest-800">
                    Payment Status:
                  </span>
                  <span className="rounded-full bg-gold-100 px-2.5 py-0.5 font-bold text-gold-600">
                    {formatPaymentStatusLabel(selectedOrder.payment_status)}
                  </span>
                </div>
                <p className="mt-2 text-neutral-muted">
                  <strong>UPI Reference:</strong>{" "}
                  {selectedOrder.payment_reference || "Not submitted yet"}
                </p>

                {selectedOrder.payment_status !== "paid" &&
                  selectedOrder.status !== "cancelled" && (
                    <div className="mt-4">
                      {!confirmVerifyOpen ? (
                        <button
                          type="button"
                          onClick={() => setConfirmVerifyOpen(true)}
                          className="bakery-btn-primary flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold"
                        >
                          <ShieldCheck className="h-4 w-4 text-gold-300" />
                          <span>Verify Payment &amp; Confirm Order</span>
                        </button>
                      ) : (
                        <div className="rounded-xl border border-sage-300 bg-white p-3">
                          <p className="font-semibold text-forest-800">
                            Confirm you received{" "}
                            {formatINR(selectedOrder.total_amount)} in your UPI
                            account?
                          </p>
                          <div className="mt-2.5 flex gap-2">
                            <button
                              type="button"
                              disabled={actionLoading}
                              onClick={() => void handleVerifyPayment()}
                              className="bakery-btn-primary flex-1 rounded-full py-2 font-semibold"
                            >
                              {actionLoading ? "Verifying..." : "Yes, Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmVerifyOpen(false)}
                              className="rounded-full border border-sage-200 px-4 py-2 font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
              </div>

              {/* Order Status Management */}
              {selectedOrder.status !== "cancelled" && (
                <div className="space-y-3 rounded-2xl border border-sage-200/80 bg-white p-4">
                  <h3 className="font-serif text-lg font-bold text-forest-800">
                    {selectedOrder.fulfillment_type === "delivery"
                      ? "Delivery Status Management"
                      : "Update Order Status"}
                  </h3>

                  {selectedOrder.fulfillment_type === "delivery" ? (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {DELIVERY_STATUS_STAGES.map((stage) => {
                        const requiresPayment = stage !== "order_received";
                        const disabled =
                          actionLoading ||
                          selectedDeliveryStage === stage ||
                          (requiresPayment &&
                            selectedOrder.payment_status !== "paid");
                        return (
                          <button
                            key={stage}
                            type="button"
                            disabled={disabled}
                            onClick={() => void handleUpdateDeliveryStage(stage)}
                            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-semibold transition ${
                              selectedDeliveryStage === stage
                                ? "border-forest-800 bg-forest-800 text-cream-50"
                                : "border-sage-200 bg-cream-50 text-forest-800 hover:bg-sage-100 disabled:cursor-not-allowed disabled:opacity-40"
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-gold-500" />
                            <span>{formatDeliveryStatusLabel(stage)}</span>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setCancelPromptOpen(true)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 font-semibold text-red-700 hover:bg-red-100"
                      >
                        Cancel Order
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {(["preparing", "ready", "completed"] as OrderStatus[]).map(
                        (status) => (
                          <button
                            key={status}
                            type="button"
                            disabled={
                              actionLoading ||
                              selectedOrder.payment_status !== "paid" ||
                              selectedOrder.status === status
                            }
                            onClick={() => void handleUpdateStatus(status)}
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-sage-200 bg-cream-50 px-3 py-2.5 font-semibold text-forest-800 transition hover:bg-sage-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-sage-600" />
                            <span>Mark {formatOrderStatusLabel(status)}</span>
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setCancelPromptOpen(true)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 font-semibold text-red-700 hover:bg-red-100"
                      >
                        Cancel Order
                      </button>
                    </div>
                  )}

                  {selectedOrder.payment_status !== "paid" && (
                    <p className="text-[11px] text-neutral-muted">
                      Verify payment first before advancing beyond initial
                      confirmation.
                    </p>
                  )}

                  {cancelPromptOpen && (
                    <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs">
                      <label className="block font-semibold text-red-900">
                        Cancellation Reason *
                      </label>
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="e.g., Payment not received / Customer requested"
                        className="w-full rounded-lg border border-red-200 bg-white px-3 py-2"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={actionLoading || !cancelReason.trim()}
                          onClick={() =>
                            void handleUpdateStatus(
                              "cancelled",
                              cancelReason.trim()
                            )
                          }
                          className="rounded-full bg-red-700 px-4 py-1.5 font-semibold text-white disabled:opacity-50"
                        >
                          {actionLoading ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            "Confirm Cancel"
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCancelPromptOpen(false)}
                          className="rounded-full border border-red-200 bg-white px-4 py-1.5 font-semibold text-red-800"
                        >
                          Keep Order
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Order Timeline */}
              <div className="rounded-2xl border border-sage-200/80 bg-cream-50 p-4">
                <h3 className="font-serif text-lg font-bold text-forest-800">
                  Order Timeline
                </h3>
                <ol className="mt-3 space-y-3 border-l-2 border-sage-300 pl-4 text-xs">
                  {(selectedOrder.order_status_history ?? []).map((entry) => (
                    <li key={entry.id}>
                      <p className="font-semibold text-forest-800">
                        {formatOrderStatusLabel(entry.new_status)}
                      </p>
                      {entry.note && (
                        <p className="text-neutral-muted">{entry.note}</p>
                      )}
                      <p className="text-[10px] text-neutral-muted">
                        {formatOrderDateIST(entry.created_at)}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
