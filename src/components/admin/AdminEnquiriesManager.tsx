"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  X,
  Phone,
  Mail,
  Loader2,
  ImageIcon,
  CheckCircle2,
} from "lucide-react";
import { createAdminBrowserClient } from "@/lib/supabase/client";
import {
  buildTelHref,
  formatEnquiryStatusLabel,
  formatINR,
  formatOrderDateIST,
  formatShortDateIST,
} from "@/lib/utils/format";
import type { CustomizedEnquiry, EnquiryStatus } from "@/types/database";

interface AdminEnquiriesManagerProps {
  initialEnquiries: CustomizedEnquiry[];
}

const ENQUIRY_STATUSES: EnquiryStatus[] = [
  "new",
  "contacted",
  "accepted",
  "rejected",
];

function enquiryBadgeClass(status: EnquiryStatus) {
  switch (status) {
    case "accepted":
      return "bg-sage-100 text-forest-800 border-sage-200";
    case "contacted":
      return "bg-gold-100 text-gold-600 border-gold-300";
    case "rejected":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-amber-50 text-amber-800 border-amber-200";
  }
}

export function AdminEnquiriesManager({
  initialEnquiries,
}: AdminEnquiriesManagerProps) {
  const router = useRouter();
  const [enquiries, setEnquiries] =
    useState<CustomizedEnquiry[]>(initialEnquiries);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [selected, setSelected] = useState<CustomizedEnquiry | null>(null);
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>("new");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [signedImageUrl, setSignedImageUrl] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);

  const visibleEnquiries =
    statusFilter === "all"
      ? enquiries
      : enquiries.filter((e) => e.status === statusFilter);

  useEffect(() => {
    let active = true;
    const loadSignedImage = async () => {
      if (!selected?.reference_image_path) {
        setSignedImageUrl(null);
        return;
      }
      setImageLoading(true);
      try {
        const res = await fetch(`/api/enquiries/${selected.id}/image`);
        if (res.ok && active) {
          const json = (await res.json()) as { url?: string };
          setSignedImageUrl(json.url ?? null);
        }
      } catch {
        if (active) setSignedImageUrl(null);
      } finally {
        if (active) setImageLoading(false);
      }
    };
    void loadSignedImage();
    return () => {
      active = false;
    };
  }, [selected]);

  const openDetails = (enquiry: CustomizedEnquiry) => {
    setSelected(enquiry);
    setNextStatus(enquiry.status);
    setAdminNotes(enquiry.admin_notes ?? "");
    setSaveMessage(null);
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || saving) return;

    const supabase = createAdminBrowserClient();
    if (!supabase) return;

    setSaving(true);
    setSaveMessage(null);

    const { error } = await supabase.rpc("admin_update_enquiry_status", {
      p_enquiry_id: selected.id,
      p_new_status: nextStatus,
      p_admin_notes: adminNotes.trim() || null,
    });

    setSaving(false);
    if (error) {
      setSaveMessage(error.message || "Failed to update enquiry.");
      return;
    }

    const updated: CustomizedEnquiry = {
      ...selected,
      status: nextStatus,
      admin_notes: adminNotes.trim() || null,
    };
    setSelected(updated);
    setEnquiries((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setSaveMessage("Enquiry status updated.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sage-200/80 bg-white p-5 shadow-xs">
        <div>
          <h2 className="font-serif text-xl font-bold text-forest-800">
            Customized Cake Enquiries ({visibleEnquiries.length})
          </h2>
          <p className="text-xs text-neutral-muted">
            Enquiries remain separate from standard bakery orders until
            finalized with the customer.
          </p>
        </div>

        <select
          aria-label="Filter enquiries by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-xs font-semibold text-forest-800 focus:border-forest-800 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {formatEnquiryStatusLabel(s)}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-sage-200/80 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-sage-200 bg-sage-50/70 text-[11px] font-semibold tracking-wider text-forest-800 uppercase">
              <tr>
                <th className="px-4 py-3.5">Customer Name</th>
                <th className="px-4 py-3.5">Occasion</th>
                <th className="px-4 py-3.5">Contact</th>
                <th className="px-4 py-3.5">Preferred Date</th>
                <th className="px-4 py-3.5">Budget</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-200/60">
              {visibleEnquiries.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-12 text-center text-sm text-neutral-muted"
                  >
                    No customized cake enquiries found.
                  </td>
                </tr>
              ) : (
                visibleEnquiries.map((enq) => (
                  <tr key={enq.id} className="hover:bg-cream-50/70">
                    <td className="px-4 py-3.5 font-semibold text-forest-800">
                      {enq.customer_name}
                    </td>
                    <td className="px-4 py-3.5 text-neutral-ink">
                      {enq.occasion}
                    </td>
                    <td className="px-4 py-3.5 text-neutral-muted">
                      {enq.customer_phone}
                    </td>
                    <td className="px-4 py-3.5 text-neutral-ink">
                      {enq.preferred_date
                        ? formatShortDateIST(enq.preferred_date)
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-forest-800">
                      {enq.budget ? formatINR(enq.budget) : "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${enquiryBadgeClass(
                          enq.status
                        )}`}
                      >
                        {formatEnquiryStatusLabel(enq.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openDetails(enq)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-white px-3 py-1.5 text-xs font-semibold text-forest-800 transition hover:bg-sage-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Details</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Enquiry Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-forest-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Enquiry Details"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-sage-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-sage-200 pb-4">
              <div>
                <p className="text-xs font-semibold text-gold-600 uppercase">
                  {selected.occasion} Enquiry
                </p>
                <h3 className="font-serif text-2xl font-bold text-forest-800">
                  {selected.customer_name}
                </h3>
                <p className="text-xs text-neutral-muted">
                  Submitted {formatOrderDateIST(selected.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-full p-2 text-neutral-muted hover:bg-cream-100"
                aria-label="Close enquiry modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-sm">
              {/* Contact Actions */}
              <div className="flex flex-wrap gap-3">
                <a
                  href={buildTelHref(selected.customer_phone)}
                  className="bakery-btn-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
                >
                  <Phone className="h-3.5 w-3.5 text-gold-300" />
                  <span>Call {selected.customer_phone}</span>
                </a>
                {selected.customer_email && (
                  <a
                    href={`mailto:${selected.customer_email}?subject=${encodeURIComponent(
                      `Tasty Treats Custom ${selected.occasion} Cake Enquiry`
                    )}`}
                    className="inline-flex items-center gap-2 rounded-full border border-sage-200 bg-cream-50 px-4 py-2 text-xs font-semibold text-forest-800 hover:bg-sage-50"
                  >
                    <Mail className="h-3.5 w-3.5 text-gold-600" />
                    <span>Email {selected.customer_email}</span>
                  </a>
                )}
              </div>

              {/* Specifications */}
              <div className="grid gap-3 rounded-2xl border border-sage-200/80 bg-cream-50 p-4 text-xs sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-neutral-muted">
                    Preferred Flavour:
                  </span>
                  <p className="mt-0.5 font-semibold text-forest-800">
                    {selected.cake_flavour || "—"}
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-neutral-muted">
                    Approximate Size / Weight:
                  </span>
                  <p className="mt-0.5 font-semibold text-forest-800">
                    {selected.cake_size || "—"}
                    {selected.servings ? ` (${selected.servings} servings)` : ""}
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-neutral-muted">
                    Preferred Date:
                  </span>
                  <p className="mt-0.5 font-semibold text-forest-800">
                    {selected.preferred_date
                      ? formatShortDateIST(selected.preferred_date)
                      : "—"}
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-neutral-muted">
                    Estimated Budget:
                  </span>
                  <p className="mt-0.5 font-bold text-forest-800">
                    {selected.budget ? formatINR(selected.budget) : "—"}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-neutral-muted">
                    Design / Theme &amp; Message:
                  </span>
                  <p className="mt-1 leading-relaxed text-neutral-ink">
                    {selected.message || "—"}
                  </p>
                </div>
              </div>

              {/* Reference Image Preview */}
              {selected.reference_image_path && (
                <div className="rounded-2xl border border-sage-200/80 bg-cream-50 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-forest-800 uppercase">
                    <ImageIcon className="h-3.5 w-3.5 text-gold-600" />
                    <span>Uploaded Reference Image</span>
                  </p>
                  <div className="mt-3">
                    {imageLoading ? (
                      <div className="flex h-40 items-center justify-center">
                        <Loader2 className="h-5 w-5 animate-spin text-sage-600" />
                      </div>
                    ) : signedImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={signedImageUrl}
                        alt="Customer cake reference"
                        className="max-h-72 rounded-xl border border-sage-200 object-contain"
                      />
                    ) : (
                      <p className="text-xs text-neutral-muted">
                        Unable to load reference image preview.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Status Update Form */}
              <form
                onSubmit={handleSaveStatus}
                className="space-y-4 rounded-2xl border border-sage-200 bg-white p-4"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="enq-status-select"
                      className="block text-xs font-semibold text-forest-800 uppercase"
                    >
                      Enquiry Status
                    </label>
                    <select
                      id="enq-status-select"
                      value={nextStatus}
                      onChange={(e) =>
                        setNextStatus(e.target.value as EnquiryStatus)
                      }
                      className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                    >
                      {ENQUIRY_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {formatEnquiryStatusLabel(s)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="enq-admin-notes"
                      className="block text-xs font-semibold text-forest-800 uppercase"
                    >
                      Internal Notes
                    </label>
                    <input
                      id="enq-admin-notes"
                      type="text"
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Quote discussed, availability notes..."
                      className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                    />
                  </div>
                </div>

                {saveMessage && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-sage-600">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{saveMessage}</span>
                  </p>
                )}

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-full border border-sage-200 px-5 py-2 text-xs font-semibold text-forest-800"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bakery-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Save Status</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
