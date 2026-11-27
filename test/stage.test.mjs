import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stagePath, readStage, readAllStages, setStage } from '../lib/stage.mjs';

const dir = () => mkdtempSync(join(tmpdir(), 'btb-stage-'));

test('the full path works in order', () => {
  const d = dir();
  for (const s of ['acs-agreed', 'preview-approved', 'tested', 'pr-open', 'review-done'])
    assert.deepEqual(setStage(d, 'feat/a', s), { ok: true }, s);
  assert.equal(readStage(d, 'feat/a'), 'review-done');
  assert.deepEqual(setStage(d, 'feat/a', 'review-done'), { ok: true }, 'another pass');
});

test('review can be skipped once the PR is open', () => {
  const d = dir();
  for (const s of ['acs-agreed', 'preview-approved', 'tested', 'pr-open', 'review-skipped'])
    assert.deepEqual(setStage(d, 'b', s), { ok: true }, s);
});

test('skipping the preview is refused and names the next step', () => {
  const d = dir();
  setStage(d, 'b', 'acs-agreed');
  const r = setStage(d, 'b', 'tested');
  assert.equal(r.ok, false);
  assert.match(r.reason, /^i would never do such a thing\./);
  assert.match(r.reason, /preview-approved/);
  assert.equal(readStage(d, 'b'), 'acs-agreed');
});

test('a bug fix may skip the preview with a reason, which is stored', () => {
  const d = dir();
  setStage(d, 'fix/x', 'acs-agreed');
  assert.deepEqual(setStage(d, 'fix/x', 'tested', { noPreview: 'restores the sign-up button' }), { ok: true });
  assert.equal(readStage(d, 'fix/x'), 'tested');
});

test('starting anywhere but acs-agreed is refused', () => {
  const r = setStage(dir(), 'c', 'tested');
  assert.equal(r.ok, false);
  assert.match(r.reason, /acs-agreed/);
});

test('an unknown stage is refused', () => {
  assert.equal(setStage(dir(), 'c', 'done').ok, false);
});

test('branch names with slashes get a safe file and round-trip', () => {
  const d = dir();
  setStage(d, 'feat/sign-up', 'acs-agreed');
  assert.equal(stagePath(d, 'feat/sign-up'), join(d, 'by-the-book', 'feat%2Fsign-up.json'));
  assert.ok(existsSync(stagePath(d, 'feat/sign-up')));
  assert.deepEqual(readAllStages(d), { 'feat/sign-up': 'acs-agreed' });
});

test('readStage with nothing saved is null', () => {
  assert.equal(readStage(dir(), 'nope'), null);
  assert.deepEqual(readAllStages(dir()), {});
});

test('the CLI sets the stage for the current branch and exits 1 when refused', () => {
  const repo = dir();
  execFileSync('git', ['init', '-q', '-b', 'feat/cli'], { cwd: repo });
  const cli = fileURLToPath(new URL('../scripts/stage.mjs', import.meta.url));
  const ok = spawnSync(process.execPath, [cli, 'acs-agreed'], { cwd: repo, encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /acs-agreed/);
  assert.equal(readStage(join(repo, '.git'), 'feat/cli'), 'acs-agreed');
  const bad = spawnSync(process.execPath, [cli, 'tested'], { cwd: repo, encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout + bad.stderr, /i would never do such a thing/);
  const fix = spawnSync(process.execPath, [cli, 'tested', '--no-preview', 'bug fix'], { cwd: repo, encoding: 'utf8' });
  assert.equal(fix.status, 0, fix.stderr);
});
