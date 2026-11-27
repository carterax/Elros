import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/upload-screenshots.sh', import.meta.url));
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

function setup() {
  const d = mkdtempSync(join(tmpdir(), 'btb-shots-'));
  const origin = join(d, 'origin.git');
  git(d, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  const work = join(d, 'work');
  git(d, 'init', '-q', '-b', 'main', 'work');
  git(work, 'config', 'user.email', 't@t');
  git(work, 'config', 'user.name', 't');
  writeFileSync(join(work, 'a.txt'), 'a');
  git(work, 'add', 'a.txt');
  git(work, 'commit', '-qm', 'init');
  git(work, 'remote', 'add', 'origin', origin);
  git(work, 'push', '-q', 'origin', 'main');
  const shot = (name) => { const p = join(d, name); writeFileSync(p, `png:${name}`); return p; };
  return { work, origin, shot };
}

const upload = (cwd, ...args) =>
  spawnSync('bash', [script, ...args], { cwd, encoding: 'utf8', env: { ...process.env, BTB_REPO: 'me/app' } });

test('first upload creates the branch and prints the link', () => {
  const { work, origin, shot } = setup();
  const r = upload(work, 'feat/x', shot('a.png'));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), 'https://github.com/me/app/blob/pr-screenshots/feat/x/a.png?raw=true');
  assert.equal(git(origin, 'show', 'pr-screenshots:feat/x/a.png'), 'png:a.png');
});

test('a second upload keeps the first one', () => {
  const { work, origin, shot } = setup();
  upload(work, 'feat/x', shot('a.png'));
  const r = upload(work, 'fix/y', shot('b.png'));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(git(origin, 'show', 'pr-screenshots:feat/x/a.png'), 'png:a.png');
  assert.equal(git(origin, 'show', 'pr-screenshots:fix/y/b.png'), 'png:b.png');
});

test('a broken base never reaches the remote', () => {
  const { work, origin, shot } = setup();
  upload(work, 'feat/x', shot('a.png'));
  const before = git(origin, 'rev-parse', 'pr-screenshots');
  // fetch fails, push would still work, and the local copy of the branch points at a missing commit
  git(work, 'config', 'remote.origin.pushurl', origin);
  git(work, 'config', 'remote.origin.url', join(work, 'does-not-exist.git'));
  mkdirSync(join(work, '.git/refs/remotes/origin'), { recursive: true });
  writeFileSync(join(work, '.git/refs/remotes/origin/pr-screenshots'), 'f'.repeat(40) + '\n');
  const r = upload(work, 'fix/z', shot('c.png'));
  assert.notEqual(r.status, 0);
  assert.equal(git(origin, 'rev-parse', 'pr-screenshots'), before);
});

test('no files is an error', () => {
  const { work } = setup();
  assert.notEqual(upload(work, 'feat/x').status, 0);
});
