import type {
  BusinessSettings,
  DayHours,
  DeliveryAddressDetails,
  DeliveryStatus,
  EnquiryStatus,
  Order,
  OrderStatus,
  PaymentStatus,
  PickupSlotConfig,
} from "@/types/database";

export const BUSINESS_TIMEZONE = "Asia/Kolkata";
export const BUSINESS_TAGLINE = "Mythri's Home Kitchen";
export const BUSINESS_LOCATION = "Shivamogga, Karnataka, India";

const ORDERED_WEEKDAYS: Array<{ dow: number; label: string }> = [
  { dow: 1, label: "Monday" },
  { dow: 2, label: "Tuesday" },
  { dow: 3, label: "Wednesday" },
  { dow: 4, label: "Thursday" },
  { dow: 5, label: "Friday" },
  { dow: 6, label: "Saturday" },
  { dow: 0, label: "Sunday" },
];

const WEEKDAY_NAMES: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

/**
 * Initial business information strictly from Part 1 configuration.
 * Used only as fallback if database settings row cannot be fetched.
 */
export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  id: true,
  business_name: "Tasty Treats – Mythri's Home Kitchen",
  phone: "94484 90811",
  instagram_url:
    "https://www.instagram.com/tasty_treats_shivamogga?jplx=MXhvcHdwaHFtN21rNg==",
  maps_url: "https://maps.app.goo.gl/ZGcbFYaAg3fXBP2B7?g_st=ic",
  timezone: "Asia/Kolkata",
  currency: "INR",
  opening_time: "10:00:00",
  closing_time: "18:00:00",
  opening_days: [0, 1, 2, 3, 4, 5, 6],
  upi_id: null,
  upi_qr_image_url: null,
  logo_url: null,
  pickup_slots: [],
  delivery_enabled: false,
  updated_at: "",
  updated_by: null,
};

export function formatTime12Hour(timeStr: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(timeStr.trim());
  if (!match) return timeStr;
  const h24 = Number(match[1]);
  const mins = Number(match[2]);
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return mins === 0
    ? `${h12} ${period}`
    : `${h12}:${String(mins).padStart(2, "0")} ${period}`;
}

export function buildOpeningHoursFromSettings(
  settings: Pick<
    BusinessSettings,
    "opening_time" | "closing_time" | "opening_days"
  >
): DayHours[] {
  const openLabel = formatTime12Hour(settings.opening_time || "10:00:00");
  const closeLabel = formatTime12Hour(settings.closing_time || "18:00:00");
  const openDays = Array.isArray(settings.opening_days)
    ? settings.opening_days
    : [0, 1, 2, 3, 4, 5, 6];

  return ORDERED_WEEKDAYS.map(({ dow, label }) => ({
    dow,
    label,
    open: openLabel,
    close: closeLabel,
    is_open: openDays.includes(dow),
  }));
}

/**
 * Formats an INR amount consistently using Indian numbering system (e.g. ₹1,200).
 */
export function formatINR(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.round(safeAmount * 100) % 100 !== 0;

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export interface KolkataDateInfo {
  dateStr: string;
  dayOfWeek: number;
  dayName: string;
}

/**
 * Computes date string (YYYY-MM-DD) and day of week (0=Sunday..6=Saturday)
 * strictly in the Asia/Kolkata timezone regardless of local/server timezone.
 */
export function getKolkataDateInfo(date: Date = new Date()): KolkataDateInfo {
  const partsFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIMEZONE,
    weekday: "long",
  });

  const dateStr = partsFormatter.format(date);
  const dayName = weekdayFormatter.format(date);
  const dayOfWeek = WEEKDAY_NAMES[dayName] ?? 0;

  return {
    dateStr,
    dayOfWeek,
    dayName,
  };
}

export function getDayOfWeekFromDateString(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  if (Number.isNaN(utcDate.getTime())) return null;
  return utcDate.getUTCDay();
}

export interface AvailabilityResult {
  available: boolean;
  reason: string | null;
  dayRestricted: boolean;
}

/**
 * Checks whether a product is available on the given date in Asia/Kolkata.
 * Sourdough Bread has availability_days = [2, 3] (Tuesday & Wednesday).
 * Regular items have availability_days = [0,1,2,3,4,5,6] or null.
 */
export function isProductAvailableInKolkata(
  product: { is_available: boolean; availability_days: number[] | null },
  date: Date = new Date()
): AvailabilityResult {
  if (!product.is_available) {
    return {
      available: false,
      reason: "Currently Unavailable",
      dayRestricted: false,
    };
  }

  const days = product.availability_days;
  if (days && days.length > 0 && days.length < 7) {
    const { dayOfWeek } = getKolkataDateInfo(date);
    const isAllowedToday = days.includes(dayOfWeek);
    const isTueWedOnly =
      days.length === 2 && days.includes(2) && days.includes(3);

    return {
      available: isAllowedToday,
      reason: isTueWedOnly
        ? "Available Tuesday & Wednesday"
        : "Limited Day Availability",
      dayRestricted: true,
    };
  }

  return {
    available: true,
    reason: null,
    dayRestricted: false,
  };
}

export function isDateAllowedForProduct(
  availabilityDays: number[] | null,
  dateStr: string
): boolean {
  if (!availabilityDays || availabilityDays.length === 0 || availabilityDays.length === 7) {
    return true;
  }
  const dow = getDayOfWeekFromDateString(dateStr);
  if (dow === null) return false;
  return availabilityDays.includes(dow);
}

