# MemoryMakers4U – project context for Claude Code

Read this first. It explains the project, the owner's wishes and where the work stands.

## Who you are working with

- The owner runs **MemoryMakers4U**, an Indian shop selling jewellery-making and craft supplies (kundans, beads, chains, threads, MDF, tools…). Prices are in **INR**, GST-inclusive.
- **The owner is not technical.** Do the steps yourself (install, run, fix, commit) instead of handing them commands, and explain results in short, plain language.
- **Never print passwords or keys in chat.** The admin login lives in `admin-login.txt` at the repo root (gitignored, not shipped in zips). Point to the file instead of quoting it.
- Keep secrets (`.env`, `.env.local`, `admin-login.txt`) out of git and out of any zip you make.

## What it is

Monorepo, GitHub: https://github.com/reallynotinmycontrol-eng/Memory_makers4you (branch `main`).

| Folder | What | Port |
|---|---|---|
| `apps/backend` | Medusa **v2.18** backend + admin panel (`/app`), custom modules | 9000 |
| `apps/storefront` | Next.js **15.3** (React 19) storefront, Tailwind | 8000 (redirects to `/in`) |
| `deploy/` | `ecosystem.config.js` (pm2) and `nginx.conf` for a VPS | |
| `.devcontainer/` | GitHub Codespaces one-click setup | |

Custom backend code:
- `src/modules/store-content` – banners, homepage sections, site settings (logo, phone, WhatsApp, announcement bar…). Admin UI: `src/admin/routes/storefront` ("Storefront" page). APIs: `src/api/admin/content`, `src/api/store/content`.
- `src/modules/razorpay` – Razorpay payment provider (enabled only when `RAZORPAY_KEY_ID`/`SECRET` are set; otherwise the "manual" test payment is used).
- `src/scripts/catalog.ts` – **the product catalogue** (see below). `src/scripts/seed.ts` – creates region India/INR, shipping (Standard ₹70, Express ₹150), categories, products, the "Shop by Category" homepage section and a publishable key.

Storefront highlights: `src/app/[countryCode]/(main)/page.tsx` (homepage), `src/modules/layout/components/mega-menu` (one-line desktop menu + "All Categories" dropdown), `src/modules/home/components` (category tile grid), `tailwind.config.js` (colours).

## Decisions the owner made (keep them)

