import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import axios from "axios";
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import ipaddr from "ipaddr.js";
import { createSupabaseServerClient } from "@/lib/supabaseServer";

export const runtime = "nodejs";

const MAX_REDIRECTS = 5;
const PER_REQUEST_TIMEOUT_MS = 10_000;
const TOTAL_TIMEOUT_MS = 20_000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;

// Thrown when a URL (or a redirect, or a DNS answer) is not allowed.
class UnsafeUrlError extends Error {}

// ---------------------------------------------------------------------------
// IP and hostname checks
// ---------------------------------------------------------------------------

function isPublicIp(address: string): boolean {
  if (net.isIP(address) === 0) {
    return false;
  }

  try {
    // process() turns IPv4-mapped IPv6 (::ffff:10.0.0.1) into plain IPv4,
    // so private addresses can't hide inside IPv6 notation.
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}

function checkUrlShape(url: URL): void {
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new UnsafeUrlError("Only http and https product links are supported.");
  }

  if (url.username || url.password) {
    throw new UnsafeUrlError("Product links can't contain a username or password.");
  }

  // Only the normal web ports. Stops the server being used to probe
  // other services on public machines.
  if (url.port && url.port !== "80" && url.port !== "443") {
    throw new UnsafeUrlError("Product links must use a standard web port.");
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  // URL keeps IPv6 literals in brackets; strip them for the IP check.
  const bareHost = host.replace(/^\[|\]$/g, "");

  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new UnsafeUrlError("Product links must use a public website.");
  }

  // Node never runs a DNS lookup for an IP literal, so check it here.
  if (net.isIP(bareHost) && !isPublicIp(bareHost)) {
    throw new UnsafeUrlError("Product links must use a public website.");
  }
}

// ---------------------------------------------------------------------------
// DNS pinning
//
// This lookup runs at the moment the socket connects, and the socket uses
// exactly the addresses it returns. So the address we check is the address
// we connect to: a DNS answer can't change between "check" and "connect"
// (DNS rebinding). The hostname is still used for the Host header and TLS.
// ---------------------------------------------------------------------------

type LookupOptions = { family?: number | string; all?: boolean };
type LookupAddress = { address: string; family: number };

function safeLookup(
  hostname: string,
  options: LookupOptions,
  callback: (
    err: NodeJS.ErrnoException | null,
    address: string | LookupAddress[],
    family?: number
  ) => void
): void {
  dns
    .lookup(hostname, { all: true, verbatim: true })
    .then((results) => {
      const wanted =
        options.family === 4 || options.family === "IPv4"
          ? 4
          : options.family === 6 || options.family === "IPv6"
            ? 6
            : 0;

      const addresses = wanted
        ? results.filter((r) => r.family === wanted)
        : results;

      if (
        addresses.length === 0 ||
        results.some(({ address }) => !isPublicIp(address))
      ) {
        callback(
          new UnsafeUrlError("Product links must use a public website."),
          ""
        );
        return;
      }

      if (options.all) {
        callback(null, addresses);
      } else {
        callback(null, addresses[0].address, addresses[0].family);
      }
    })
    .catch((err) => callback(err, ""));
}

const httpAgent = new http.Agent({ lookup: safeLookup } as http.AgentOptions);
const httpsAgent = new https.Agent({ lookup: safeLookup } as https.AgentOptions);

// ---------------------------------------------------------------------------
// Fetch with manual, validated redirects
// ---------------------------------------------------------------------------

async function fetchProductPage(
  startUrl: URL
): Promise<{ html: string; finalUrl: URL }> {
  const signal = AbortSignal.timeout(TOTAL_TIMEOUT_MS);
  let currentUrl = startUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    checkUrlShape(currentUrl);

    const response = await axios.get<string>(currentUrl.href, {
      httpAgent,
      httpsAgent,
      proxy: false,
      maxRedirects: 0,
      signal,
      timeout: PER_REQUEST_TIMEOUT_MS,
      maxContentLength: MAX_RESPONSE_BYTES,
      responseType: "text",
      validateStatus: (status) => status >= 200 && status < 400,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9",
      },
    });

    if (response.status >= 300) {
      const location = response.headers["location"];

      if (typeof location !== "string" || !location) {
        throw new Error("Redirect without a location.");
      }

      // Each redirect target is checked again on the next loop, and its
      // DNS answer goes through safeLookup like the first request.
      currentUrl = new URL(location, currentUrl);
      continue;
    }

    const contentType = String(response.headers["content-type"] ?? "");

    if (contentType && !/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      throw new UnsafeUrlError("That link doesn't point to a web page.");
    }

    return { html: String(response.data ?? ""), finalUrl: currentUrl };
  }

  throw new UnsafeUrlError("That link redirects too many times.");
}

