"use client";

import { useState } from "react";

type GiftCardProps = {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  productLink: string;
  status: string;
};

const STATUS_LABELS: Record<string, { text: string; className: string }> = {
  reserved: { text: "Reserved", className: "bg-[#6B5A86] text-white shadow-md" },
  "gift sent": { text: "On its way", className: "bg-lilac-100 text-ink ring-1 ring-plum/25 shadow-md" },
  received: { text: "Received", className: "bg-lilac-100 text-ink ring-1 ring-plum/25 shadow-md" },
  gifted: { text: "Received", className: "bg-lilac-100 text-ink ring-1 ring-plum/25 shadow-md" },
};

export default function GiftCard({
  id,
  name,
  description,
  price,
  image,
  productLink,
  status,
}: GiftCardProps) {
  const [currentStatus, setCurrentStatus] = useState(
    status.trim().toLowerCase()
  );
  const [showConfirm, setShowConfirm] = useState(false);
  const [reserving, setReserving] = useState(false);
  const [message, setMessage] = useState("");
  const [reservationLink, setReservationLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const isAvailable = currentStatus === "available";
  const label = STATUS_LABELS[currentStatus];
  const showImage = image && !imageFailed;

  async function reserveGift() {
    setReserving(true);
    setMessage("");

    try {
      const response = await fetch("/api/reserve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ giftId: id }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(data.error || "Could not reserve this gift.");
        return;
      }

      setShowConfirm(false);
      setCurrentStatus("reserved");
      setReservationLink(`${window.location.origin}/claim/${data.token}`);
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setReserving(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(reservationLink);
      setCopied(true);
    } catch {
      setMessage("Couldn't copy automatically. Please select the link and copy it.");
    }
  }

  return (
    <article className="mb-5 break-inside-avoid rounded-[22px] bg-white p-2.5 shadow-[0_6px_20px_rgba(91,63,140,0.10)]">
      <div className="relative">
        {showImage ? (
          // Product images come from many shops, so a plain <img> is simplest.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={name}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="block h-auto max-h-[420px] w-full rounded-2xl bg-lilac-50 object-contain"
          />
        ) : (
          <div className="flex aspect-[4/5] w-full items-center justify-center rounded-2xl bg-lilac-100">
            <svg
              width="44"
              height="44"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#6B4E9B"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="8" width="18" height="13" rx="2" />
              <path d="M12 8v13M3 12h18" />
              <path d="M12 8c-1.5-3-5-3.5-5-1.2C7 8 9.5 8 12 8zM12 8c1.5-3 5-3.5 5-1.2C17 8 14.5 8 12 8z" />
            </svg>
          </div>
        )}

        {label && (
          <span
            className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1.5 text-xs font-bold ${label.className}`}
          >
            {label.text}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5 px-2 pb-2 pt-3.5">
        <h2 className="font-serif text-[21px] font-semibold leading-tight">
          {name}
        </h2>

        {description && (
          <p className="line-clamp-3 text-sm italic leading-normal text-muted">
            {description}
          </p>
        )}

        {price > 0 && (
          <p className="text-base font-bold">
            ₹{price.toLocaleString("en-IN")}
          </p>
        )}

        {currentStatus === "reserved" && !reservationLink && (
          <p className="text-sm text-muted">Someone&apos;s on it</p>
        )}

        {isAvailable && !showConfirm && (
          <button
            onClick={() => setShowConfirm(true)}
            className="mt-2 min-h-[46px] rounded-[14px] bg-plum font-bold text-white transition-colors hover:bg-plum-dark"
          >
            I&apos;ll gift this
          </button>
        )}

        {isAvailable && showConfirm && (
          <div className="mt-2 rounded-2xl bg-lilac-50 p-4">
            <p className="font-serif text-lg">Reserve this gift?</p>
            <p className="mt-1 text-sm leading-normal text-muted">
              It&apos;ll show as reserved, so nobody else picks the same thing.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={reserveGift}
                disabled={reserving}
                className="min-h-11 flex-1 rounded-xl bg-plum px-4 font-bold text-white hover:bg-plum-dark disabled:opacity-50"
              >
                {reserving ? "Reserving..." : "Yes, reserve it"}
              </button>
              <button
                onClick={() => setShowConfirm(false)}
                disabled={reserving}
                className="min-h-11 rounded-xl border border-lilac-200 bg-white px-4 font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {reservationLink && (
          <div className="mt-2 rounded-2xl bg-lilac-50 p-4">
            <p className="font-serif text-lg">It&apos;s yours to give</p>
            <p className="mt-1 text-sm leading-normal text-muted">
              Save this private link. You&apos;ll use it to tell Deepankita
              once the gift is on its way. Don&apos;t share it.
            </p>
            <label className="sr-only" htmlFor={`link-${id}`}>
              Your private reservation link
            </label>
            <input
              id={`link-${id}`}
              type="text"
              readOnly
              value={reservationLink}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-3 w-full rounded-lg border border-lilac-200 bg-white p-2 text-xs"
            />
            <button
              onClick={copyLink}
              className="mt-2 min-h-11 w-full rounded-xl bg-plum font-bold text-white hover:bg-plum-dark"
            >
              {copied ? "Copied! Keep it safe" : "Copy private link"}
            </button>
          </div>
        )}

        {message && (
          <p className="text-sm text-[#9B2C4A]" role="status">
            {message}
          </p>
        )}

        {productLink && (
          <a
            href={productLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center text-sm font-semibold"
          >
            View product
          </a>
        )}
      </div>
    </article>
  );
}