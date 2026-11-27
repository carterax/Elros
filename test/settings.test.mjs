import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mergeAllow, allowEntries } from '../lib/settings.mjs';

test('mergeAllow keeps other keys and never duplicates', () => {
  const once = mergeAllow({ model: 'x', permissions: { allow: ['Bash(ls)'], deny: ['X'] } }, ['Bash(git *)']);
  assert.equal(once.model, 'x');
  assert.deepEqual(once.permissions.deny, ['X']);
  assert.deepEqual(once.permissions.allow, ['Bash(ls)', 'Bash(git *)']);
  assert.deepEqual(mergeAllow(once, ['Bash(git *)']).permissions.allow, ['Bash(ls)', 'Bash(git *)']);
});

test('mergeAllow works on empty settings', () => {
  assert.deepEqual(mergeAllow({}, ['A']).permissions.allow, ['A']);
});

test('allowEntries covers the loop and the plugin scripts', () => {
  const e = allowEntries('/p');
  for (const s of ['Bash(git *)', 'Bash(gh *)', 'Bash(npm *)', 'Bash(npx *)', 'Bash(node *)', 'Bash(playwright-cli *)', 'Bash(bash /p/scripts/*)'])
    assert.ok(e.includes(s), s);
});

test('the CLI backs up once and writes the allowlist', () => {
  const home = mkdtempSync(join(tmpdir(), 'btb-set-'));
  mkdirSync(join(home, '.claude'));
  writeFileSync(join(home, '.claude/settings.json'), JSON.stringify({ model: 'opus' }));
  const cli = fileURLToPath(new URL('../scripts/allowlist.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [cli, '/p'], { encoding: 'utf8', env: { ...process.env, HOME: home } });
  assert.equal(r.status, 0, r.stderr);
  const s = JSON.parse(readFileSync(join(home, '.claude/settings.json'), 'utf8'));
  assert.equal(s.model, 'opus');
  assert.ok(s.permissions.allow.includes('Bash(gh *)'));
  assert.ok(existsSync(join(home, '.claude/settings.json.bak-by-the-book')));
  assert.equal(JSON.parse(readFileSync(join(home, '.claude/settings.json.bak-by-the-book'), 'utf8')).permissions, undefined);
  spawnSync(process.execPath, [cli, '/p'], { env: { ...process.env, HOME: home } });
  assert.equal(JSON.parse(readFileSync(join(home, '.claude/settings.json.bak-by-the-book'), 'utf8')).permissions, undefined, 'backup kept from first run');
});

test('the CLI creates settings.json when there is none', () => {
  const home = mkdtempSync(join(tmpdir(), 'btb-set-'));
  const cli = fileURLToPath(new URL('../scripts/allowlist.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [cli, '/p'], { encoding: 'utf8', env: { ...process.env, HOME: home } });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(JSON.parse(readFileSync(join(home, '.claude/settings.json'), 'utf8')).permissions.allow.length >= 7);
});
