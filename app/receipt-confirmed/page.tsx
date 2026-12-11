import Link from "next/link";
import LilacShell, { MessageCard } from "@/components/LilacShell";

type PageProps = {
  searchParams: Promise<{ result?: string }>;
};

export default async function ReceiptConfirmedPage({ searchParams }: PageProps) {
  const { result } = await searchParams;

  if (result === "ok") {
    return (
      <LilacShell>
        <MessageCard title="Gift received!">
          <p>
            It&apos;s now marked as received on your wishlist. Time to say
            a big thank you.
          </p>
          <Link href="/registry" className="inline-flex min-h-11 items-center font-bold">
            See your wishlist
          </Link>
        </MessageCard>
      </LilacShell>
    );
  }

  if (result === "error") {
    return (
      <LilacShell>
        <MessageCard title="That didn't save">
          <p>
            Something went wrong. Go back to the email and open the link
            again to try once more.
          </p>
        </MessageCard>
      </LilacShell>
    );
  }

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