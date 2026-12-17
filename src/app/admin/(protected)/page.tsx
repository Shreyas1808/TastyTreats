import Link from "next/link";
import {
  ShoppingBag,
  Clock,
  CheckCircle2,
  PackageCheck,
  Cake,
  ArrowRight,
  AlertCircle,
  Users,
} from "lucide-react";
import { createAdminServerClient } from "@/lib/supabase/server";
import {
  formatEnquiryStatusLabel,
  formatINR,
  formatOrderDateIST,
  formatOrderNumber,
  formatOrderStatusLabel,
  formatShortDateIST,
} from "@/lib/utils/format";
import type { CustomizedEnquiry, Order, OrderStatus, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

const ORDER_STATUS_LIST: OrderStatus[] = [
  "pending_payment",
  "payment_verification_required",
  "confirmed",
  "preparing",
  "ready",
  "completed",
  "cancelled",
];

export default async function AdminOverviewPage() {
  const supabase = await createAdminServerClient();
  if (!supabase) return null;

  const [ordersRes, enquiriesRes, profilesRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, customer_phone, total_amount, payment_status, payment_reference, status, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("customized_enquiries")
      .select(
        "id, customer_name, occasion, cake_flavour, cake_size, preferred_date, budget, status, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("profiles")
      .select("id, full_name, email, phone, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const allOrders = (ordersRes.data as Order[]) ?? [];
  const allEnquiries = (enquiriesRes.data as CustomizedEnquiry[]) ?? [];
  const customers = (profilesRes.data as Profile[]) ?? [];

  const totalOrdersCount = allOrders.length;
  const pendingPaymentsList = allOrders.filter(
    (o) =>
      (o.payment_status === "pending" ||
        o.payment_status === "verification_submitted") &&
      o.status !== "cancelled"
  );
  const confirmedOrdersCount = allOrders.filter((o) =>
    ["confirmed", "preparing", "ready"].includes(o.status)
  ).length;
  const completedOrdersCount = allOrders.filter(
    (o) => o.status === "completed"
  ).length;
  const enquiriesCount = allEnquiries.length;

  const statusBreakdown = ORDER_STATUS_LIST.map((status) => ({
    status,
    label: formatOrderStatusLabel(status),
    count: allOrders.filter((o) => o.status === status).length,
  }));

  const stats = [
    {
      label: "Total Orders",
      value: totalOrdersCount,
      icon: ShoppingBag,
      accent: "bg-sage-100 text-forest-800",
    },
    {
      label: "Pending Payments",
      value: pendingPaymentsList.length,
      icon: Clock,
      accent: "bg-amber-100 text-amber-800",
    },
    {
      label: "Confirmed Orders",
      value: confirmedOrdersCount,
      icon: CheckCircle2,
      accent: "bg-sage-100 text-sage-600",
    },
    {
      label: "Completed Orders",
      value: completedOrdersCount,
      icon: PackageCheck,
      accent: "bg-forest-800 text-gold-300",
    },
    {
      label: "Cake Enquiries",
      value: enquiriesCount,
      icon: Cake,
      accent: "bg-gold-100 text-gold-600",
    },
  ];

  return (
    <div className="space-y-8">
      {/* 5 Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-sage-200/80 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wide text-neutral-muted uppercase">
                  {stat.label}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${stat.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 font-serif text-3xl font-bold text-forest-800">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Pending Payment Summary + Order Status Overview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-sage-200/60 pb-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-600" />
              <h2 className="font-serif text-xl font-bold text-forest-800">
                Pending Payment Summary
              </h2>
            </div>
            <Link
              href="/admin/orders"
              className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 hover:text-gold-600"
            >
              <span>Manage Orders</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pendingPaymentsList.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-muted">
              No orders are currently awaiting payment verification.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-sage-200/50">
              {pendingPaymentsList.slice(0, 5).map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-forest-800">
                      Order {formatOrderNumber(order.order_number)} ·{" "}
                      {order.customer_name}
                    </p>
                    <p className="text-xs text-neutral-muted">
                      {order.payment_reference
                        ? `UPI Ref: ${order.payment_reference}`
                        : "Awaiting customer UPI reference"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {formatOrderStatusLabel(order.status)}
                    </span>
                    <span className="font-bold text-forest-800">
                      {formatINR(order.total_amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="border-b border-sage-200/60 pb-4 font-serif text-xl font-bold text-forest-800">
            Order Status Overview
          </h2>
          <div className="mt-4 space-y-3">
            {statusBreakdown.map(({ status, label, count }) => {
              const pct =
                totalOrdersCount > 0
                  ? Math.round((count / totalOrdersCount) * 100)
                  : 0;
              return (
                <div key={status} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-forest-800">{label}</span>
                    <span className="font-semibold text-neutral-muted">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-cream-200">
                    <div
                      className="h-full rounded-full bg-sage-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Orders & Recent Enquiries */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between border-b border-sage-200/60 pb-4">
            <h2 className="font-serif text-xl font-bold text-forest-800">
              Recent Orders
            </h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-forest-800 hover:text-gold-600"
            >
              View All →
            </Link>
          </div>

          {allOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-muted">
              No orders placed yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-sage-200/70 text-neutral-muted uppercase">
                    <th className="pb-2.5 font-semibold">Order</th>
                    <th className="pb-2.5 font-semibold">Customer</th>
                    <th className="pb-2.5 font-semibold">Amount</th>
                    <th className="pb-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage-200/50">
                  {allOrders.slice(0, 6).map((order) => (
                    <tr key={order.id}>
                      <td className="py-3 font-semibold text-forest-800">
                        <div>{formatOrderNumber(order.order_number)}</div>
                        <div className="text-[11px] font-normal text-neutral-muted">
                          {formatOrderDateIST(order.created_at)}
                        </div>
                      </td>
                      <td className="py-3">
                        <div className="font-medium text-neutral-ink">
                          {order.customer_name}
                        </div>
                        <div className="text-[11px] text-neutral-muted">
                          {order.customer_phone}
                        </div>
                      </td>
                      <td className="py-3 font-bold text-forest-800">
                        {formatINR(order.total_amount)}
                      </td>
                      <td className="py-3">
                        <span className="inline-flex rounded-full bg-sage-50 px-2.5 py-0.5 text-[11px] font-semibold text-forest-800">
                          {formatOrderStatusLabel(order.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-sage-200/60 pb-4">
            <h2 className="font-serif text-xl font-bold text-forest-800">
              Recent Cake Enquiries
            </h2>
            <Link
              href="/admin/enquiries"
              className="text-xs font-semibold text-forest-800 hover:text-gold-600"
            >
              View All →
            </Link>
          </div>

          {allEnquiries.length === 0 ? (
            <p className="py-8 text-center text-sm text-neutral-muted">
              No customized cake enquiries yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-sage-200/50">
              {allEnquiries.slice(0, 5).map((enq) => (
                <div key={enq.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-forest-800">
                      {enq.customer_name} · {enq.occasion}
                    </span>
                    <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-[11px] font-semibold text-gold-600">
                      {formatEnquiryStatusLabel(enq.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-neutral-muted">
                    {enq.cake_flavour || "Custom flavour"}{" "}
                    {enq.cake_size ? `(${enq.cake_size})` : ""} ·{" "}
                    {enq.preferred_date
                      ? `Needed ${formatShortDateIST(enq.preferred_date)}`
                      : "Date TBD"}{" "}
                    {enq.budget ? `· Budget ${formatINR(enq.budget)}` : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Registered Customers */}
      <div className="rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-sage-200/60 pb-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-sage-600" />
            <h2 className="font-serif text-xl font-bold text-forest-800">
              Registered Customers ({customers.length})
            </h2>
          </div>
        </div>

        {customers.length === 0 ? (
          <p className="py-6 text-center text-sm text-neutral-muted">
            No customer profiles recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-sage-200/70 text-neutral-muted uppercase">
                  <th className="pb-2.5 font-semibold">Name</th>
                  <th className="pb-2.5 font-semibold">Email</th>
                  <th className="pb-2.5 font-semibold">Phone</th>
                  <th className="pb-2.5 font-semibold">Joined (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-200/50">
                {customers.slice(0, 10).map((cust) => (
                  <tr key={cust.id}>
                    <td className="py-2.5 font-semibold text-forest-800">
                      {cust.full_name || "Customer"}
                    </td>
                    <td className="py-2.5 text-neutral-muted">
                      {cust.email || "—"}
                    </td>
                    <td className="py-2.5 text-neutral-muted">
                      {cust.phone || "—"}
                    </td>
                    <td className="py-2.5 text-neutral-muted">
                      {formatOrderDateIST(cust.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
