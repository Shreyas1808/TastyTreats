import { NextResponse } from "next/server";
import { createCustomerServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

interface DeliveryOrderPayload {
  full_name?: string;
  mobile_number?: string;
  house_flat?: string;
  street_area?: string;
  landmark?: string | null;
  city?: string;
  pincode?: string;
  delivery_instructions?: string | null;
  delivery_latitude?: number | null;
  delivery_longitude?: number | null;
  idempotency_key?: string;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createCustomerServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Unable to initialize database session." },
      { status: 500 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication is required before placing a delivery order." },
      { status: 401 }
    );
  }

  let body: DeliveryOrderPayload;
  try {
    body = (await request.json()) as DeliveryOrderPayload;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const fullName = (body.full_name ?? "").trim();
  const mobileNumber = (body.mobile_number ?? "").trim();
  const houseFlat = (body.house_flat ?? "").trim();
  const streetArea = (body.street_area ?? "").trim();
  const landmark = body.landmark ? body.landmark.trim() : null;
  const city = (body.city ?? "").trim();
  const pincode = (body.pincode ?? "").trim();
  const instructions = body.delivery_instructions
    ? body.delivery_instructions.trim()
    : null;

  if (fullName.length < 2) {
    return NextResponse.json({ error: "Full name is required." }, { status: 400 });
  }
  if (mobileNumber.replace(/[^0-9]/g, "").length < 10) {
    return NextResponse.json(
      { error: "Valid 10-digit mobile number is required." },
      { status: 400 }
    );
  }
  if (!houseFlat || streetArea.length < 3 || city.length < 2) {
    return NextResponse.json(
      { error: "Complete delivery address fields are required." },
      { status: 400 }
    );
  }
  if (!/^\d{6}$/.test(pincode)) {
    return NextResponse.json(
      { error: "Valid 6-digit pincode is required." },
      { status: 400 }
    );
  }

  const lat =
    typeof body.delivery_latitude === "number" &&
    Number.isFinite(body.delivery_latitude) &&
    body.delivery_latitude >= -90 &&
    body.delivery_latitude <= 90
      ? Number(body.delivery_latitude.toFixed(6))
      : null;

  const lng =
    typeof body.delivery_longitude === "number" &&
    Number.isFinite(body.delivery_longitude) &&
    body.delivery_longitude >= -180 &&
    body.delivery_longitude <= 180
      ? Number(body.delivery_longitude.toFixed(6))
      : null;

  const idempotencyKey =
    body.idempotency_key &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      body.idempotency_key
    )
      ? body.idempotency_key
      : crypto.randomUUID();

  const formattedAddress = [
    houseFlat,
    streetArea,
    landmark ? (/^near\b/i.test(landmark) ? landmark : `Near ${landmark}`) : null,
    city,
    `PIN ${pincode}`,
  ]
    .filter(Boolean)
    .join(", ");

  const deliveryAddressDetails = {
    full_name: fullName,
    mobile_number: mobileNumber,
    house_flat: houseFlat,
    street_area: streetArea,
    landmark,
    city,
    pincode,
  };

  // Persist customer phone onto profile if missing
  await supabase
    .from("profiles")
    .update({ full_name: fullName, phone: mobileNumber })
    .eq("id", user.id);

  // Call extended create_order RPC with p_delivery_address_details (JSONB) & p_delivery_instructions (TEXT)
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "create_order",
    {
      p_customer_name: fullName,
      p_customer_phone: mobileNumber,
      p_fulfillment_type: "delivery",
      p_pickup_date: null,
      p_pickup_slot: null,
      p_delivery_address: formattedAddress,
      p_delivery_latitude: lat,
      p_delivery_longitude: lng,
      p_customer_note: instructions,
      p_idempotency_key: idempotencyKey,
      p_delivery_address_details: deliveryAddressDetails,
      p_delivery_instructions: instructions,
    }
  );

  if (rpcError) {
    return NextResponse.json(
      { error: rpcError.message || "Failed to create delivery order." },
      { status: 400 }
    );
  }

  const firstRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
  const orderId =
    typeof firstRow === "string"
      ? firstRow
      : ((firstRow as { order_id?: string; id?: string } | null)?.order_id ??
        (firstRow as { id?: string } | null)?.id ??
        null);

  if (!orderId) {
    return NextResponse.json(
      { error: "Order created but order ID could not be resolved." },
      { status: 500 }
    );
  }

  const { data: fullOrder } = await supabase
    .from("orders")
    .select("*, order_items (*), order_status_history (*)")
    .eq("id", orderId)
    .single();

  return NextResponse.json({ order: fullOrder }, { status: 201 });
}
