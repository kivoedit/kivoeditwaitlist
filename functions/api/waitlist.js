// Cloudflare Pages Function: POST /api/waitlist
// Stores one waitlist sign-up in D1 (binding name: DB). See schema.sql + README.md.
// Field names: name, email, instagram, creates, company (honeypot), page, referrer.

const CREATES = new Set([
  'Shorts / Reels',
  'YouTube videos',
  'Ads / UGC',
  'Podcasts / clips',
  'Agency / client work',
  'Other',
]);

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

const clean = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);

async function ipHash(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const salt = env.RATE_LIMIT_SALT || 'kivoedit-waitlist';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: 'Waitlist storage is not configured.' }, 503);

  let data;
  try {
    const text = await request.text();
    if (text.length > 8192) return json({ ok: false, error: 'Payload too large.' }, 413);
    data = JSON.parse(text);
  } catch {
    return json({ ok: false, error: 'Invalid JSON.' }, 400);
  }

  // Honeypot: bots fill the hidden "company" field. Pretend success, store nothing.
  if (clean(data.company, 80)) return json({ ok: true, duplicate: false });

  const name = clean(data.name, 80);
  const email = clean(data.email, 120).toLowerCase();
  const handle = clean(data.instagram, 60).replace(/^@+/, '');
  const instagram = handle ? `@${handle.slice(0, 59)}` : '';
  const creates = clean(data.creates, 60);
  const page = clean(data.page, 300);
  const referrer = clean(data.referrer, 500);

  if (!name) return json({ ok: false, error: 'Add your name.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return json({ ok: false, error: "That email doesn't look right." }, 400);
  }
  if (instagram && !/^@[A-Za-z0-9._]{1,59}$/.test(instagram)) {
    return json({ ok: false, error: "That Instagram handle doesn't look right." }, 400);
  }
  if (!CREATES.has(creates)) return json({ ok: false, error: 'Pick what you create.' }, 400);

  const hash = await ipHash(request, env);

  // Basic rate limit: at most 5 stored sign-ups per IP hash per 10 minutes.
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM waitlist WHERE ip_hash = ? AND created_at >= datetime('now', '-10 minutes')"
  ).bind(hash).first();
  if (recent && recent.n >= 5) {
    return json({ ok: false, error: 'Too many sign-ups from this connection. Try again later.' }, 429);
  }

  try {
    await env.DB.prepare(
      'INSERT INTO waitlist (name, email, instagram, creates, page, referrer, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(name, email, instagram, creates, page, referrer, hash).run();
  } catch (e) {
    if (String(e && e.message).includes('UNIQUE')) return json({ ok: true, duplicate: true });
    return json({ ok: false, error: 'Could not save your sign-up.' }, 500);
  }
  return json({ ok: true, duplicate: false });
}

export async function onRequest({ request }) {
  if (request.method !== 'POST') return json({ ok: false, error: 'Method not allowed.' }, 405);
}
