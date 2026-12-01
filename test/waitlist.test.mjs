import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../templates/site/functions/api/waitlist.js';

let verifyCalls, verifyOk, realFetch, realError;
beforeEach(() => {
  verifyCalls = 0;
  verifyOk = true;
  realFetch = globalThis.fetch;
  realError = console.error;
  console.error = () => {};
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
    verifyCalls++;
    return new Response(JSON.stringify({ success: verifyOk }));
  };
});
afterEach(() => { globalThis.fetch = realFetch; console.error = realError; });

// a D1 stand-in: one table with a unique email, and a record of what was bound
function fakeDB({ throws = false } = {}) {
  const rows = new Map();
  const db = {
    rows, runs: 0,
    prepare: (sql) => ({
      bind: (...args) => ({
        run: async () => {
          db.runs++;
          if (throws) throw new Error('D1_ERROR: disk on fire');
          assert.match(sql, /ON CONFLICT\(email\) DO NOTHING/);
          if (!rows.has(args[0])) rows.set(args[0], args);
          return { success: true };
        },
      }),
    }),
  };
  return db;
}

const post = (fields, env) => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ 'cf-turnstile-response': 'tok', ...fields })) form.set(k, v);
  const request = new Request('https://acme.example/api/waitlist', { method: 'POST', body: form, headers: { 'CF-Connecting-IP': '203.0.113.9' } });
  return onRequestPost({ request, env });
};
const env = (db = fakeDB()) => ({ DB: db, TURNSTILE_SECRET: 'secret' });
const body = async (r) => ({ status: r.status, json: await r.json() });

test('a good signup is stored once, lowercased and trimmed', async () => {
  const e = env();
  const r = await body(await post({ email: '  Ada@Example.com ', answer: 'tea for my office', source: 'ig' }, e));
  assert.deepEqual(r, { status: 200, json: { ok: true } });
  const [email, answer, source, created] = e.DB.rows.get('ada@example.com');
  assert.equal(email, 'ada@example.com');
  assert.equal(answer, 'tea for my office');
  assert.equal(source, 'ig');
  assert.ok(!Number.isNaN(Date.parse(created)));
});

test('the same email again still answers ok and changes nothing', async () => {
  const e = env();
  await post({ email: 'ada@example.com', answer: 'first' }, e);
  const r = await body(await post({ email: 'ADA@example.com ', answer: 'second' }, e));
  assert.deepEqual(r, { status: 200, json: { ok: true } });
  assert.equal(e.DB.rows.size, 1);
  assert.equal(e.DB.rows.get('ada@example.com')[1], 'first');
});

test('an empty answer and source are stored as nothing', async () => {
  const e = env();
  await post({ email: 'a@b.co' }, e);
  const [, answer, source] = e.DB.rows.get('a@b.co');
  assert.equal(answer, null);
  assert.equal(source, null);
});

test('a bad email is refused before Turnstile is called', async () => {
  const r = await body(await post({ email: 'nope' }, env()));
  assert.deepEqual(r, { status: 400, json: { ok: false, error: 'Enter a valid email.' } });
  assert.equal(verifyCalls, 0);
});

test('an email over 254 characters is refused', async () => {
  const r = await body(await post({ email: `${'a'.repeat(250)}@b.co` }, env()));
  assert.equal(r.status, 400);
});

test('a long answer is refused', async () => {
  const r = await body(await post({ email: 'a@b.co', answer: 'x'.repeat(501) }, env()));
  assert.deepEqual(r, { status: 400, json: { ok: false, error: 'Keep the answer under 500 characters.' } });
});

test('a failed bot check stores nothing', async () => {
  verifyOk = false;
  const e = env();
  const r = await body(await post({ email: 'a@b.co' }, e));
  assert.deepEqual(r, { status: 403, json: { ok: false, error: 'Please try again.' } });
  assert.equal(e.DB.runs, 0);
});

test('no Turnstile secret refuses every signup', async () => {
  const db = fakeDB();
  const r = await body(await post({ email: 'a@b.co' }, { DB: db }));
  assert.deepEqual(r, { status: 500, json: { ok: false, error: 'Signups are closed for a moment. Please try again later.' } });
  assert.equal(db.runs, 0);
  assert.equal(verifyCalls, 0);
});

test('a database error answers 500 with a plain message', async () => {
  const r = await body(await post({ email: 'a@b.co' }, env(fakeDB({ throws: true }))));
  assert.deepEqual(r, { status: 500, json: { ok: false, error: 'Signups are closed for a moment. Please try again later.' } });
});

test('the source is cut to 100 characters', async () => {
  const e = env();
  await post({ email: 'a@b.co', source: 's'.repeat(300) }, e);
  assert.equal(e.DB.rows.get('a@b.co')[2].length, 100);
});
