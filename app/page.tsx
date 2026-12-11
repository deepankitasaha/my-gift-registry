import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6">
      <h1 className="text-5xl font-bold">
        My Gift Registry 🎁
      </h1>

      <p className="text-lg text-gray-600">
        Welcome to my wishlist!
      </p>

      <Link
        href="/registry"
        className="rounded-lg bg-black px-6 py-3 text-white"
        >
        View Registry
      </Link>
    </main>
  );
}