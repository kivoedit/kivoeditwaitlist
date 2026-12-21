# KivoEdit waitlist

Pre-launch waitlist for **KivoEdit**, the AI video editor for raw clips:
drop clips or paste a link, pick a template or describe the edit, and
KivoEdit cuts, captions (word by word, 12 styles, 8 languages), adds music,
sound effects and motion graphics synced to the beat — changeable in plain
words, on the timeline, or from Claude / ChatGPT / Cursor over MCP.

This repo is the waitlist site only. It is built from the design base Ritam
supplied, fully rebranded to KivoEdit with original copy. The supplied
export's third-party form backend was removed and must never be reused;
sign-ups go to our own API and database.

## Pages

| Path | What |
| --- | --- |
| `index.html` | Waitlist landing page + form |
| `privacy.html` | Privacy policy for waitlist data (contact email TODO) |
| `terms.html` | Waitlist terms (contact email TODO) |
| `admin/index.html` | Admin panel: list, search, CSV export of submissions |
| `assets/` | `favicon.svg`, `fonts.css`, `sound.js` |

## Form fields

`POST /api/waitlist` with JSON:

| Field | Required | Notes |
| --- | --- | --- |
| `name` | yes | max 80 chars |
| `email` | yes | unique; duplicates return `{ok:true, duplicate:true}` |
| `instagram` | no | stored as `@handle` |
| `creates` | yes | one of: Shorts / Reels, YouTube videos, Ads / UGC, Podcasts / clips, Agency / client work, Other |
| `company` | — | honeypot; filled = silently dropped |
| `page`, `referrer` | no | attribution, truncated server-side |

The page only shows success after the API confirms the save. On any API
failure it shows an error and keeps the form filled.

## Verified hosting setup (2026-12-22)

- Domain is **kivoedit.com** (singular), registered at Hostinger, DNS on
  Hostinger nameservers — **no Cloudflare login needed**.
- Admin email confirmed: **kivoedit1@gmail.com**.
- Root `kivoedit.com` currently points to a Hostinger VPS running the live
  KivoEdit app stack (Caddy + Postgres + web + worker). That VPS plan was
  shown expiring **2026-12-28** with renewal unverified — check auto-renew
  before relying on it.
- The account also has an empty Hostinger "Unlimited" web hosting plan
  (Node.js GitHub deploys and PHP/HTML sites), which is the safe first home
  for this waitlist.

Recommended staged rollout: deploy waitlist + admin on the Unlimited plan
at `waitlist.kivoedit.com` + `admin.kivoedit.com`, test a real submission
end to end, then flip root/`www` to the waitlist and move the app to
`app.kivoedit.com` once Ritam confirms. Do not point the root at shared
hosting before that, or the live app goes offline.

## Architecture (primary for this account): Hostinger PHP + MySQL

See [`deploy/hostinger/README.md`](deploy/hostinger/README.md). Admin
sign-in needs Google OAuth wired (allowlist: kivoedit1@gmail.com) before
the panel works; the admin API fails closed until then. Submissions save
to MySQL and can be read in phpMyAdmin meanwhile.

## Alternative architecture: Cloudflare Pages + D1

- Static pages served by Cloudflare Pages from the repo root.
- `functions/api/waitlist.js` — validates, rate-limits (5 stored sign-ups
  per hashed IP per 10 minutes), inserts into D1.
- `functions/api/admin/submissions.js` — returns submissions only when
  Cloudflare Access has authenticated an email on the `ADMIN_EMAILS`
  allowlist. Fails closed if Access header or allowlist is missing.
- `schema.sql` — D1 table. `wrangler.toml.example` — bindings/vars template.

### Deploy (Cloudflare route)

1. Only use this route if DNS moves to Cloudflare. Confirm the host: root
   `kivoedit.com` (would replace the current live app site) vs a subdomain.
   Admin email: kivoedit1@gmail.com (confirmed).
2. Create the D1 database and apply the schema:
   `wrangler d1 create kivoedit-waitlist`
   `wrangler d1 execute kivoedit-waitlist --remote --file=./schema.sql`
3. Create the Pages project from this repo (build output = repo root),
   bind D1 as `DB`, set `ADMIN_EMAILS`, set `RATE_LIMIT_SALT` as a secret.
4. Attach the chosen domain to Pages. Attach `admin.kivoedit.com` too.
5. Cloudflare Zero Trust → Access: create an application covering
   `admin.kivoedit.com` **and** `/api/admin/*` on the public host, policy =
   allow only the admin email(s), sign-in via Google / one-time PIN.
   The admin API must never be reachable without Access in front of it.
6. Replace the TODO contact email + publish dates in `privacy.html` /
   `terms.html`.
7. Live test: submit the form with a test entry, confirm it appears in the
   admin panel, confirm a duplicate email is handled, confirm a non-admin
   account cannot open the admin panel. Delete the test entry.

## Local preview

```sh
python3 -m http.server 8000
# open http://localhost:8000/  (form POST will fail without an API — by design
# the page reports "not saved" instead of pretending)
```

For a full local API test use `wrangler pages dev .` with a local D1.

## Secrets

No secrets in this repo. `.env.example` / `wrangler.toml.example` /
`deploy/hostinger/config.example.php` are templates only; real values live
in Cloudflare secrets or a server-only `config.php` (gitignored).
