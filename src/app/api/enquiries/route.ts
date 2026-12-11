import { NextResponse } from "next/server";
import {
  createCustomerServerClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getKolkataDateInfo } from "@/lib/utils/format";

const ALLOWED_OCCASIONS = new Set([
  "Birthday",
  "Wedding Anniversary",
  "Engagement",
  "Wedding",
  "Other",
]);

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured yet." },
      { status: 503 }
    );
  }

  const supabase = await createCustomerServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Unable to initialize server database client." },
      { status: 500 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form payload." }, { status: 400 });
  }

  const customerName = String(formData.get("customer_name") ?? "").trim();
  const customerPhone = String(formData.get("customer_phone") ?? "").trim();
  const customerEmail = String(formData.get("customer_email") ?? "").trim();
  const occasion = String(formData.get("occasion") ?? "").trim();
  const cakeFlavour = String(formData.get("cake_flavour") ?? "").trim();
  const cakeSize = String(formData.get("cake_size") ?? "").trim();
  const servings = String(formData.get("servings") ?? "").trim();
  const preferredDate = String(formData.get("preferred_date") ?? "").trim();
  const budgetRaw = String(formData.get("budget") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();
  const referenceImage = formData.get("reference_image");

  if (customerName.length < 2) {
    return NextResponse.json({ error: "Customer name is required." }, { status: 400 });
  }
  if (customerPhone.replace(/[^0-9]/g, "").length < 10) {
    return NextResponse.json(
      { error: "Valid 10-digit contact number is required." },
      { status: 400 }
    );
  }
  if (!customerEmail.includes("@")) {
    return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
  }
  if (!ALLOWED_OCCASIONS.has(occasion)) {
    return NextResponse.json({ error: "Invalid occasion selected." }, { status: 400 });
  }
  if (cakeFlavour.length < 2) {
    return NextResponse.json({ error: "Preferred flavour is required." }, { status: 400 });
  }
  if (cakeSize.length < 1) {
    return NextResponse.json(
      { error: "Approximate cake weight or size is required." },
      { status: 400 }
    );
  }
  if (message.length < 5) {
    return NextResponse.json(
      { error: "Please provide a brief design or theme description." },
      { status: 400 }
    );
  }

  const istToday = getKolkataDateInfo().dateStr;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || preferredDate < istToday) {
    return NextResponse.json(
      { error: "Required date must be today or a future date." },
      { status: 400 }
    );
  }

  const budget = Number(budgetRaw);
  if (!Number.isFinite(budget) || budget <= 0 || budget > 500000) {
    return NextResponse.json(
      { error: "Please enter a valid budget amount in INR." },
      { status: 400 }
    );
  }

  // Validate optional reference image
  let uploadedImagePath: string | null = null;
  const serviceClient = createServiceRoleClient();

  if (referenceImage instanceof File && referenceImage.size > 0) {
    if (!ALLOWED_IMAGE_TYPES.has(referenceImage.type)) {
      return NextResponse.json(
        { error: "Reference image must be PNG, JPEG, or WebP." },
        { status: 400 }
      );
    }
    if (referenceImage.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Reference image must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const ext =
      referenceImage.type === "image/png"
        ? "png"
        : referenceImage.type === "image/webp"
          ? "webp"
          : "jpg";
    // Uses signed-in user's ID as the first storage folder
    const ownerFolder = user ? user.id : "guest";
    const filePath = `${ownerFolder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const arrayBuffer = await referenceImage.arrayBuffer();

    const storageClient = user ? supabase : serviceClient;
    if (!storageClient) {
      return NextResponse.json(
        {
          error:
            "Please sign in with Google to upload reference images.",
        },
        { status: 401 }
      );
    }

    const { error: uploadError } = await storageClient.storage
      .from("enquiry-references")
      .upload(filePath, Buffer.from(arrayBuffer), {
        contentType: referenceImage.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Image upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    uploadedImagePath = filePath;
  }

  const insertPayload = {
    user_id: user?.id ?? null,
    customer_name: customerName,
    customer_email: customerEmail,
    customer_phone: customerPhone,
    occasion,
    cake_flavour: cakeFlavour,
    cake_size: cakeSize,
    servings: servings || null,
    preferred_date: preferredDate,
    budget: Math.round(budget * 100) / 100,
    message,
    reference_image_path: uploadedImagePath,
    status: "new",
  };

  // Authenticated users insert via RLS-enforced client; guests insert via validated service-role client
  const dbClient = user ? supabase : serviceClient;
  if (!dbClient) {
    return NextResponse.json(
      {
        error: "Please sign in with Google to submit your cake enquiry.",
      },
      { status: 401 }
    );
  }

  const { data, error } = await dbClient
    .from("customized_enquiries")
    .insert(insertPayload)
    .select("id, status, created_at")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message || "Failed to save cake enquiry." },
      { status: 500 }
    );
  }

  return NextResponse.json({ enquiry: data }, { status: 201 });
}
