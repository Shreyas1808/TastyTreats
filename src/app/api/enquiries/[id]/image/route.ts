import { NextResponse } from "next/server";
import {
  createAdminServerClient,
  createCustomerServerClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";

const DESIGNATED_ADMIN_EMAIL = "tastytreatssmg@gmail.com";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const serviceClient = createServiceRoleClient();

  // 1. Check isolated admin session first (used by AdminEnquiriesManager)
  const adminSupabase = await createAdminServerClient();
  if (adminSupabase) {
    const {
      data: { user: adminUser },
    } = await adminSupabase.auth.getUser();

    if (
      adminUser &&
      adminUser.email?.toLowerCase() === DESIGNATED_ADMIN_EMAIL
    ) {
      const [roleRes, enquiryRes] = await Promise.all([
        adminSupabase
          .from("user_roles")
          .select("role")
          .eq("user_id", adminUser.id)
          .eq("role", "admin")
          .maybeSingle(),
        adminSupabase
          .from("customized_enquiries")
          .select("id, reference_image_path")
          .eq("id", id)
          .maybeSingle(),
      ]);

      if (roleRes.data) {
        const enquiry = enquiryRes.data;
        if (!enquiry?.reference_image_path) {
          return NextResponse.json({ error: "Image not found" }, { status: 404 });
        }

        const storageClient = serviceClient ?? adminSupabase;
        const { data: signed, error: signedError } = await storageClient.storage
          .from("enquiry-references")
          .createSignedUrl(enquiry.reference_image_path, 60 * 15);

        if (signedError || !signed?.signedUrl) {
          return NextResponse.json(
            { error: "Unable to generate image URL" },
            { status: 500 }
          );
        }

        return NextResponse.json({ url: signed.signedUrl });
      }
    }
  }

  // 2. Otherwise check isolated customer session (`tt-customer-auth`)
  const customerSupabase = await createCustomerServerClient();
  if (!customerSupabase) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user: customerUser },
  } = await customerSupabase.auth.getUser();

  if (!customerUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: enquiry, error } = await customerSupabase
    .from("customized_enquiries")
    .select("id, user_id, reference_image_path")
    .eq("id", id)
    .eq("user_id", customerUser.id)
    .maybeSingle();

  if (error || !enquiry?.reference_image_path) {
    return NextResponse.json({ error: "Image not found" }, { status: 404 });
  }

  const storageClient = serviceClient ?? customerSupabase;
  const { data: signed, error: signedError } = await storageClient.storage
    .from("enquiry-references")
    .createSignedUrl(enquiry.reference_image_path, 60 * 15);

  if (signedError || !signed?.signedUrl) {
    return NextResponse.json(
      { error: "Unable to generate image URL" },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: signed.signedUrl });
}
