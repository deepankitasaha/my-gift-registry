
import { NextRequest, NextResponse } from "next/server";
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

  let expectedOrigin: string;

  try {
    expectedOrigin = new URL(siteUrl).origin;
  } catch {
    return NextResponse.json(
      { error: "Server configuration error." },
      { status: 500 }
    );
  }

  if (origin && origin !== expectedOrigin) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  try {

    const formData = await request.formData();
    const token = formData.get("token");

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/i.test(token)
    ) {
      return NextResponse.json(
        { error: "Invalid confirmation link." },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from("gifts")
      .update({
        status: "Received",
        received_at: new Date().toISOString(),
        receipt_confirmation_token: null,
        receipt_token_expires_at: null,
      })
      .eq("receipt_confirmation_token", token)
      .eq("status", "Gift Sent")
      .gt("receipt_token_expires_at", new Date().toISOString())
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("Receipt confirmation failed:", error.message);
      return NextResponse.json(
        { error: "Could not confirm receipt. Please try again." },
        { status: 500 }
      );
    }

    if (!data) {
      return new NextResponse(
        "<!doctype html><html><body><h1>Link expired or already used</h1><p>This gift may already be confirmed, or the link has expired.</p></body></html>",
        {
          status: 410,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }
      );
    }

    return new NextResponse(
      "<!doctype html><html><body><h1>Gift received!</h1><p>Your confirmation has been saved. Thank you!</p></body></html>",
      {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid request." },
      { status: 400 }
    );
  }
}
