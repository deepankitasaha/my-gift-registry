import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { Resend } from "resend";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

// How long the receipt-confirmation link stays valid.
const RECEIPT_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Minimum wait between two confirmation emails for the same gift.
const EMAIL_COOLDOWN_MS = 10 * 60 * 1000;
// Most confirmation emails that can ever be sent for one gift.
const MAX_EMAILS_PER_GIFT = 5;

function json(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status });
}

export async function POST(request: NextRequest) {
  // ---- Origin check -------------------------------------------------------
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (!siteUrl) {
    return json({ error: "Server configuration error." }, 500);
  }

  let expectedOrigin: string;

  try {
    expectedOrigin = new URL(siteUrl).origin;
  } catch {
    return json({ error: "Server configuration error." }, 500);
  }

  const origin = request.headers.get("origin");

  if (origin && origin !== expectedOrigin) {
    return json({ error: "Invalid request origin." }, 403);
  }

  // ---- Read and validate the token ---------------------------------------
  let token: unknown;

  try {
    const body = await request.json();
    token = body?.token;
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
    return json({ error: "Invalid reservation link." }, 400);
  }

  const ownerEmail = process.env.GIFT_REGISTRY_OWNER_EMAIL;
  const apiKey = process.env.RESEND_API_KEY;

  if (!ownerEmail || !apiKey) {
    console.error("Missing email configuration.");
    return json({ error: "Email service is not configured." }, 500);
  }

  try {
    // ---- Look up the gift -------------------------------------------------
    const { data: gift, error: lookupError } = await supabaseAdmin
      .from("gifts")
      .select(
        "id, name, status, receipt_confirmation_token, receipt_token_expires_at, receipt_email_count, receipt_email_last_sent_at"
      )
      .eq("reservation_token", token)
      .maybeSingle();

    if (lookupError) {
      console.error("Gift lookup failed:", lookupError.message);
      return json({ error: "Could not find the reservation." }, 500);
    }

    if (!gift) {
      return json({ error: "Reservation not found." }, 404);
    }

    if (gift.status !== "Reserved" && gift.status !== "Gift Sent") {
      return json({ error: "This gift has already been processed." }, 409);
    }

    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const previousCount: number = gift.receipt_email_count ?? 0;
    const previousSentAt: string | null =
      gift.receipt_email_last_sent_at ?? null;

    // ---- Resend limits ----------------------------------------------------
    if (previousCount >= MAX_EMAILS_PER_GIFT) {
      return json(
        {
          error:
            "The confirmation email has already been sent several times, so it can't be sent again. Please contact Deepankita directly.",
          emailSent: false,
          markedSent: gift.status === "Gift Sent",
        },
        429
      );
    }

    if (previousSentAt) {
      const nextAllowedAt =
        new Date(previousSentAt).getTime() + EMAIL_COOLDOWN_MS;

      if (nextAllowedAt > now) {
        const minutes = Math.ceil((nextAllowedAt - now) / 60000);
        return json(
          {
            error: `The confirmation email was sent a moment ago. You can send it again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
            emailSent: false,
            markedSent: true,
          },
          429
        );
      }
    }

    // ---- Receipt token: reuse if still valid, otherwise make a new one ---
    const existingToken = gift.receipt_confirmation_token;
    const existingExpiry = gift.receipt_token_expires_at;

    const tokenIsUsable =
      gift.status === "Gift Sent" &&
      typeof existingToken === "string" &&
      typeof existingExpiry === "string" &&
      new Date(existingExpiry).getTime() > now;

    const receiptToken: string = tokenIsUsable
      ? existingToken
      : randomBytes(32).toString("hex");

    const expiresAt: string = tokenIsUsable
      ? existingExpiry
      : new Date(now + RECEIPT_TOKEN_TTL_MS).toISOString();

    // ---- Claim this send in the database ---------------------------------
    // One conditional update does everything. It only succeeds if nobody
    // else changed the gift since we read it (same status, same email
    // count), so two clicks at the same moment can't both send an email.
    const update: Record<string, unknown> = {
      receipt_email_count: previousCount + 1,
      receipt_email_last_sent_at: nowIso,
    };

    if (gift.status === "Reserved") {
      update.status = "Gift Sent";
      update.sent_at = nowIso;
      update.received_at = null;
    }

    if (!tokenIsUsable) {
      update.receipt_confirmation_token = receiptToken;
      update.receipt_token_expires_at = expiresAt;
    }

    const { data: claimed, error: claimError } = await supabaseAdmin
      .from("gifts")
      .update(update)
      .eq("id", gift.id)
      .eq("status", gift.status)
      .eq("receipt_email_count", previousCount)
      .select("id")
      .maybeSingle();

    if (claimError) {
      console.error("Gift status update failed:", claimError.message);
      return json(
        { error: "Could not update the gift. Please try again." },
        500
      );
    }

    if (!claimed) {
      return json(
        {
          error:
            "This gift was just updated, possibly from another tab. Please refresh the page.",
        },
        409
      );
    }

    // ---- Send the email ---------------------------------------------------
    const confirmationUrl = `${siteUrl.replace(/\/$/, "")}/confirm-receipt/${receiptToken}`;

    const expiryText = new Date(expiresAt).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });

    let emailFailed = false;

    try {
      const resend = new Resend(apiKey);
      const { error: emailError } = await resend.emails.send({
        from: "Gift Registry <onboarding@resend.dev>",
        to: [ownerEmail],
        subject: "Please confirm your gift receipt",
        text:
          `The gifter marked "${gift.name}" as sent.\n\n` +
          `Confirm receipt only after the gift has actually reached you:\n` +
          `${confirmationUrl}\n\n` +
          `This link expires on ${expiryText} (IST).`,
      });

      if (emailError) {
        console.error("Receipt email failed:", emailError.message);
        emailFailed = true;
      }
    } catch (error) {
      console.error("Receipt email threw:", error);
      emailFailed = true;
    }

    if (emailFailed) {
      // Give the send back, so the visitor can retry straight away.
      // The gift stays "Gift Sent": the gifter really did send it.
      const { error: rollbackError } = await supabaseAdmin
        .from("gifts")
        .update({
          receipt_email_count: previousCount,
          receipt_email_last_sent_at: previousSentAt,
        })
        .eq("id", gift.id)
        .eq("receipt_email_count", previousCount + 1);

      if (rollbackError) {
        console.error("Email-claim rollback failed:", rollbackError.message);
      }

      return json(
        {
          error:
            "Your gift is marked as sent, but the confirmation email didn't go through. Please try sending it again.",
          emailSent: false,
          markedSent: true,
        },
        502
      );
    }

    return json({
      success: true,
      emailSent: true,
      markedSent: true,
    });
  } catch (error) {
    console.error("Mark gift sent failed:", error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
}