export function normalizePickupSlots(raw: unknown): PickupSlotConfig[] {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((item, idx): PickupSlotConfig | null => {
      if (typeof item === "string") {
        const label = item.trim();
        if (!label) return null;
        return { id: `slot-${idx + 1}`, label, is_active: true };
      }
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const label = typeof record.label === "string" ? record.label.trim() : "";
        if (!label) return null;
        return {
          id: typeof record.id === "string" && record.id ? record.id : `slot-${idx + 1}`,
          label,
          is_active: record.is_active !== false,
        };
      }
      return null;
    })
    .filter((slot): slot is PickupSlotConfig => slot !== null);
}

export function getActivePickupSlots(raw: unknown): PickupSlotConfig[] {
  return normalizePickupSlots(raw).filter((slot) => slot.is_active);
}

export function isBakeryOpenOnDate(
  openingDays: number[] | undefined,
  dateStr: string
): boolean {
  const dow = getDayOfWeekFromDateString(dateStr);
  if (dow === null) return false;
  if (!openingDays || openingDays.length === 0) return true;
  return openingDays.includes(dow);
}

export function formatOrderStatusLabel(status: OrderStatus | string): string {
  switch (status) {
    case "pending_payment":
      return "Payment Pending";
    case "payment_verification_required":
      return "Payment Verification Required";
    case "confirmed":
      return "Confirmed";
    case "preparing":
      return "Preparing";
    case "ready":
      return "Ready for Pickup";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

export function formatPaymentStatusLabel(status: PaymentStatus | string): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "verification_submitted":
      return "Verification Submitted";
    case "paid":
      return "Paid";
    case "rejected":
      return "Rejected";
    default:
      return status;
  }
}

export function formatEnquiryStatusLabel(status: EnquiryStatus | string): string {
  switch (status) {
    case "new":
      return "New";
    case "contacted":
      return "Contacted";
    case "accepted":
      return "Accepted";
    case "rejected":
      return "Rejected";
    default:
      return status;
  }
}

export function formatOrderNumber(orderNumber: number | string): string {
  return `#${orderNumber}`;
}

export function formatOrderDateIST(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: BUSINESS_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatShortDateIST(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return formatOrderDateIST(dateStr);
  const utc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: BUSINESS_TIMEZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(utc);
}

export function buildTelHref(phone: string): string {
  const digits = phone.replace(/[^0-9+]/g, "");
  if (digits.startsWith("+")) return `tel:${digits}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  return `tel:${digits}`;
}

export function buildGoogleMapsDirectionsHref(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat},${lng}`
  )}`;
}

export function buildGoogleMapsPinHref(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}`;
}

export const DELIVERY_STATUS_STAGES: DeliveryStatus[] = [
  "order_received",
  "preparing",
  "ready_for_dispatch",
  "out_for_delivery",
  "delivered",
];

export function formatDeliveryStatusLabel(
  status: DeliveryStatus | string | null | undefined
): string {
  switch (status) {
    case "order_received":
      return "Order Received";
    case "preparing":
      return "Preparing";
    case "ready_for_dispatch":
      return "Ready for Dispatch";
    case "out_for_delivery":
      return "Out for Delivery";
    case "delivered":
      return "Delivered";
    default:
      return status || "Order Received";
  }
}

/**
 * Resolves structured delivery address from orders.delivery_address_details (JSONB)
 * or falls back cleanly to parsing orders.delivery_address.
 */
export function resolveDeliveryAddress(
  order: Pick<Order, "delivery_address_details" | "delivery_address">
): DeliveryAddressDetails | null {
  if (
    order.delivery_address_details &&
    typeof order.delivery_address_details === "object"
  ) {
    return order.delivery_address_details;
  }
  return parseDeliveryAddress(order.delivery_address);
}

/**
 * Parses delivery_address whether stored as JSONB object, JSON string, or plain text.
 */
export function parseDeliveryAddress(
  raw: DeliveryAddressDetails | string | null | undefined
): DeliveryAddressDetails | null {
  if (!raw) return null;
  if (typeof raw === "object") {
    return raw;
  }
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as DeliveryAddressDetails;
      if (parsed && typeof parsed === "object") {
        return parsed;
      }
    } catch {
      // Fall through to plain formatted text
    }
  }
  return { formatted: trimmed };
}

export function formatDeliveryAddressLine(
  addr: DeliveryAddressDetails | null
): string {
  if (!addr) return "—";
  const landmarkText = addr.landmark?.trim();
  const formattedLandmark = landmarkText
    ? /^near\b/i.test(landmarkText)
      ? landmarkText
      : `Near ${landmarkText}`
    : null;
  const parts = [
    addr.house_flat,
    addr.street_area,
    formattedLandmark,
    addr.city,
    addr.pincode ? `PIN ${addr.pincode}` : null,
  ].filter(Boolean);

  if (parts.length > 0) return parts.join(", ");
  return addr.formatted || "—";
}

/**
 * Resolves current delivery stage from orders.delivery_status or order status.
 */
export function resolveOrderDeliveryStatus(order: Order): DeliveryStatus {
  if (
    order.delivery_status &&
    DELIVERY_STATUS_STAGES.includes(order.delivery_status)
  ) {
    return order.delivery_status;
  }

  switch (order.status) {
    case "preparing":
      return "preparing";
    case "ready":
      return "out_for_delivery";
    case "completed":
      return "delivered";
    default:
      return "order_received";
  }
}
