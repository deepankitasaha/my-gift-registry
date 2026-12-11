# stuff i want but could never buy for myself

A personal gift registry: a wishlist friends and family can browse, reserve a gift from, and mark as sent, without two people buying the same thing.

**Live:** https://my-gift-registry-wine.vercel.app



## What it does

- **Public registry:** a Pinterest-style grid of gifts with photos, prices, notes and live status (Available, Reserved, On its way, Received), plus a progress card counting how many wishes came true.
- **Reserve a gift:** a visitor reserves a gift and gets a private link. Everyone else sees it as reserved, so nobody doubles up.
- **Mark as sent:** the gifter uses their private link to say the gift is on its way. The owner gets an email with a confirmation link.
- **Confirm receipt:** the owner confirms when the gift arrives, and it shows as Received.
- **Admin page:** paste a product link and the app fills in the name, image, price and description from the shop's page, with a live preview of the card before saving.

## Tech stack

| Area | Tools |
|---|---|
| Framework | Next.js 16 (App Router, Route Handlers), React, TypeScript |
| Styling | Tailwind CSS v4, Fraunces + Nunito Sans |
| Database and auth | Supabase (PostgreSQL, Row Level Security, Supabase Auth) |
| Email | Resend |
| Product metadata | Axios, Cheerio (Open Graph and JSON-LD parsing) |
| Hosting | Vercel, with a daily cron job |

## Security work

This project handles private links and fetches arbitrary URLs on the server, so a lot of the work went into making those safe.

- **Column-level database permissions.** Row Level Security controls *which rows* the public can read, not *which columns*. The public role was revoked from the table and re-granted only the display columns, so reservation and receipt tokens can't be read through the public API.
- **SSRF protection on product links.** The URL fetcher only allows `http`/`https` on standard ports and rejects credentials in URLs. It blocks private, loopback, link-local and cloud-metadata addresses, including IPv4-mapped IPv6.
- **DNS rebinding defence.** The IP check runs inside a custom DNS `lookup` at the moment the socket connects, so the address that is validated is the address that is used. Redirects are followed manually (up to 5) and each hop is re-validated. Responses are limited in size, time and content type.
- **Unguessable, single-purpose tokens.** Reservation and receipt links use 256-bit random tokens from `node:crypto`. Receipt tokens expire after 7 days and are cleared after use, so each link works once.
- **Race-safe updates.** Reserving, marking as sent and confirming receipt are conditional database updates (compare-and-set on status and counters), so two simultaneous requests can't both succeed.
- **Email abuse limits.** Confirmation emails have a 10-minute cooldown and a per-gift cap. A failed send is rolled back so it can be retried straight away, without allowing duplicates.
- **Server-side admin checks.** Admin pages and APIs verify the signed-in user against a configured admin ID on the server. The privileged database key lives in a `server-only` module.
- **Origin checks** on state-changing API routes, and secrets kept out of the repository.

## How it works

```
Visitor                          Server (Next.js)                    Owner
───────                          ────────────────                    ─────
Browse /registry  ──────────▶  read public columns only
Reserve gift      ──────────▶  Available → Reserved
                  ◀──────────  private claim link
Open claim link,
"I've sent this"  ──────────▶  Reserved → Gift Sent ───── email ──▶  confirmation link
                                                                      "Yes, I received it"
                               Gift Sent → Received  ◀───────────────
```

## Running it locally

1. Clone the repo and install dependencies:
   ```bash
   npm install
   ```
2. Create `.env.local` in the project root with:
   ```
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
   SUPABASE_SECRET_KEY=
   ADMIN_USER_ID=
   RESEND_API_KEY=
   GIFT_REGISTRY_OWNER_EMAIL=
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   CRON_SECRET=
   ```
3. Set up a `gifts` table in Supabase (see below), enable Row Level Security, and add a public `SELECT` policy.
4. Start the dev server:
   ```bash
   npm run dev
   ```

### Database

`public.gifts`: `id` (uuid), `created_at`, `name`, `description`, `price`, `image_url`, `product_link`, `status`, `claimed_at`, `reservation_token`, `sent_at`, `received_at`, `receipt_confirmation_token`, `receipt_token_expires_at`, `receipt_email_count`, `receipt_email_last_sent_at`.

Public access is limited to the display columns:

```sql
revoke select on table public.gifts from anon, authenticated;
grant select (id, name, description, price, image_url, product_link, status, created_at)
  on table public.gifts to anon, authenticated;
```

## What I'd add next

- An admin list of gifts with un-reserve and delete
- Rate limiting on reservations
- A verified email domain for Resend