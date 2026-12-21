# Hostinger deployment (alternative route)

Use this if the waitlist runs on Hostinger shared hosting instead of
Cloudflare Pages. The public pages are the same; only the API differs.

## Files to upload to `public_html`

- From the repo root: `index.html`, `privacy.html`, `terms.html`, `assets/`, `admin/`
- From this folder: `api/` and `.htaccess`
- Create `config.php` on the server from `config.example.php` (real DB
  credentials, admin email, random salt). Never commit it.

## Database

1. hPanel → Databases → create a MySQL database + user for the waitlist.
2. Import `schema.sql` in phpMyAdmin.
3. Put the database name/user/password into `config.php` on the server.

## Admin sign-in (required before the admin panel works)

There is no hard-coded password by design. `api/admin-submissions.php`
fails closed (503) until Google OAuth sign-in is wired:

1. Google Cloud Console → create an OAuth 2.0 Web client with redirect URI
   `https://admin.kivoedit.com/auth/callback.php` (adjust to the real host).
2. Add an `auth/callback.php` that exchanges the code, verifies the Google
   ID token, checks the email against `admin_emails` in `config.php`, and
   only then sets `$_SESSION['admin_email']` (secure, HttpOnly, SameSite
   cookie) and redirects to `/admin/`.
3. Put the client ID/secret in `config.php` on the server, set
   `'google_oauth_configured' => true`, and test that a non-admin Google
   account is rejected and the admin account can load submissions.

Until step 3 is verified, keep the admin subdomain unlinked and treat the
panel as not live. Form submissions still save to MySQL and can be read in
phpMyAdmin in the meantime.

## Domain notes

- Point the chosen host (root domain or subdomain — Ritam to confirm) at
  this `public_html`. Replacing the root domain would replace the current
  live KivoEdit app site, so confirm before switching DNS/hosting.
- `admin.kivoedit.com` needs its own subdomain pointing at the same files
  (or a copy) so `/admin/` and `/api/admin/submissions` resolve there.
