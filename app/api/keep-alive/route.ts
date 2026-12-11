import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Called once a day by Vercel Cron (see vercel.json).
// One tiny database query, so Supabase sees activity and
// doesn't pause the free project for inactivity.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;

  // Vercel sends "Authorization: Bearer <CRON_SECRET>" with cron requests.
  // Anyone else calling this URL is turned away.
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  }

  const { error } = await supabaseAdmin.from("gifts").select("id").limit(1);

  if (error) {
    console.error("Keep-alive query failed:", error.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}