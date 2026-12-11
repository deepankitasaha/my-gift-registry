
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createSupabaseServerClient } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();

    const { data: authData, error: authError } =
  await supabase.auth.getClaims();

const claims = authData?.claims;

    if (authError || !claims?.sub) {
      return NextResponse.json(
        { error: "Please sign in first." },
        { status: 401 }
      );
    }

    if (
      !process.env.ADMIN_USER_ID ||
      claims.sub !== process.env.ADMIN_USER_ID
    ) {
      return NextResponse.json(
        { error: "You are not authorized to add gifts." },
        { status: 403 }
      );
    }

    const body = await request.json();

    const name =
      typeof body.name === "string" ? body.name.trim() : "";

    const description =
      typeof body.description === "string"
        ? body.description.trim()
        : "";

    const imageUrl =
      typeof body.image_url === "string"
        ? body.image_url.trim()
        : "";

    const productLink =
      typeof body.product_link === "string"
        ? body.product_link.trim()
        : "";

    const price = body.price;

    if (!name || name.length > 200) {
      return NextResponse.json(
        { error: "Enter a product name of up to 200 characters." },
        { status: 400 }
      );
    }

    if (
      price !== null &&
      price !== undefined &&
      (typeof price !== "number" ||
        !Number.isFinite(price) ||
        price < 0)
    ) {
      return NextResponse.json(
        { error: "Price must be a valid, non-negative number." },
        { status: 400 }
      );
    }

    function validHttpUrl(value: string) {
      if (!value) return true;

      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    }

    if (!validHttpUrl(imageUrl) || !validHttpUrl(productLink)) {
      return NextResponse.json(
        { error: "Image and product links must be valid HTTP or HTTPS URLs." },
        { status: 400 }
      );
    }

    const { data: gift, error } = await supabaseAdmin
  .from("gifts")
  .insert({
    name,
    description: description || null,
    price: price ?? null,
    image_url: imageUrl || null,
    product_link: productLink || null,
    status: "Available",
  })
  .select("id")
  .single();

    if (error) {
  console.error("Admin gift creation failed:", {
    message: error.message,
    code: error.code,
    details: error.details,
    hint: error.hint,
  });

  return NextResponse.json(
    {
      error: "Could not save the gift.",
      details:
        process.env.NODE_ENV === "development"
          ? error.message
          : undefined,
    },
    { status: 500 }
  );
}

    return NextResponse.json({
      success: true,
      id: gift.id,
      message: "Gift saved successfully!",
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }
}
