"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  Upload,
  QrCode,
  Clock,
  Truck,
  Store,
  Phone,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { createAdminBrowserClient } from "@/lib/supabase/client";
import { normalizePickupSlots } from "@/lib/utils/format";
import type { BusinessSettings, PickupSlotConfig } from "@/types/database";

interface AdminSettingsManagerProps {
  initialSettings: BusinessSettings;
}

const WEEKDAYS: Array<{ dow: number; label: string }> = [
  { dow: 1, label: "Monday" },
  { dow: 2, label: "Tuesday" },
  { dow: 3, label: "Wednesday" },
  { dow: 4, label: "Thursday" },
  { dow: 5, label: "Friday" },
  { dow: 6, label: "Saturday" },
  { dow: 0, label: "Sunday" },
];

function buildThreePickupSlots(raw: unknown): PickupSlotConfig[] {
  const existing = normalizePickupSlots(raw);
  const result: PickupSlotConfig[] = [];
  for (let i = 0; i < 3; i++) {
    result.push(
      existing[i] ?? {
        id: `slot-${i + 1}`,
        label: "",
        is_active: false,
      }
    );
  }
  return result;
}

export function AdminSettingsManager({
  initialSettings,
}: AdminSettingsManagerProps) {
  const router = useRouter();

  const [businessName, setBusinessName] = useState(
    initialSettings.business_name
  );
  const [phone, setPhone] = useState(initialSettings.phone);
  const [instagramUrl, setInstagramUrl] = useState(
    initialSettings.instagram_url
  );
  const [mapsUrl, setMapsUrl] = useState(initialSettings.maps_url);
  const [logoUrl, setLogoUrl] = useState<string | null>(
    initialSettings.logo_url
  );
  const [upiQrImageUrl, setUpiQrImageUrl] = useState<string | null>(
    initialSettings.upi_qr_image_url
  );
  const [upiId, setUpiId] = useState(initialSettings.upi_id ?? "");
  const [deliveryEnabled, setDeliveryEnabled] = useState(
    initialSettings.delivery_enabled
  );
  const [openingTime, setOpeningTime] = useState(
    initialSettings.opening_time?.slice(0, 5) || "10:00"
  );
  const [closingTime, setClosingTime] = useState(
    initialSettings.closing_time?.slice(0, 5) || "18:00"
  );
  const [openingDays, setOpeningDays] = useState<number[]>(
    Array.isArray(initialSettings.opening_days)
      ? initialSettings.opening_days
      : [0, 1, 2, 3, 4, 5, 6]
  );
  const [pickupSlots, setPickupSlots] = useState<PickupSlotConfig[]>(() =>
    buildThreePickupSlots(initialSettings.pickup_slots)
  );

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleAssetUpload = async (
    file: File,
    folder: "logo" | "upi-qr"
  ) => {
    const supabase = createAdminBrowserClient();
    if (!supabase) return;

    const isLogo = folder === "logo";
    if (isLogo) setUploadingLogo(true);
    else setUploadingQr(true);
    setStatusMessage(null);

    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${folder}/${folder}-${Date.now()}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("business-assets")
      .upload(path, file, { upsert: true, contentType: file.type });

    if (uploadErr) {
      setStatusMessage({ type: "error", text: uploadErr.message });
      if (isLogo) setUploadingLogo(false);
      else setUploadingQr(false);
      return;
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from("business-assets").getPublicUrl(path);

    if (isLogo) {
      setLogoUrl(publicUrl);
      setUploadingLogo(false);
    } else {
      setUpiQrImageUrl(publicUrl);
      setUploadingQr(false);
    }

    setStatusMessage({
      type: "success",
      text: `${
        isLogo ? "Logo" : "UPI QR code"
      } uploaded. Click "Save All Settings" to publish.`,
    });
  };

  const toggleOpeningDay = (dow: number) => {
    setOpeningDays((prev) =>
      prev.includes(dow)
        ? prev.filter((d) => d !== dow)
        : [...prev, dow].sort((a, b) => a - b)
    );
  };

  const handleSlotChange = (
    index: number,
    field: "label" | "is_active",
    value: string | boolean
  ) => {
    setPickupSlots((prev) =>
      prev.map((slot, idx) =>
        idx === index
          ? {
              ...slot,
              [field]: value,
              is_active:
                field === "label" && typeof value === "string" && !value.trim()
                  ? false
                  : field === "label" && typeof value === "string" && value.trim()
                    ? true
                    : field === "is_active"
                      ? Boolean(value)
                      : slot.is_active,
            }
          : slot
      )
    );
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const supabase = createAdminBrowserClient();
    if (!supabase) return;

    setSaving(true);
    setStatusMessage(null);

    const cleanedSlots = pickupSlots
      .filter((s) => s.is_active && s.label.trim().length > 0)
      .map((s) => s.label.trim());

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("business_settings")
      .update({
        business_name: businessName.trim(),
        phone: phone.trim(),
        instagram_url: instagramUrl.trim(),
        maps_url: mapsUrl.trim(),
        logo_url: logoUrl,
        upi_qr_image_url: upiQrImageUrl,
        upi_id: upiId.trim() || null,
        delivery_enabled: deliveryEnabled,
        opening_time: openingTime.length === 5 ? `${openingTime}:00` : openingTime,
        closing_time: closingTime.length === 5 ? `${closingTime}:00` : closingTime,
        opening_days: openingDays,
        pickup_slots: cleanedSlots,
        updated_by: user?.id ?? null,
      })
      .eq("id", true);

    setSaving(false);

    if (error) {
      setStatusMessage({
        type: "error",
        text: error.message || "Failed to update business settings.",
      });
      return;
    }

    setStatusMessage({
      type: "success",
      text: "Business settings saved and published to the customer storefront.",
    });
    void fetch("/api/admin/revalidate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "all" }),
    }).catch(() => {});
    router.refresh();
  };

  return (
    <form onSubmit={handleSaveAll} className="space-y-6">
      {statusMessage && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border p-4 text-sm ${
            statusMessage.type === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-sage-200 bg-sage-50 text-forest-800"
          }`}
        >
          {statusMessage.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-sage-600" />
          )}
          <span className="font-medium">{statusMessage.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Card 1: Business Details & Logo */}
        <section className="space-y-4 rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 border-b border-sage-200/60 pb-3">
            <Store className="h-5 w-5 text-gold-600" />
            <h2 className="font-serif text-xl font-bold text-forest-800">
              Business Details &amp; Logo
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-forest-800 uppercase">
              Business Name
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="pt-2">
            <span className="block text-xs font-semibold text-forest-800 uppercase">
              Official Logo Image (Stored in business-assets)
            </span>
            <div className="mt-2 flex items-center gap-4">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt="Current business logo"
                  className="h-16 w-16 rounded-full border border-sage-200 object-contain p-1"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-sage-300 bg-cream-50 text-[10px] text-neutral-muted">
                  Default
                </div>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-sage-200 bg-cream-50 px-4 py-2 text-xs font-semibold text-forest-800 hover:bg-sage-50">
                {uploadingLogo ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5 text-gold-600" />
                )}
                <span>Upload Official Logo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAssetUpload(file, "logo");
                  }}
                />
              </label>
            </div>
          </div>
        </section>

        {/* Card 2: Contact & Social Links */}
        <section className="space-y-4 rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 border-b border-sage-200/60 pb-3">
            <Phone className="h-5 w-5 text-gold-600" />
            <h2 className="font-serif text-xl font-bold text-forest-800">
              Contact &amp; Links
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-forest-800 uppercase">
              Phone Number
            </label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-forest-800 uppercase">
              Instagram URL
            </label>
            <input
              type="url"
              required
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-forest-800 uppercase">
              Google Maps URL
            </label>
            <input
              type="url"
              required
              value={mapsUrl}
              onChange={(e) => setMapsUrl(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-sm"
            />
          </div>
        </section>

        {/* Card 3: UPI QR Code Upload */}
        <section className="space-y-4 rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 border-b border-sage-200/60 pb-3">
            <QrCode className="h-5 w-5 text-gold-600" />
            <h2 className="font-serif text-xl font-bold text-forest-800">
              UPI QR Payment Configuration
            </h2>
          </div>

          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            {upiQrImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={upiQrImageUrl}
                alt="Configured UPI QR"
                className="h-32 w-32 rounded-xl border border-sage-200 object-contain p-1.5"
              />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center rounded-xl border border-dashed border-sage-300 bg-cream-50 p-3 text-center text-xs text-neutral-muted">
                No UPI QR uploaded yet
              </div>
            )}

            <div className="space-y-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-sage-200 bg-cream-50 px-4 py-2 text-xs font-semibold text-forest-800 hover:bg-sage-50">
                {uploadingQr ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5 text-gold-600" />
                )}
                <span>Upload UPI QR Code</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleAssetUpload(file, "upi-qr");
                  }}
                />
              </label>
              <p className="text-xs text-neutral-muted">
                Displayed on the customer checkout payment screen. Orders always
                require your manual verification.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-forest-800 uppercase">
              UPI ID (Optional display text)
            </label>
            <input
              type="text"
              placeholder="e.g., tastytreats@upi"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-sm"
            />
          </div>
        </section>

        {/* Card 4: Pickup Time Slots & Delivery Toggle */}
        <section className="space-y-5 rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2 border-b border-sage-200/60 pb-3">
            <Clock className="h-5 w-5 text-gold-600" />
            <h2 className="font-serif text-xl font-bold text-forest-800">
              Pickup Time Slots &amp; Delivery
            </h2>
          </div>

          <div className="space-y-3">
            <p className="text-xs text-neutral-muted">
              Configure up to 3 pickup time slots. When all slots are blank or
              disabled, customers see &ldquo;Pickup time slots will be announced
              shortly.&rdquo;
            </p>
            {pickupSlots.map((slot, idx) => (
              <div key={slot.id} className="flex items-center gap-3">
                <input
                  type="text"
                  placeholder={`Pickup Slot ${idx + 1} (e.g., 11:00 AM – 1:00 PM)`}
                  value={slot.label}
                  onChange={(e) =>
                    handleSlotChange(idx, "label", e.target.value)
                  }
                  className="flex-1 rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-sm"
                />
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest-800">
                  <input
                    type="checkbox"
                    checked={slot.is_active}
                    disabled={!slot.label.trim()}
                    onChange={(e) =>
                      handleSlotChange(idx, "is_active", e.target.checked)
                    }
                    className="h-4 w-4 accent-forest-800"
                  />
                  <span>Active</span>
                </label>
              </div>
            ))}
          </div>

          <div className="border-t border-sage-200/70 pt-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <Truck className="mt-0.5 h-4 w-4 text-sage-600" />
                <div>
                  <p className="text-sm font-semibold text-forest-800">
                    Enable Home Delivery
                  </p>
                  <p className="text-xs text-neutral-muted">
                    Keep disabled for Pickup Only. Enabling reveals delivery
                    address &amp; optional GPS sharing at checkout.
                  </p>
                </div>
              </div>

              <label className="relative inline-flex cursor-pointer items-center">
                <input
                  type="checkbox"
                  checked={deliveryEnabled}
                  onChange={(e) => setDeliveryEnabled(e.target.checked)}
                  className="peer sr-only"
                />
                <div className="h-6 w-11 rounded-full bg-sage-200 transition peer-checked:bg-forest-800 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
              </label>
            </div>
          </div>
        </section>
      </div>

      {/* Card 5: Opening Hours & Days */}
      <section className="rounded-2xl border border-sage-200/80 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2 border-b border-sage-200/60 pb-3">
          <Clock className="h-5 w-5 text-gold-600" />
          <h2 className="font-serif text-xl font-bold text-forest-800">
            Operating Hours &amp; Days (Asia/Kolkata)
          </h2>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-forest-800 uppercase">
              Opening Time
            </label>
            <input
              type="time"
              value={openingTime}
              onChange={(e) => setOpeningTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-forest-800 uppercase">
              Closing Time
            </label>
            <input
              type="time"
              value={closingTime}
              onChange={(e) => setClosingTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-sage-200 bg-cream-50 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-5">
          <span className="block text-xs font-semibold text-forest-800 uppercase">
            Open Days
          </span>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const isOpen = openingDays.includes(day.dow);
              return (
                <button
                  key={day.dow}
                  type="button"
                  onClick={() => toggleOpeningDay(day.dow)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                    isOpen
                      ? "bg-forest-800 text-cream-50"
                      : "border border-sage-200 bg-cream-50 text-neutral-muted"
                  }`}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="bakery-btn-primary inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold shadow-sm disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4 text-gold-300" />
          )}
          <span>{saving ? "Saving Settings..." : "Save All Settings"}</span>
        </button>
      </div>
    </form>
  );
}
