import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import LilacShell, { MessageCard } from "@/components/LilacShell";

type PageProps = {
  params: Promise<{ token: string }>;
};

function LinkUnavailable() {
  return (
    <LilacShell>
      <MessageCard title="This link has already been used">
        <p>
          Confirmation links work once and last 7 days. This gift may already
          be marked as received, or the link has expired.
        </p>
        <Link href="/registry" className="inline-flex min-h-11 items-center font-bold">
          See the wishlist
        </Link>
      </MessageCard>
    </LilacShell>
  );
}

export default async function ConfirmReceiptPage({ params }: PageProps) {
  const { token } = await params;

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return <LinkUnavailable />;
  }

  const { data: gift, error } = await supabaseAdmin
    .from("gifts")
    .select("id, name, status, receipt_token_expires_at")
    .eq("receipt_confirmation_token", token)
    .maybeSingle();

  if (error) {
    throw new Error("Could not load this confirmation link.");
  }

  const expired =
    !gift?.receipt_token_expires_at ||
    new Date(gift.receipt_token_expires_at).getTime() < new Date().getTime();

  if (!gift || expired || gift.status !== "Gift Sent") {
    return <LinkUnavailable />;
  }

  return (
    <LilacShell>
      <div className="flex flex-col gap-3">
        <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-muted">
          A gift is on its way
        </p>
        <h1 className="font-serif text-[40px] font-normal leading-[1.05] tracking-[-0.01em] sm:text-[52px]">
          Did it <em className="text-plum">arrive?</em>
        </h1>
      </div>

      <section className="flex flex-col gap-4 rounded-3xl bg-white p-6 shadow-[0_10px_30px_rgba(91,63,140,0.12)] sm:p-8">
        <p className="text-muted">Someone marked this gift as sent:</p>
        <h2 className="font-serif text-2xl font-semibold leading-tight">{gift.name}</h2>
        <p className="rounded-2xl bg-lilac-50 p-4 text-sm leading-relaxed text-muted">
          Only confirm once it has actually reached you. This can&apos;t be undone.
        </p>

        <form action="/api/confirm-receipt" method="POST">
          <input type="hidden" name="token" value={token} />
          <button
            type="submit"
            className="min-h-[50px] w-full rounded-[14px] bg-plum px-6 font-bold text-white hover:bg-plum-dark"
          >
            Yes, I received it
          </button>
        </form>
      </section>
    </LilacShell>
  );
}