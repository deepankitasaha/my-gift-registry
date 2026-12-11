"use client";

import { useState } from "react";

type MarkGiftedButtonProps = {
  token: string;
  alreadySent?: boolean;
};

type Tone = "error" | "warning";

export default function MarkGiftedButton({
  token,
  alreadySent = false,
}: MarkGiftedButtonProps) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<Tone>("error");
  const [success, setSuccess] = useState(false);
  // True once the gift is "Gift Sent", even if the email failed,
  // so the button switches to "Resend confirmation email".
  const [sent, setSent] = useState(alreadySent);

  async function markAsGifted() {
    if (loading) return;

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/mark-gifted", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      let data: {
        error?: string;
        emailSent?: boolean;
        markedSent?: boolean;
      } = {};

      try {
        data = await response.json();
      } catch {
        // Non-JSON response; fall through to the generic message.
      }

      if (data.markedSent) {
        setSent(true);
      }

      if (response.ok && data.emailSent) {
        setSuccess(true);
        return;
      }

      // Gift is marked as sent but the email didn't go (failed or cooldown):
      // that's a softer warning, not a hard error.
      setTone(data.markedSent ? "warning" : "error");
      setMessage(data.error || "Could not update the gift. Please try again.");
    } catch {
      setTone("error");
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <p
        className="rounded-2xl bg-lilac-50 p-4 font-semibold text-plum-dark"
        role="status"
      >
        {alreadySent
          ? "Sent again! She'll get a fresh confirmation email."
          : "You've marked this gift as sent! Good job, ma."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        onClick={markAsGifted}
        disabled={loading}
        className={
          sent
            ? "min-h-[46px] rounded-[14px] border border-lilac-200 bg-white px-5 font-bold text-plum-dark hover:bg-lilac-50 disabled:opacity-50"
            : "min-h-[46px] rounded-[14px] bg-plum px-5 font-bold text-white hover:bg-plum-dark disabled:opacity-50"
        }
      >
        {loading
          ? "Sending..."
          : sent
            ? "Resend confirmation email"
            : "I've sent this gift"}
      </button>

      {message && (
        <p
          className={`rounded-xl p-3 text-sm ${
            tone === "warning"
              ? "bg-[#FBF1DE] text-[#7A4B0F]"
              : "bg-[#FBE4EA] text-[#8E2443]"
          }`}
          role="status"
        >
          {message}
        </p>
      )}
    </div>
  );
}