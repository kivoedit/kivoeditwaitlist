// Cloudflare Pages Function: GET /api/admin/submissions
//
// SECURITY MODEL — read before deploying:
// This endpoint must be protected by a Cloudflare Access application covering
// BOTH the admin host (admin.kivoedit.com) and the /api/admin/* path, with an
// Access policy that only allows the admin email(s). Access injects the
// Cf-Access-Authenticated-User-Email header after sign-in; this handler then
// re-checks that email against the ADMIN_EMAILS env allowlist and fails
// closed if the header or the allowlist is missing. Never expose this route
// without Access in front of it: the header is only trustworthy there.

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestGet({ request, env }) {
  const allowlist = String(env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (!allowlist.length) return json({ ok: false, error: 'Admin access is not configured.' }, 503);
  if (!env.DB) return json({ ok: false, error: 'Waitlist storage is not configured.' }, 503);

  const email = (request.headers.get('Cf-Access-Authenticated-User-Email') || '').trim().toLowerCase();
  if (!email || !allowlist.includes(email)) {
    return json({ ok: false, error: 'Not authorised.' }, 403);
  }

  const { results } = await env.DB.prepare(
    'SELECT id, name, email, instagram, creates, page, referrer, created_at FROM waitlist ORDER BY id DESC LIMIT 5000'
  ).all();
  return json({ ok: true, submissions: results || [] });
}

export async function onRequest({ request }) {
  if (request.method !== 'GET') return json({ ok: false, error: 'Method not allowed.' }, 405);
}