// ---------------------------------------------------------------------------
// Metadata extraction
// ---------------------------------------------------------------------------

function clean(text: unknown, maxLength: number): string {
  if (typeof text !== "string") return "";
  return text.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function absoluteHttpUrl(value: unknown, base: URL): string {
  if (typeof value !== "string" || !value.trim()) return "";

  try {
    const url = new URL(value.trim(), base);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : "";
  } catch {
    return "";
  }
}

function isProductType(type: unknown): boolean {
  return (
    type === "Product" ||
    (Array.isArray(type) && type.includes("Product"))
  );
}

function extractMetadata(html: string, pageUrl: URL) {
  const $ = cheerio.load(html);

  let name =
    $('meta[property="og:title"]').attr("content") || $("title").text() || "";

  let image: unknown = $('meta[property="og:image"]').attr("content") || "";

  let description =
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="description"]').attr("content") ||
    "";

  let price = $('meta[property="product:price:amount"]').attr("content") || "";

  $('script[type="application/ld+json"]').each((_, element) => {
    try {
      const jsonText = $(element).html();
      if (!jsonText) return;

      const data = JSON.parse(jsonText);
      const top = Array.isArray(data) ? data : [data];
      // Many shops wrap everything in an "@graph" list.
      const items = top.flatMap((entry) =>
        Array.isArray(entry?.["@graph"]) ? entry["@graph"] : [entry]
      );

      for (const item of items) {
        if (!item || !isProductType(item["@type"])) continue;

        if (!name && item.name) name = item.name;
        if (!description && item.description) description = item.description;

        if (!image && item.image) {
          const first = Array.isArray(item.image) ? item.image[0] : item.image;
          image = typeof first === "object" && first ? first.url : first;
        }

        if (!price && item.offers) {
          const offer = Array.isArray(item.offers)
            ? item.offers[0]
            : item.offers;
          const value = offer?.price ?? offer?.lowPrice;
          if (value !== undefined && value !== null) price = String(value);
        }
      }
    } catch {
      // Ignore invalid JSON-LD
    }
  });

  const numericPrice = Number(String(price).replace(/[^0-9.]/g, ""));

  return {
    name: clean(name, 200),
    image: absoluteHttpUrl(image, pageUrl),
    description: clean(description, 2000),
    price:
      Number.isFinite(numericPrice) && numericPrice > 0
        ? String(numericPrice)
        : "",
  };
}

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  // ---- Origin check -------------------------------------------------------
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (!siteUrl) {
    return NextResponse.json({ error: "Server configuration error." }, { status: 500 });
  }

  let expectedOrigin: string;

  try {
    expectedOrigin = new URL(siteUrl).origin;
  } catch {
    return NextResponse.json({ error: "Server configuration error." }, { status: 500 });
  }

  const origin = request.headers.get("origin");

  if (origin && origin !== expectedOrigin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  // ---- Admin only ---------------------------------------------------------
  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (claimsError || !userId) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  if (userId !== process.env.ADMIN_USER_ID) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }

  // ---- Validate input -----------------------------------------------------
  let rawUrl: unknown;

  try {
    const body = await request.json();
    rawUrl = body?.url;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (typeof rawUrl !== "string" || !rawUrl.trim() || rawUrl.length > 2048) {
    return NextResponse.json({ error: "Product URL is required." }, { status: 400 });
  }

  let productUrl: URL;

  try {
    productUrl = new URL(rawUrl.trim());
  } catch {
    return NextResponse.json(
      { error: "Please provide a valid product URL." },
      { status: 400 }
    );
  }

  // ---- Fetch and extract --------------------------------------------------
  try {
    const { html, finalUrl } = await fetchProductPage(productUrl);
    return NextResponse.json(extractMetadata(html, finalUrl));
  } catch (error) {
    const unsafe =
      error instanceof UnsafeUrlError
        ? error
        : axios.isAxiosError(error) && error.cause instanceof UnsafeUrlError
          ? error.cause
          : null;

    if (unsafe) {
      return NextResponse.json({ error: unsafe.message }, { status: 400 });
    }

    console.error("Product fetch failed:", error);

    if (axios.isAxiosError(error) && error.response?.status === 403) {
      return NextResponse.json(
        {
          error:
            "This website is blocking automated requests. Please enter the product information manually.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        error:
          "Couldn't read that product page. Please enter the details manually.",
      },
      { status: 502 }
    );
  }
}