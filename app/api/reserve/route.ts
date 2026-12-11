
import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (!siteUrl) {
    return NextResponse.json(
      { error: "Server configuration error." },
      { status: 500 }
    );
  }

  if (origin && origin !== new URL(siteUrl).origin) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const giftId = body.giftId;

    if (
      typeof giftId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(giftId)
    ) {
      return NextResponse.json(
        { error: "Invalid gift ID." },
        { status: 400 }
      );
    }



    // Generate a private, unpredictable reservation token.
    const token = randomBytes(32).toString("hex");

    // Reserve only if the gift is still Available.
    const { data, error } = await supabaseAdmin
      .from("gifts")
      .update({
        status: "Reserved",
        claimed_at: new Date().toISOString(),
        reservation_token: token,
      })
      .eq("id", giftId)
      .eq("status", "Available")
      .select("id")
      .maybeSingle();

    if (error) {
  console.error("Reservation failed:", error);
  return NextResponse.json(
    { error: "Could not reserve this gift. Please try again." },
    { status: 500 }
  );
}

if (!data) {
  console.error("Reservation update matched no rows.", {
    giftId,
  });

  return NextResponse.json(
    { error: "This gift is no longer available. Please refresh the registry." },
    { status: 409 }
  );
}

    return NextResponse.json({
      success: true,
      token,
      message: "Gift reserved successfully!",
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }
}
