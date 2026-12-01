// POST /api/waitlist: saves one signup to D1. Turnstile keeps bots out; a repeat email is quietly kept once.

const CLOSED = 'Signups are closed for a moment. Please try again later.';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const answer = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export async function onRequestPost({ request, env }) {
  try {
    if (!env.TURNSTILE_SECRET) {
      console.error('waitlist: TURNSTILE_SECRET is not set, refusing signups');
      return answer(500, { ok: false, error: CLOSED });
    }
    const form = await request.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const note = String(form.get('answer') ?? '').trim();
    const source = String(form.get('source') ?? '').trim().slice(0, 100);
    if (email.length > 254 || !EMAIL.test(email)) return answer(400, { ok: false, error: 'Enter a valid email.' });
    if (note.length > 500) return answer(400, { ok: false, error: 'Keep the answer under 500 characters.' });

    const check = new FormData();
    check.set('secret', env.TURNSTILE_SECRET);
    check.set('response', String(form.get('cf-turnstile-response') ?? ''));
    const ip = request.headers.get('CF-Connecting-IP');
    if (ip) check.set('remoteip', ip);
    const verdict = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: check }).then((r) => r.json());
    if (verdict.success !== true) return answer(403, { ok: false, error: 'Please try again.' });

    await env.DB
      .prepare('INSERT INTO waitlist (email, answer, source, created_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(email) DO NOTHING')
      .bind(email, note || null, source || null, new Date().toISOString())
      .run();
    return answer(200, { ok: true });
  } catch (err) {
    console.error('waitlist:', err);
    return answer(500, { ok: false, error: CLOSED });
  }
}