1. **Catalogue = the owner's Excel price list only.** 39 categories, names and prices as in the sheet, in the sheet's order (`catalog.ts`). Do not add items or categories from anywhere else.
   - **One product per shape / colour / size** (owner's request, Dec 2026; customers are 40+, so no option lists). Kundans → 5 sub-categories (White Glass, Gold Glass, Ceramic White, Ceramic Gold, Colour Glass) → one product per shape, e.g. "Ceramic Gold Heart Kundans", with only the Pack choice (10/20/50 g). Sequins, 3mm/10x7mm/10x8mm clip stones and hanging beads → one product per colour ("Red 3mm Clip Stone"); 4 stencils → one per size ("Big Parrot Stencil"). 189 items in total (186 published + 3 unpriced drafts).
   - A category with sub-categories shows big photo tiles (no product list). Listings follow the sheet order via product `metadata.rank`; products added in Admin show first.
   - To apply `catalog.ts` changes to an existing database: `npm run sync-catalog` in `apps/backend` (adds missing categories/products with stock, sets ranks, deletes the retired combined products, or hides them as drafts if an open order still uses them).
   - 3 items have no price in the sheet ("2.7mm Jarkan Stones White", "Antique Connectors", "Gold Connectors"). They're seeded as **drafts** and their categories (Jarkan Stones, Connectors) are set **inactive**, so 37 categories show. Once the owner gives prices, publish them and re-activate the categories.
   - Small spelling fixes were made: Aligator→Alligator, Broch→Brooch; charms/pendants got "Charm"/"Pendant" suffixes; MDF items are named like "Square MDF".
   - The Chains row in the sheet has 7 items and 8 prices; the first 7 prices were used. The owner hasn't confirmed this yet.
2. **Look:** purple theme taken from the MemoryMakers4U logo. Logo centred in the header. Homepage = a "Shop by Category" grid of category tiles. **No banner slider.** The layout was inspired by craftstorebyharshu.com, but **never copy that site's images, text or products** (copyright).
3. **Category tile photos:** a tile uses the category's `metadata.image_url` if set, otherwise the first product photo in that category, otherwise a purple placeholder.

## Product photos

- **Real photos (Dec 2026):** the owner sent `MEMORYMAKERS4U.rar` (226 photos in category folders). Unpacked to `C:\Users\admin\Memory_makers4you-photos\original`, web-sized copies (max 1200 px) in `...\web`. 174 products got real photos (219 photos). The match list is `photo-plan.json` (handle → photos, first = main photo), with notes in `photo-matches-with-notes.json`. Re-upload with `python upload_real.py photo-plan.json web <path-to-admin-login.txt> --go` (all in that folder). Kundan type tiles and the Seed Beads / Pearl Beads tiles use real photos via category `metadata.image_url`.
- Products still without a real photo: 4 KIP silk thread shades, Loreal Chain, Multi Colour Stone Chain, Cone Fabric Glue, B7000 50ml, 1.5 Inch Round MDF, Micro Seed Beads, Gold Beads, 10mm Half White Pearl Beads, Bangles Wrapping Covers, Ceramic White 8K Eye, Ceramic Gold Square. They show the purple placeholder; all code-drawn demo photos were removed (owner request, 14 Dec 2026).
- Photos are linked in the database only, so a fresh install has none. DB backup taken before: `C:\Users\admin\Memory_makers4you-backups\craftstore-before-real-photos-2026-12-14.dump`.

## Running locally

Needs Node 20+ and PostgreSQL 15+ (Redis not needed locally).

1. Create DB `craftstore`.
2. `apps/backend/.env` from `.env.template`: set `DATABASE_URL`. On the original Windows PC, Postgres 18 runs on port **5433**, not 5432.
3. `cd apps/backend && npm install && npm run setup`. This generates the store-content migration, migrates and seeds, and prints `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_...`. Run it only on an empty DB.
4. `npx medusa user -e <email> -p <password>`, save the login to `admin-login.txt`, then `npx medusa develop`.
5. `apps/storefront/.env.local` from `.env.template` with the publishable key, then `npm install && npm run dev`.

The zip the owner was given already contains `node_modules` for both apps (built on Windows). On Linux/macOS, delete them and run `npm install` again.

## Gotchas learned

- Store API category `*products` also returns **draft** products, which is why unpriced categories are made inactive rather than left empty.
- Homepage/category data is cached by Next (revalidate 60s, stale-while-revalidate). After a DB change, wait about 60s and reload twice.
- Seed SKUs are the full product handle upper-cased. Don't truncate them, or you get duplicate-SKU errors.
- Windows: if port 8000/9000 is busy, kill the old process (`Get-NetTCPConnection -LocalPort 8000 -State Listen | % { Stop-Process -Id $_.OwningProcess }`). `du` on node_modules is very slow; use Python `os.walk` instead.
- `next.config` allows `localhost` images. For a live site, add the image host to `IMAGE_HOSTS`. Set `FILE_PUBLIC_URL` on the backend so uploads get a public URL.

## Hosting – where it stands

- The owner wants **Hostinger Business** (shared hosting with Node.js app support). Hostinger shared hosting has **no PostgreSQL**, so the plan is: database on **Neon** (free Postgres), backend + storefront as Hostinger Node.js apps, product images ideally on **Cloudflare R2** (S3 file provider).
  - Hostinger's Node.js deploy builds from an uploaded archive (keep it small: no node_modules) and runs `npm install` itself. A build can **overwrite `public_html`**, so confirm with the owner before deploying.
  - Medusa is heavy for shared hosting. If it struggles, suggest a Hostinger **VPS** (README section 4, Option A) or Medusa Cloud (Option B).
- Waiting on the owner: buy the plan and connect the domain, create a Neon account/project, (optional) Cloudflare R2, and Razorpay live keys + KYC. You can't create these accounts for them.
- The Hostinger MCP tools need the owner to authorize them via `/mcp` first.

## Open items for the owner

- Prices for Jarkan Stones and Connectors (then publish and re-activate the categories).
- Confirm Chains prices (7 items vs 8 prices) and the Lakshmi pendant colours.
- Replace the demo photos and placeholder tiles with real product photos (Admin → Products).
- Before going live: untick the "manual" payment provider for India and switch Razorpay to live keys (README section 3).
