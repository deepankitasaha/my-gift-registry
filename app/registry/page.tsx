import { supabase } from "@/lib/supabase";
import GiftCard from "@/components/GiftCard";

// Always load fresh data, so a reservation shows up straight away
// (otherwise the deployed site could show a copy made at build time).
export const dynamic = "force-dynamic";

function normalise(status: string | null): string {
  return (status ?? "").trim().toLowerCase();
}

export default async function RegistryPage() {
  const { data: gifts, error } = await supabase
    .from("gifts")
    .select("id, name, description, price, image_url, product_link, status, created_at")
    .order("created_at", { ascending: false });

  const list = gifts ?? [];
  const total = list.length;
  const cameTrue = list.filter((g) =>
    ["received", "gifted"].includes(normalise(g.status))
  ).length;
  const available = list.filter((g) => normalise(g.status) === "available").length;
  const reserved = list.filter((g) => normalise(g.status) === "reserved").length;
  const onTheWay = list.filter((g) => normalise(g.status) === "gift sent").length;
  const percent = total ? Math.round((cameTrue / total) * 100) : 0;

  const summary = [
    available && `${available} still available`,
    reserved && `${reserved} reserved`,
    onTheWay && `${onTheWay} on the way`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="min-h-screen bg-background text-ink">
      <header className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <span className="font-serif text-[22px] font-semibold">
                              stuff i want but would or could never buy for myself teehee
        </span>
        <a
          href="#gifts"
          className="inline-flex min-h-11 items-center text-[15px] font-bold"
        >
          See the gifts
        </a>
      </header>

      <section className="mx-auto flex max-w-[1240px] flex-wrap items-end gap-10 px-5 pb-12 pt-6 sm:px-8 sm:pt-10">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-[18px]">
          <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-muted">
                        Deepu&apos;s gift registry
          </p>
          <h1 className="font-serif text-[52px] font-normal leading-none tracking-[-0.02em] sm:text-[76px]">
            Soft wishes,
            <br />
            <em className="text-plum">gently kept</em>
          </h1>
          <p className="max-w-[520px] text-lg leading-relaxed text-muted">
                       i wish for these things so you know what you have to do.
            Reserving it hides it from everyone else, so no two people send
            the same thing.
          </p>
        </div>

        {total > 0 && (
          <div className="flex flex-[1_1_300px] flex-col gap-3.5 rounded-3xl bg-white p-6 shadow-[0_10px_30px_rgba(91,63,140,0.12)]">
            <p className="font-serif text-[22px]">
              {cameTrue} of {total} {total === 1 ? "wish" : "wishes"} came true
            </p>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-lilac-100"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Wishes that came true"
            >
              <div
                className="h-full rounded-full bg-plum"
                style={{ width: `${percent}%` }}
              />
            </div>
            {summary && <p className="text-sm text-muted">{summary}</p>}
          </div>
        )}
      </section>

      <main id="gifts" className="mx-auto max-w-[1240px] px-5 pb-16 sm:px-8">
        {error ? (
          <div className="rounded-3xl bg-white p-8 text-center">
            <p className="font-serif text-2xl">The wishlist didn&apos;t load</p>
            <p className="mt-2 text-muted">
              Please refresh the page in a moment.
            </p>
          </div>
        ) : total === 0 ? (
          <div className="rounded-3xl bg-white p-10 text-center">
            <p className="font-serif text-2xl">No wishes yet</p>
            <p className="mt-2 text-muted">Check back soon.</p>
          </div>
        ) : (
          <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 xl:columns-4">
            {list.map((gift) => (
              <GiftCard
                key={gift.id}
                id={gift.id}
                name={gift.name}
                description={gift.description ?? ""}
                price={gift.price ?? 0}
                image={gift.image_url ?? ""}
                productLink={gift.product_link ?? ""}
                status={gift.status ?? ""}
              />
            ))}
          </div>
        )}
      </main>

      <footer className="px-8 pb-10 pt-7 text-center font-serif text-[19px] italic text-muted">
        Every little thing is loved. Thank you.
      </footer>
    </div>
  );
}