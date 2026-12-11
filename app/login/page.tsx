"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import LilacShell from "@/components/LilacShell";

const inputClass =
  "w-full rounded-xl border border-lilac-200 bg-lilac-50 px-4 py-3 text-ink placeholder:text-muted/60 focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum/20";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setMessage("Login failed. Check your email and password.");
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setMessage("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <LilacShell>
      <div className="flex flex-col gap-3">
        <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-muted">
          Just for Deepu
        </p>
        <h1 className="font-serif text-[40px] font-normal leading-[1.05] tracking-[-0.01em] sm:text-[52px]">
          Welcome <em className="text-plum">back</em>
        </h1>
      </div>

      <form
        onSubmit={handleLogin}
        className="flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-[0_10px_30px_rgba(91,63,140,0.12)] sm:p-8"
      >
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="text-sm font-bold">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
            placeholder="you@example.com"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="password" className="text-sm font-bold">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            placeholder="Your password"
          />
        </div>

        {message && (
          <p className="rounded-xl bg-[#FBE4EA] p-3 text-sm text-[#8E2443]" role="alert">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="min-h-[50px] rounded-[14px] bg-plum px-5 font-bold text-white hover:bg-plum-dark disabled:opacity-50"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </LilacShell>
  );
}