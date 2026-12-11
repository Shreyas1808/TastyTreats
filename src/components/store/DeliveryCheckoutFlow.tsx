"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  MapPin,
  Navigation,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  Edit3,
  ShoppingBag,
  LogIn,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import { useStore } from "@/components/store/StoreContext";
import { formatINR } from "@/lib/utils/format";

const DeliveryMapPicker = dynamic(
  () =>
    import("@/components/store/DeliveryMapPicker").then(
      (mod) => mod.DeliveryMapPicker
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-xl border border-sage-200 bg-cream-200/70 text-xs text-neutral-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading interactive map...
      </div>
    ),
  }
);

const SHIVAMOGGA_CENTER = { lat: 13.9299, lng: 75.5681 };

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

export function DeliveryCheckoutFlow() {
  const {
    userId,
    profile,
    authLoading,
    cartItems,
    subtotal,
    signInWithGoogle,
    clearCart,
    syncCartToDatabase,
    setActivePaymentOrder,
    setIsCartOpen,
    showToast,
  } = useStore();

  const [step, setStep] = useState<"address" | "confirm">("address");

  // Required & optional delivery address fields
  const [fullName, setFullName] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [houseFlat, setHouseFlat] = useState("");
  const [streetArea, setStreetArea] = useState("");
  const [landmark, setLandmark] = useState("");
  const [city, setCity] = useState("Shivamogga");
  const [pincode, setPincode] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");

  // One-time location capture state
  const [showMap, setShowMap] = useState(false);
  const [pinLat, setPinLat] = useState<number | null>(null);
  const [pinLng, setPinLng] = useState<number | null>(null);
  const [locationConfirmed, setLocationConfirmed] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "requesting" | "captured" | "denied" | "unavailable"
  >("idle");
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  useEffect(() => {
    setIdempotencyKey(generateUuidV4());
  }, []);

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.full_name || "");
      setMobileNumber((prev) => prev || profile.phone || "");
    }
  }, [profile]);

  const formattedAddress = useMemo(() => {
    const lm = landmark.trim();
    const formattedLm = lm
      ? /^near\b/i.test(lm)
        ? lm
        : `Near ${lm}`
      : null;
    return [
      houseFlat.trim(),
      streetArea.trim(),
      formattedLm,
      city.trim(),
      pincode.trim() ? `PIN ${pincode.trim()}` : null,
    ]
      .filter(Boolean)
      .join(", ");
  }, [houseFlat, streetArea, landmark, city, pincode]);

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("unavailable");
      setGpsMessage(
        "Geolocation is not supported by your browser. You can enter your address manually or drop a pin on the map."
      );
      return;
    }

    setGpsStatus("requesting");
    setGpsMessage(null);
    setLocationConfirmed(false);

    // Strictly one-time getCurrentPosition after explicit click (never continuous tracking)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setPinLat(lat);
        setPinLng(lng);
        setShowMap(true);
        setGpsStatus("captured");
        setGpsMessage(
          "Location detected! Drag the marker if needed, then click Confirm Location."
        );
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus("denied");
          setGpsMessage(
            "Location permission was denied. No problem — your manual address above is sufficient, or you can retry / drop a pin on the map."
          );
        } else {
          setGpsStatus("unavailable");
          setGpsMessage(
            "Unable to detect your device location right now. You can enter your address manually or retry."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const handleOpenManualPin = () => {
    if (pinLat === null || pinLng === null) {
      setPinLat(SHIVAMOGGA_CENTER.lat);
      setPinLng(SHIVAMOGGA_CENTER.lng);
    }
    setLocationConfirmed(false);
    setShowMap(true);
    setGpsMessage(
      "Drag the marker or click anywhere on the map to set your delivery pin, then click Confirm Location."
    );
  };

  const handleConfirmLocation = () => {
    if (pinLat === null || pinLng === null) return;
    setLocationConfirmed(true);
    setFormError(null);
    showToast("success", "Delivery location pin confirmed!");
  };

  const handleContinueToSummary = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError("Please enter your full name.");
      return;
    }
    if (mobileNumber.replace(/[^0-9]/g, "").length < 10) {
      setFormError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (houseFlat.trim().length < 1) {
      setFormError("Please enter your House / Flat Number.");
      return;
    }
    if (streetArea.trim().length < 3) {
      setFormError("Please enter your Street / Area.");
      return;
    }
    if (city.trim().length < 2) {
      setFormError("Please enter your City.");
      return;
    }
    if (!/^\d{6}$/.test(pincode.trim())) {
      setFormError("Please enter a valid 6-digit Pincode.");
      return;
    }
    if (showMap && pinLat !== null && pinLng !== null && !locationConfirmed) {
      setFormError(
        "Please click 'Confirm Location' on the map to lock your adjusted marker, or clear the map pin to use manual address only."
      );
      return;
    }

    setStep("confirm");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePlaceDeliveryOrder = async () => {
    if (submitting) return;
    setFormError(null);
    setSubmitting(true);

    const synced = await syncCartToDatabase();
    if (!synced) {
      setSubmitting(false);
      setFormError("Could not sync your cart items. Please try again.");
      return;
    }

    try {
      const res = await fetch("/api/orders/delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          mobile_number: mobileNumber.trim(),
          house_flat: houseFlat.trim(),
          street_area: streetArea.trim(),
          landmark: landmark.trim() || null,
          city: city.trim(),
          pincode: pincode.trim(),
          delivery_instructions: deliveryInstructions.trim() || null,
          delivery_latitude: locationConfirmed ? pinLat : null,
          delivery_longitude: locationConfirmed ? pinLng : null,
          idempotency_key: idempotencyKey,
        }),
      });

      const json = (await res.json()) as {
        error?: string;
        order?: Parameters<typeof setActivePaymentOrder>[0];
      };

      if (!res.ok || !json.order) {
        setSubmitting(false);
        setFormError(
          json.error || "Unable to create delivery order. Please verify details."
        );
        return;
      }

      await clearCart();
      setSubmitting(false);
      setActivePaymentOrder(json.order);
      showToast("success", "Delivery order created! Complete UPI payment to proceed.");
    } catch {
      setSubmitting(false);
      setFormError("Network error while placing order. Please try again.");
    }
  };

  if (!userId) {
    return (
      <div className="bakery-card mx-auto max-w-lg p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sage-100 text-forest-800">
          <LogIn className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-serif text-3xl font-bold text-forest-800">
          Sign In for Delivery Checkout
        </h1>
        <p className="mt-2 text-sm text-neutral-muted">
          Please sign in with Google so we can auto-fill your profile, save your
          delivery address securely, and link your order history.
        </p>
        <button
          type="button"
          disabled={authLoading}
          onClick={() => signInWithGoogle("/delivery")}
          className="bakery-btn-primary mt-6 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold disabled:opacity-60"
        >
          {authLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogIn className="h-4 w-4 text-gold-300" />
          )}
          <span>Continue with Google</span>
        </button>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="bakery-card mx-auto max-w-lg p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-cream-200 text-forest-800">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-serif text-3xl font-bold text-forest-800">
          Your Basket Is Empty
        </h1>
        <p className="mt-2 text-sm text-neutral-muted">
          Add treats from our menu before entering your delivery address, or
          check your recent orders in your account drawer.
        </p>
        <Link
          href="/menu"
          className="bakery-btn-primary mt-6 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold"
        >
          <span>Browse Menu</span>
          <ArrowRight className="h-4 w-4 text-gold-300" />
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="lg:col-span-8">
        {/* Progress Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/menu"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-600 hover:text-forest-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Menu</span>
            </Link>
            <h1 className="mt-2 font-serif text-3xl font-bold text-forest-800 sm:text-4xl">
              {step === "address"
                ? "Delivery Address & Location"
                : "Confirm Delivery Order"}
            </h1>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <span
              className={`rounded-full px-3 py-1 ${
                step === "address"
                  ? "bg-forest-800 text-cream-50"
                  : "bg-sage-100 text-forest-800"
              }`}
            >
              1. Address
            </span>
            <span className="text-sage-500">→</span>
            <span
              className={`rounded-full px-3 py-1 ${
                step === "confirm"
                  ? "bg-forest-800 text-cream-50"
                  : "bg-cream-200 text-neutral-muted"
              }`}
            >
              2. Confirm
            </span>
          </div>
        </div>

        {formError && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{formError}</span>
          </div>
        )}

        {step === "address" ? (
          <form onSubmit={handleContinueToSummary} className="space-y-6">
            {/* Address Fields */}
            <div className="bakery-card p-6 sm:p-8 space-y-5">
              <h2 className="border-b border-sage-200/70 pb-3 font-serif text-2xl font-bold text-forest-800">
                Recipient &amp; Address Details
              </h2>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="del-fullname"
                    className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                  >
                    Full Name *
                  </label>
                  <input
                    id="del-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="del-mobile"
                    className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                  >
                    Mobile Number *
                  </label>
                  <input
                    id="del-mobile"
                    type="tel"
                    required
                    placeholder="10-digit mobile number"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="del-house"
                    className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                  >
                    House / Flat Number *
                  </label>
                  <input
                    id="del-house"
                    type="text"
                    required
                    placeholder="e.g., #42, Sri Sai Nilaya"
                    value={houseFlat}
                    onChange={(e) => setHouseFlat(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="del-street"
                    className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                  >
                    Street / Area *
                  </label>
                  <input
                    id="del-street"
                    type="text"
                    required
                    placeholder="e.g., Vidyanagar, 2nd Cross"
                    value={streetArea}
                    onChange={(e) => setStreetArea(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="del-landmark"
                    className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                  >
                    Landmark (Optional)
                  </label>
                  <input
                    id="del-landmark"
                    type="text"
                    placeholder="e.g., Near Park / Temple"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="del-city"
                      className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                    >
                      City *
                    </label>
                    <input
                      id="del-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="del-pincode"
                      className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                    >
                      Pincode *
                    </label>
                    <input
                      id="del-pincode"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      placeholder="577201"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="del-instructions"
                  className="block text-xs font-semibold tracking-wide text-forest-800 uppercase"
                >
                  Additional Delivery Instructions (Optional)
                </label>
                <textarea
                  id="del-instructions"
                  rows={2}
                  placeholder="Gate code, call upon arrival, leave at reception..."
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-sage-200 bg-white px-4 py-2.5 text-sm focus:border-forest-800 focus:outline-none"
                />
              </div>
            </div>

            {/* One-Time Location Capture */}
            <div className="bakery-card p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-forest-800">
                    <MapPin className="h-5 w-5 text-gold-600" />
                    <span>Delivery Map Pin (One-Time Reference)</span>
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-muted">
                    Why we ask: sharing a one-time location pin helps Tasty
                    Treats identify your exact delivery destination accurately.
                    We capture your coordinates only once when you click below —
                    never continuously or in the background. You may also enter
                    your address manually without sharing GPS.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={gpsStatus === "requesting"}
                  className="bakery-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-semibold disabled:opacity-60 sm:text-sm"
                >
                  {gpsStatus === "requesting" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Navigation className="h-4 w-4 text-gold-300" />
                  )}
                  <span>
                    {gpsStatus === "requesting"
                      ? "Detecting Location..."
                      : "Use My Current Location"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenManualPin}
                  className="inline-flex items-center gap-2 rounded-full border border-sage-200 bg-white px-4 py-3 text-xs font-semibold text-forest-800 transition hover:bg-sage-50"
                >
                  <MapPin className="h-4 w-4 text-sage-600" />
                  <span>{showMap ? "Reset Pin to Shivamogga" : "Pin on Map Manually"}</span>
                </button>

                {showMap && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMap(false);
                      setPinLat(null);
                      setPinLng(null);
                      setLocationConfirmed(false);
                      setGpsStatus("idle");
                      setGpsMessage(null);
                    }}
                    className="text-xs font-semibold text-neutral-muted underline hover:text-forest-800"
                  >
                    Clear Map Pin
                  </button>
                )}
              </div>

              {gpsMessage && (
                <div
                  className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                    gpsStatus === "denied" || gpsStatus === "unavailable"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : "border-sage-200 bg-sage-50 text-forest-800"
                  }`}
                >
                  {gpsStatus === "denied" || gpsStatus === "unavailable" ? (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sage-600" />
                  )}
                  <span>{gpsMessage}</span>
                </div>
              )}

              {showMap && pinLat !== null && pinLng !== null && (
                <div className="space-y-3 pt-1">
                  <DeliveryMapPicker
                    latitude={pinLat}
                    longitude={pinLng}
                    isLocked={locationConfirmed}
                    onMarkerChange={(lat, lng) => {
                      setPinLat(lat);
                      setPinLng(lng);
                      setLocationConfirmed(false);
                    }}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sage-200 bg-cream-100/70 px-4 py-3">
                    <div className="text-xs">
                      <span className="font-semibold text-forest-800">
                        Coordinates:
                      </span>{" "}
                      <span className="font-mono text-neutral-ink">
                        {pinLat.toFixed(6)}, {pinLng.toFixed(6)}
                      </span>
                    </div>

                    {locationConfirmed ? (
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest-800">
                          <CheckCircle2 className="h-3.5 w-3.5 text-sage-600" />
                          <span>Location Confirmed</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setLocationConfirmed(false)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-forest-800 underline"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Adjust Pin</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleConfirmLocation}
                        className="bakery-btn-gold inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Confirm Location</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="bakery-btn-primary inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold shadow-sm"
              >
                <span>Continue to Order Summary</span>
                <ArrowRight className="h-4 w-4 text-gold-300" />
              </button>
            </div>
          </form>
        ) : (
          /* Step 2: Order Confirmation Summary */
          <div className="space-y-6">
            <div className="bakery-card p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sage-200/70 pb-4">
                <div>
                  <span className="inline-flex rounded-full bg-gold-100 px-3 py-0.5 text-[11px] font-semibold text-gold-600 uppercase">
                    Fulfilment: Home Delivery
                  </span>
                  <h2 className="mt-1.5 font-serif text-2xl font-bold text-forest-800">
                    Review Your Delivery Information
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStep("address")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sage-200 bg-white px-4 py-2 text-xs font-semibold text-forest-800 hover:bg-sage-50"
                >
                  <Edit3 className="h-3.5 w-3.5 text-gold-600" />
                  <span>Edit Delivery Information</span>
                </button>
              </div>

              <div className="grid gap-4 text-sm sm:grid-cols-2">
                <div className="rounded-xl border border-sage-200/70 bg-cream-100/60 p-4">
                  <p className="text-xs font-semibold text-neutral-muted uppercase">
                    Recipient
                  </p>
                  <p className="mt-1 font-semibold text-forest-800">
                    {fullName}
                  </p>
                  <p className="text-xs text-neutral-muted">{mobileNumber}</p>
                </div>

                <div className="rounded-xl border border-sage-200/70 bg-cream-100/60 p-4">
                  <p className="text-xs font-semibold text-neutral-muted uppercase">
                    Confirmed Map Location
                  </p>
                  {locationConfirmed && pinLat !== null && pinLng !== null ? (
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-forest-800">
                      <CheckCircle2 className="h-4 w-4 text-sage-600" />
                      <span>
                        {pinLat.toFixed(6)}, {pinLng.toFixed(6)}
                      </span>
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-neutral-muted">
                      Manual address only (no GPS pin attached)
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-sage-200/70 bg-cream-100/60 p-4 sm:col-span-2">
                  <p className="text-xs font-semibold text-neutral-muted uppercase">
                    Complete Delivery Address
                  </p>
                  <p className="mt-1 font-medium text-forest-800">
                    {formattedAddress}
                  </p>
                  {deliveryInstructions.trim() && (
                    <p className="mt-1.5 text-xs text-neutral-muted">
                      <strong>Instructions:</strong> {deliveryInstructions}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setStep("address")}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-sage-200 bg-white px-6 py-3 text-sm font-semibold text-forest-800 hover:bg-cream-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back &amp; Edit Address</span>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={handlePlaceDeliveryOrder}
                className="bakery-btn-primary inline-flex items-center justify-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold shadow-sm disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {submitting
                    ? "Placing Order..."
                    : "Confirm & Place Delivery Order"}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Sidebar Order Summary */}
      <aside className="lg:col-span-4">
        <div className="bakery-card sticky top-24 p-6">
          <div className="flex items-center justify-between border-b border-sage-200/70 pb-3">
            <h2 className="font-serif text-2xl font-bold text-forest-800">
              Order Summary
            </h2>
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="text-xs font-semibold text-sage-600 underline hover:text-forest-800"
            >
              Edit Cart
            </button>
          </div>

          <ul className="mt-4 space-y-3 text-xs">
            {cartItems.map((item) => (
              <li
                key={item.product_id}
                className="flex items-start justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-forest-800">{item.name}</p>
                  <p className="text-neutral-muted">
                    {formatINR(item.price)} × {item.quantity}
                  </p>
                </div>
                <span className="font-bold text-forest-800">
                  {formatINR(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-2 border-t border-sage-200/70 pt-4 text-sm">
            <div className="flex justify-between text-neutral-muted">
              <span>Fulfilment</span>
              <span className="font-semibold text-forest-800">Delivery</span>
            </div>
            <div className="flex justify-between text-base font-bold text-forest-800">
              <span>Total Payable (UPI)</span>
              <span>{formatINR(subtotal)}</span>
            </div>
          </div>

          <p className="mt-4 flex items-start gap-2 rounded-xl bg-sage-50 p-3 text-[11px] text-forest-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage-600" />
            <span>
              After confirming, scan our UPI QR code to pay. Orders are
              confirmed after manual owner verification.
            </span>
          </p>
        </div>
      </aside>
    </div>
  );
}
