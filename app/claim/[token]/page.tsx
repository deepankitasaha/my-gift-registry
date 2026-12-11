import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import LilacShell, { MessageCard } from "@/components/LilacShell";
import MarkGiftedButton from "./MarkGiftedButton";

type ClaimPageProps = {
  params: Promise<{ token: string }>;
};

function BrokenLink() {
  return (
    <LilacShell>
      <MessageCard title="This link doesn't work">
        <p>
          It may have been copied incompletely, or the reservation was
          cancelled. Check you have the whole link.
        </p>
        <Link href="/registry" className="inline-flex min-h-11 items-center font-bold">
          Back to the wishlist
        </Link>
      </MessageCard>
    </LilacShell>
  );
}

export default async function ClaimPage({ params }: ClaimPageProps) {
  const { token } = await params;

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return <BrokenLink />;
  }

  const { data: gift, error } = await supabaseAdmin
    .from("gifts")
    .select("name, description, price, status")
    .eq("reservation_token", token)
    .maybeSingle();

  if (error) {
    throw new Error("Could not load this reservation.");
  }

  if (!gift) {
    return <BrokenLink />;
  }

  const status = gift.status as string;
  const isReceived = status === "Received" || status === "Gifted";

  const chip =
    status === "Reserved"
      ? { text: "Reserved by you", className: "bg-[#6B5A86] text-white" }
      : status === "Gift Sent"
        ? { text: "On its way", className: "bg-lilac-100 text-ink" }
        : isReceived
          ? { text: "Received", className: "bg-lilac-100 text-ink" }
          : { text: status, className: "bg-lilac-100 text-ink" };

  return (
    <LilacShell>
      <div className="flex flex-col gap-3">
        <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-muted">
          Your reservation
        </p>
        <h1 className="font-serif text-[40px] font-normal leading-[1.05] tracking-[-0.01em] sm:text-[52px]">
          A gift for <em className="text-plum">Deepankita</em>
        </h1>
      </div>

      <section className="flex flex-col gap-3 rounded-3xl bg-white p-6 shadow-[0_10px_30px_rgba(91,63,140,0.12)] sm:p-8">
        <span
          className={`self-start rounded-full px-3 py-1.5 text-xs font-bold ${chip.className}`}
        >
          {chip.text}
        </span>

        <h2 className="font-serif text-2xl font-semibold leading-tight">{gift.name}</h2>

        {gift.description && (
          <p className="line-clamp-4 text-sm italic leading-normal text-muted">
            {gift.description}
          </p>
        )}

        {typeof gift.price === "number" && gift.price > 0 && (
          <p className="text-lg font-bold">₹{gift.price.toLocaleString("en-IN")}</p>
        )}

        <div className="my-1 h-px bg-lilac-100" />

        {status === "Reserved" && (
          <>
            <p className="leading-relaxed text-muted">
              Once you&apos;ve given or sent her the gift, let her know here:
            </p>
            <MarkGiftedButton token={token} />
          </>
        )}

        {status === "Gift Sent" && (
          <>
            <p className="rounded-2xl bg-lilac-50 p-4 font-semibold text-plum-dark">
              You&apos;ve marked this gift as sent! Good job, ma.
            </p>
            <p className="text-sm leading-relaxed text-muted">
              She&apos;s been emailed to confirm when it arrives. If she
              didn&apos;t get the email, you can send it again.
            </p>
            <MarkGiftedButton token={token} alreadySent />
          </>
        )}

        {isReceived && (
          <p className="rounded-2xl bg-lilac-50 p-4 font-semibold text-plum-dark">
            She got it! Thank you for being so thoughtful.
          </p>
        )}

        {status === "Available" && (
          <p className="leading-relaxed text-muted">
            This reservation is no longer active.
          </p>
        )}
      </section>

      <Link href="/registry" className="inline-flex min-h-11 items-center self-center font-bold">
        Back to the wishlist
      </Link>
    </LilacShell>
  );
}