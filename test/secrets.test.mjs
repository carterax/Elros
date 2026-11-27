import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSecrets } from '../lib/secrets.mjs';

const f = (path, added = '') => ({ path, added });
const hits = (...files) => findSecrets(files);

test('secret file names are caught', () => {
  for (const p of ['.env', '.env.local', 'config/.env.production', 'server.pem', 'tls.key', 'cert.p12', 'a.pfx', 'id_rsa', '.ssh/id_ed25519'])
    assert.equal(hits(f(p)).length, 1, p);
});

test('example env files are fine', () => {
  for (const p of ['.env.example', '.env.sample', '.env.template', 'src/env.ts'])
    assert.equal(hits(f(p)).length, 0, p);
});

const samples = {
  'private key': '-----BEGIN RSA PRIVATE KEY-----',
  aws: 'AKIA' + 'ABCDEFGHIJKLMNOP',
  openai: 'sk-' + 'a1'.repeat(12),
  anthropic: 'sk-ant-api03-' + 'b2'.repeat(15),
  github: 'ghp_' + 'c'.repeat(36),
  'github pat': 'github_pat_' + 'd'.repeat(30),
  slack: 'xoxb-' + '1234567890-abc',
  stripe: 'sk_live_' + 'e'.repeat(24),
  'stripe restricted': 'rk_live_' + 'f'.repeat(24),
  google: 'AIza' + 'g'.repeat(35),
};

for (const [name, value] of Object.entries(samples)) {
  test(`${name} keys in added lines are caught and not echoed`, () => {
    const [hit] = hits(f('src/config.ts', `const k = "${value}";`));
    assert.ok(hit, name);
    assert.equal(hit.path, 'src/config.ts');
    assert.ok(!hit.why.includes(value));
  });
}

test('ordinary code is fine', () => {
  assert.equal(hits(f('src/a.ts', 'const skipped = "sk-short"; // task-12')).length, 0);
});
