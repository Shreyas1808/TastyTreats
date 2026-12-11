"use client";

import { useEffect, useState } from "react";
import { Upload, CheckCircle2, AlertCircle, Loader2, Cake } from "lucide-react";
import { useStore } from "@/components/store/StoreContext";
import { getKolkataDateInfo } from "@/lib/utils/format";
import type { EnquiryOccasion } from "@/types/database";

const OCCASIONS: EnquiryOccasion[] = [
  "Birthday",
  "Wedding Anniversary",
  "Engagement",
  "Wedding",
  "Other",
];

export function CustomCakeEnquiryForm() {
  const { profile, userEmail, showToast } = useStore();
  const minDate = getKolkataDateInfo().dateStr;

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [occasion, setOccasion] = useState<EnquiryOccasion>("Birthday");
  const [cakeFlavour, setCakeFlavour] = useState("");
  const [cakeSize, setCakeSize] = useState("");
  const [servings, setServings] = useState("");
  const [preferredDate, setPreferredDate] = useState(minDate);
  const [budget, setBudget] = useState("");
  const [message, setMessage] = useState("");
  const [referenceImage, setReferenceImage] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.full_name || "");
      setCustomerPhone((prev) => prev || profile.phone || "");
      setCustomerEmail((prev) => prev || profile.email || userEmail || "");
    } else if (userEmail) {
      setCustomerEmail((prev) => prev || userEmail);
    }
  }, [profile, userEmail]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmittedSuccess(false);

    const formData = new FormData();
    formData.append("customer_name", customerName.trim());
    formData.append("customer_phone", customerPhone.trim());
    formData.append("customer_email", customerEmail.trim());
    formData.append("occasion", occasion);
    formData.append("cake_flavour", cakeFlavour.trim());
    formData.append("cake_size", cakeSize.trim());
    formData.append("servings", servings.trim());
    formData.append("preferred_date", preferredDate);
    formData.append("budget", budget.trim());
    formData.append("message", message.trim());
    if (referenceImage) {
      formData.append("reference_image", referenceImage);
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { error?: string };

      if (!res.ok) {
        setErrorMsg(json.error || "Unable to submit your cake enquiry.");
        setSubmitting(false);
        return;
      }

      setSubmittedSuccess(true);
      setCakeFlavour("");
      setCakeSize("");
      setServings("");
      setBudget("");
      setMessage("");
      setReferenceImage(null);
      showToast("success", "Customized cake enquiry submitted! We will contact you soon.");
    } catch {
      setErrorMsg("Network error while submitting your enquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div id="cake-enquiry" className="bakery-card p-6 sm:p-8">
      <div className="flex items-start gap-3 border-b border-sage-200/70 pb-5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sage-100 text-forest-800">
          <Cake className="h-5 w-5 text-gold-600" />
        </div>
        <div>
          <span className="text-xs font-semibold tracking-wider text-gold-600 uppercase">
            Bespoke Celebrations
          </span>
          <h2 className="font-serif text-3xl font-bold text-forest-800">
            Customized Cake Enquiry
          </h2>
          <p className="mt-1 text-sm text-neutral-muted">
            Share your celebration details below. Submitting an enquiry sends a
            request for Mythri to review and contact you — it does not
            automatically confirm an order.
          </p>
        </div>
      </div>

      {submittedSuccess && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-sage-200 bg-sage-50 p-4 text-sm text-forest-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-sage-600" />
          <div>
            <p className="font-semibold">Enquiry Received!</p>
            <p className="mt-0.5 text-xs text-neutral-muted">
              Thank you for reaching out to Tasty Treats. We have recorded your
              cake enquiry and will get in touch using your contact details.
            </p>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="enq-name"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Customer Name *
            </label>
            <input
              id="enq-name"
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="enq-phone"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Contact Number *
            </label>
            <input
              id="enq-phone"
              type="tel"
              required
              placeholder="10-digit mobile number"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="enq-email"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Email *
            </label>
            <input
              id="enq-email"
              type="email"
              required
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="enq-occasion"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Occasion *
            </label>
            <select
              id="enq-occasion"
              value={occasion}
              onChange={(e) => setOccasion(e.target.value as EnquiryOccasion)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            >
              {OCCASIONS.map((occ) => (
                <option key={occ} value={occ}>
                  {occ}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="enq-flavour"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Preferred Flavour *
            </label>
            <input
              id="enq-flavour"
              type="text"
              required
              placeholder="e.g., Chocolate Truffle, Vanilla Berry"
              value={cakeFlavour}
              onChange={(e) => setCakeFlavour(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="enq-weight"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Approximate Cake Weight / Size *
            </label>
            <input
              id="enq-weight"
              type="text"
              required
              placeholder="e.g., 1 kg, 1.5 kg, 2-tier 3 kg"
              value={cakeSize}
              onChange={(e) => setCakeSize(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="enq-servings"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Approximate Servings (Optional)
            </label>
            <input
              id="enq-servings"
              type="text"
              placeholder="e.g., 15–20 guests"
              value={servings}
              onChange={(e) => setServings(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="enq-date"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Required Date *
            </label>
            <input
              id="enq-date"
              type="date"
              required
              min={minDate}
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="enq-budget"
              className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
            >
              Budget (INR) *
            </label>
            <input
              id="enq-budget"
              type="number"
              min={100}
              step={50}
              required
              placeholder="e.g., 2500"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="enq-message"
            className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
          >
            Design, Theme &amp; Additional Requirements *
          </label>
          <textarea
            id="enq-message"
            rows={4}
            required
            placeholder="Describe colours, theme, message on the cake, eggless preference, or dietary notes..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="enq-ref-image"
            className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
          >
            Reference Image Upload (Optional, PNG/JPG/WebP up to 5 MB)
          </label>
          <label
            htmlFor="enq-ref-image"
            className="mt-1.5 flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-sage-300 bg-cream-100/70 px-4 py-3 text-sm text-neutral-muted transition hover:border-forest-800 hover:bg-sage-50"
          >
            <span className="flex items-center gap-2 truncate">
              <Upload className="h-4 w-4 shrink-0 text-sage-600" />
              <span className="truncate">
                {referenceImage
                  ? `${referenceImage.name} (${(referenceImage.size / 1024).toFixed(0)} KB)`
                  : "Choose a reference photo"}
              </span>
            </span>
            <span className="ml-3 shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-forest-800 shadow-2xs">
              Browse
            </span>
          </label>
          <input
            id="enq-ref-image"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setReferenceImage(file);
            }}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="bakery-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold disabled:opacity-60 sm:w-auto"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{submitting ? "Submitting Enquiry..." : "Submit Cake Enquiry"}</span>
        </button>
      </form>
    </div>
  );
}
