"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import LilacShell from "@/components/LilacShell";

const inputClass =
  "w-full rounded-xl border border-lilac-200 bg-lilac-50 px-4 py-3 text-ink placeholder:text-muted/60 focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum/20";

type Tone = "success" | "error";

export default function AdminGiftForm() {
  const router = useRouter();

  const [productUrl, setProductUrl] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [imageFailed, setImageFailed] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<Tone>("success");

  function show(text: string, kind: Tone) {
    setMessage(text);
    setTone(kind);
  }

  async function fetchProductInfo() {
    if (!productUrl.trim()) {
      show("Please paste a product link first.", "error");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/product-info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: productUrl }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        show(data.error || "Could not fetch product information.", "error");
        return;
      }

      setName(data.name || "");
      setPrice(data.price ? String(data.price) : "");
      setDescription(data.description || "");
      setImage(data.image || "");
      setImageFailed(false);

      show("Details filled in. Check them, then save.", "success");
    } catch {
      show("Something went wrong while fetching the product.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function saveGift() {
    if (!name.trim()) {
      show("Please enter a product name.", "error");
      return;
    }

    if (price && (!Number.isFinite(Number(price)) || Number(price) < 0)) {
      show("Please enter a valid, non-negative price.", "error");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const response = await fetch("/api/admin/gifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          price: price ? Number(price) : null,
          image_url: image.trim(),
          product_link: productUrl.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        show(data.error || "Could not save the gift.", "error");
        return;
      }

      show(`“${name.trim()}” is on your wishlist!`, "success");

      setProductUrl("");
      setName("");
      setPrice("");
      setDescription("");
      setImage("");
      setImageFailed(false);
    } catch {
      show("Something went wrong while saving the gift.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function logOut() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const priceNumber = Number(price);
  const showPreviewImage = image.trim() && !imageFailed;

  return (
    <LilacShell wide>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-3">
          <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-muted">
            Your registry
          </p>
          <h1 className="font-serif text-[40px] font-normal leading-[1.05] tracking-[-0.01em] sm:text-[52px]">
            Add a <em className="text-plum">wish</em>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/registry"
            className="inline-flex min-h-11 items-center rounded-xl border border-lilac-200 bg-white px-4 font-bold no-underline"
          >
            View registry
          </Link>
          <button
            type="button"
            onClick={logOut}
            className="min-h-11 rounded-xl px-4 font-bold text-muted hover:text-ink"
          >
            Log out
          </button>
        </div>
      </div>

      {message && (
        <p
          className={`rounded-2xl p-4 text-sm font-semibold ${
            tone === "success"
              ? "bg-white text-plum-dark"
              : "bg-[#FBE4EA] text-[#8E2443]"
          }`}
          role="status"
        >
          {message}
        </p>
      )}

      <div className="flex flex-wrap items-start gap-6">
        {/* Form */}
        <div className="flex min-w-0 flex-[999_1_480px] flex-col gap-5 rounded-3xl bg-white p-6 shadow-[0_10px_30px_rgba(91,63,140,0.12)] sm:p-8">
          <div className="flex flex-col gap-2">
            <label htmlFor="productUrl" className="text-sm font-bold">
              Product link
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                id="productUrl"
                type="url"
                value={productUrl}
                onChange={(e) => setProductUrl(e.target.value)}
                placeholder="Paste a link from Nykaa, Flipkart…"
                className={`${inputClass} min-w-0 flex-[999_1_240px]`}
              />
              <button
                type="button"
                onClick={fetchProductInfo}
                disabled={loading || saving}
                className="min-h-[50px] flex-[1_1_auto] rounded-xl bg-lilac-100 px-5 font-bold text-plum-dark hover:bg-lilac-200 disabled:opacity-50"
              >
                {loading ? "Fetching..." : "Fill in details"}
              </button>
            </div>
            <p className="text-xs text-muted">
              Some shops (like Amazon) block this. Then just type the details below.
            </p>
          </div>

          <div className="h-px bg-lilac-100" />

          <div className="flex flex-col gap-2">
            <label htmlFor="name" className="text-sm font-bold">
              Name
            </label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="price" className="text-sm font-bold">
              Price (₹)
            </label>
            <input
              id="price"
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="description" className="text-sm font-bold">
              Description or a note
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="e.g. i really want barbie pink nail polish hehe"
              className={inputClass}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="image" className="text-sm font-bold">
              Image link
            </label>
            <input
              id="image"
              type="url"
              value={image}
              onChange={(e) => {
                setImage(e.target.value);
                setImageFailed(false);
              }}
              placeholder="Right-click a product photo → Copy image address"
              className={inputClass}
            />
          </div>

          <button
            type="button"
            onClick={saveGift}
            disabled={loading || saving}
            className="min-h-[50px] rounded-[14px] bg-plum px-6 font-bold text-white hover:bg-plum-dark disabled:opacity-50"
          >
            {saving ? "Saving..." : "Add to wishlist"}
          </button>
        </div>

        {/* Live preview of the card */}
        <aside className="flex flex-[1_1_260px] flex-col gap-3">
          <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-muted">
            Preview
          </p>
          <div className="rounded-[22px] bg-white p-2.5 shadow-[0_6px_20px_rgba(91,63,140,0.10)]">
            {showPreviewImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={image.trim()}
                alt=""
                onError={() => setImageFailed(true)}
                className="block h-auto max-h-[320px] w-full rounded-2xl bg-lilac-50 object-contain"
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
            <div className="flex flex-col gap-1.5 px-2 pb-2 pt-3.5">
              <p className="font-serif text-[21px] font-semibold leading-tight">
                {name.trim() || "Your gift's name"}
              </p>
              {description.trim() && (
                <p className="line-clamp-3 text-sm italic leading-normal text-muted">
                  {description}
                </p>
              )}
              {price && Number.isFinite(priceNumber) && priceNumber > 0 && (
                <p className="font-bold">₹{priceNumber.toLocaleString("en-IN")}</p>
              )}
            </div>
          </div>
          {imageFailed && (
            <p className="text-xs text-muted">
              That image link didn&apos;t load. The gift will show a lilac tile instead.
            </p>
          )}
        </aside>
      </div>
    </LilacShell>
  );
}