import Link from "next/link";

// Shared frame for the smaller pages (claim, confirm receipt, results,
// login, admin): lilac background, the logo, and a centred column.
// Pass `wide` for pages that need more room (the admin page).
export default function LilacShell({
  children,
  wide = false,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-screen bg-background text-ink">
      <header className="mx-auto flex max-w-[1240px] items-center px-5 py-6 sm:px-8">
        <Link
          href="/registry"
          className="font-serif text-[22px] font-semibold text-ink no-underline hover:text-ink"
        >
          stuff i want but could never buy for myself
        </Link>
      </header>
      <main
        className={`mx-auto flex w-full flex-col gap-6 px-5 pb-16 pt-4 sm:pt-10 ${
          wide ? "max-w-5xl" : "max-w-xl"
        }`}
      >
        {children}
      </main>
    </div>
  );
}

// A friendly full message, used for broken, expired or used links.
export function MessageCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl bg-white p-8 text-center shadow-[0_10px_30px_rgba(91,63,140,0.12)] sm:p-10">
      <svg
        width="40"
        height="40"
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
      <h1 className="font-serif text-3xl leading-tight">{title}</h1>
      <div className="flex flex-col items-center gap-3 leading-relaxed text-muted">
        {children}
      </div>
    </div>
  );
}