export type UserRole = "admin" | "customer";

export type FulfillmentType = "pickup" | "delivery";

export type DeliveryStatus =
  | "order_received"
  | "preparing"
  | "ready_for_dispatch"
  | "out_for_delivery"
  | "delivered";

export interface DeliveryAddressDetails {
  full_name?: string;
  mobile_number?: string;
  house_flat?: string;
  street_area?: string;
  landmark?: string | null;
  city?: string;
  pincode?: string;
  formatted?: string;
}

export type PaymentStatus =
  | "pending"
  | "verification_submitted"
  | "paid"
  | "rejected";

export type OrderStatus =
  | "pending_payment"
  | "payment_verification_required"
  | "confirmed"
  | "preparing"
  | "ready"
  | "completed"
  | "cancelled";

export type EnquiryOccasion =
  | "Birthday"
  | "Wedding Anniversary"
  | "Engagement"
  | "Wedding"
  | "Other";

export type EnquiryStatus = "new" | "contacted" | "accepted" | "rejected";

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_available: boolean;
  availability_days: number[];
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProductWithCategory extends Product {
  category: Pick<Category, "id" | "name" | "description" | "display_order">;
}

export interface DayHours {
  dow: number;
  label: string;
  open: string;
  close: string;
  is_open: boolean;
}

export interface PickupSlotConfig {
  id: string;
  label: string;
  is_active: boolean;
}

export interface BusinessSettings {
  id: boolean;
  business_name: string;
  phone: string;
  instagram_url: string;
  maps_url: string;
  timezone: string;
  currency: string;
  opening_time: string;
  closing_time: string;
  opening_days: number[];
  upi_id: string | null;
  upi_qr_image_url: string | null;
  logo_url: string | null;
  pickup_slots: PickupSlotConfig[] | string[];
  delivery_enabled: boolean;
  updated_at: string;
  updated_by: string | null;
}

export interface CartItem {
  product_id: string;
  name: string;
  category_name: string;
  price: number;
  quantity: number;
  image_url: string | null;
  is_available: boolean;
  availability_days: number[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  image_url: string | null;
  created_at: string;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  old_status: string | null;
  new_status: string;
  changed_by: string | null;
  note: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: number;
  user_id: string;
  customer_name: string;
  customer_phone: string;
  fulfillment_type: FulfillmentType;
  pickup_date: string | null;
  pickup_slot: string | null;
  delivery_address: string | null;
  delivery_address_details: DeliveryAddressDetails | null;
  delivery_latitude: number | null;
  delivery_longitude: number | null;
  delivery_instructions: string | null;
  delivery_status: DeliveryStatus | null;
  customer_note: string | null;
  subtotal: number;
  delivery_fee: number;
  total_amount: number;
  payment_method: string;
  payment_status: PaymentStatus;
  payment_reference: string | null;
  payment_verified_by: string | null;
  payment_verified_at: string | null;
  status: OrderStatus;
  idempotency_key: string;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
  order_status_history?: OrderStatusHistory[];
}

export interface CustomizedEnquiry {
  id: string;
  user_id: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  occasion: string;
  cake_flavour: string | null;
  cake_size: string | null;
  servings: string | null;
  preferred_date: string | null;
  budget: number | null;
  message: string | null;
  reference_image_path: string | null;
  status: EnquiryStatus;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PriceHistoryEntry {
  id: string;
  product_id: string;
  old_price: number;
  new_price: number;
  changed_by: string | null;
  changed_at: string;
  product?: {
    name: string;
  };
}
