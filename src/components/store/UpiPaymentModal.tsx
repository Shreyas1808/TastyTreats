"use client";

import { useState } from "react";
import {
  X,
  QrCode,
  ShieldAlert,
  CheckCircle2,
  Loader2,
  Phone,
} from "lucide-react";
import { createCustomerBrowserClient } from "@/lib/supabase/client";
import { useStore } from "@/components/store/StoreContext";
import {
  buildTelHref,
  formatINR,
  formatOrderNumber,
  formatOrderStatusLabel,
} from "@/lib/utils/format";

export function UpiPaymentModal() {
  const {
    businessSettings,
    activePaymentOrder,
    setActivePaymentOrder,
    setIsAccountOpen,
    setAccountTab,
    showToast,
  } = useStore();

  const [upiReference, setUpiReference] = useState(
    activePaymentOrder?.payment_reference ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!activePaymentOrder) return null;

  const handleClose = () => {
    setSubmitted(false);
    setUpiReference("");
    setActivePaymentOrder(null);
  };

  const handleSubmitReference = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const supabase = createCustomerBrowserClient();
    if (!supabase) return;

    setSubmitting(true);
    const { error } = await supabase.rpc("submit_upi_reference", {
      p_order_id: activePaymentOrder.id,
      p_payment_reference: upiReference.trim(),
    });

    setSubmitting(false);

    if (error) {
      showToast("error", error.message || "Failed to submit payment reference.");
      return;
    }

    setActivePaymentOrder({
      ...activePaymentOrder,
      payment_status: "verification_submitted",
      status: "payment_verification_required",
      payment_reference: upiReference.trim() || activePaymentOrder.payment_reference,
    });
    setSubmitted(true);
    showToast(
      "info",
      "Payment reference recorded. Awaiting owner verification."
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="UPI Payment Verification"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-sage-200 bg-cream-50 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-sage-200/70 pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-100 px-3 py-0.5 text-[11px] font-semibold text-gold-600 uppercase">
              UPI Payment
            </span>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-forest-800">
              Complete Your Payment
            </h2>
            <p className="text-xs text-neutral-muted">
              Order {formatOrderNumber(activePaymentOrder.order_number)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full p-2 text-neutral-muted transition hover:bg-cream-200 hover:text-forest-800"
            aria-label="Close payment modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Amount Payable */}
        <div className="mt-5 rounded-2xl border border-sage-200 bg-cream-100 p-4 text-center">
          <p className="text-xs font-semibold tracking-wider text-sage-600 uppercase">
            Exact Amount Payable
          </p>
          <p className="mt-1 font-serif text-4xl font-bold text-forest-800">
            {formatINR(activePaymentOrder.total_amount)}
          </p>
        </div>

        {/* QR Code Area */}
        <div className="mt-5 flex flex-col items-center rounded-2xl border border-sage-200/80 bg-white p-5 text-center">
          {businessSettings.upi_qr_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={businessSettings.upi_qr_image_url}
              alt="Tasty Treats Official UPI QR Code"
              className="h-60 w-60 rounded-xl border border-sage-200 object-contain p-2"
            />
          ) : (
            <div className="flex h-56 w-56 flex-col items-center justify-center rounded-xl border border-dashed border-sage-300 bg-cream-100/70 p-4 text-center">
              <QrCode className="h-10 w-10 text-sage-500" />
              <p className="mt-3 text-xs font-semibold text-forest-800">
                UPI QR Code Pending Upload
              </p>
              <p className="mt-1 text-[11px] text-neutral-muted">
                The owner will upload the official UPI QR shortly. You may contact{" "}
                {businessSettings.phone} for payment assistance.
              </p>
            </div>
          )}

          {businessSettings.upi_id && (
            <p className="mt-3 rounded-full bg-sage-50 px-3.5 py-1 text-xs font-semibold text-forest-800">
              UPI ID: {businessSettings.upi_id}
            </p>
          )}

          <p className="mt-3 text-xs leading-relaxed text-neutral-muted">
            Scan using Google Pay, PhonePe, Paytm, or any UPI app to pay the
            exact amount shown above.
          </p>
        </div>

        {/* Manual Verification Notice */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p className="leading-relaxed">
            <strong>Manual Verification Required:</strong> Your order remains in{" "}
            <em>{formatOrderStatusLabel(activePaymentOrder.status)}</em> status
            until the owner verifies the payment in Tasty Treats&apos; UPI/bank
            account.
          </p>
        </div>

        {submitted ? (
          <div className="mt-5 space-y-4 rounded-2xl border border-sage-200 bg-sage-50 p-4 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-sage-600" />
            <div>
              <p className="text-sm font-semibold text-forest-800">
                Verification Request Submitted
              </p>
              <p className="mt-1 text-xs text-neutral-muted">
                Status: <strong>Payment Verification Required</strong>. Once the
                owner verifies your UPI payment, your Order History will show your
                confirmation.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  setAccountTab("orders");
                  setIsAccountOpen(true);
                }}
                className="bakery-btn-primary rounded-full px-5 py-2.5 text-xs font-semibold"
              >
                View My Orders
              </button>
              <a
                href={buildTelHref(businessSettings.phone)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-sage-200 bg-white px-5 py-2.5 text-xs font-semibold text-forest-800"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>Call {businessSettings.phone}</span>
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmitReference} className="mt-5 space-y-3">
            <div>
              <label
                htmlFor="upi-ref-input"
                className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
              >
                UPI Transaction Reference / UTR (Optional)
              </label>
              <input
                id="upi-ref-input"
                type="text"
                placeholder="e.g. 432198765432"
                value={upiReference}
                onChange={(e) => setUpiReference(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="bakery-btn-primary flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>I Have Paid — Submit for Owner Verification</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
