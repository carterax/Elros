import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rollup, makeProbe } from '../lib/probe.mjs';

const hook = fileURLToPath(new URL('../hooks/pre-tool-use.mjs', import.meta.url));
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

function repoWithOrigin() {
  const d = mkdtempSync(join(tmpdir(), 'btb-hook-'));
  git(d, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  const work = join(d, 'work');
  git(d, 'init', '-q', '-b', 'main', 'work');
  git(work, 'config', 'user.email', 't@t');
  git(work, 'config', 'user.name', 't');
  writeFileSync(join(work, 'a.txt'), 'a');
  git(work, 'add', 'a.txt');
  git(work, 'commit', '-qm', 'init');
  git(work, 'remote', 'add', 'origin', join(d, 'origin.git'));
  git(work, 'push', '-q', 'origin', 'main');
  return work;
}

const runHook = (command, cwd) =>
  spawnSync(process.execPath, [hook], { input: JSON.stringify({ tool_input: { command }, cwd }), encoding: 'utf8' });

test('the hook denies a push to main in a real repo', () => {
  const r = runHook('git push origin main', repoWithOrigin());
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.hookEventName, 'PreToolUse');
  assert.equal(out.permissionDecision, 'deny');
  assert.match(out.permissionDecisionReason, /^i would never do such a thing\./);
});

test('the hook denies a commit on main in a real repo', () => {
  const r = runHook('git commit -m x', repoWithOrigin());
  assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'deny');
});

test('the hook stays silent for an allowed command', () => {
  const r = runHook('ls', repoWithOrigin());
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('bad input makes the hook ask, not allow', () => {
  const r = spawnSync(process.execPath, [hook], { input: 'not json', encoding: 'utf8' });
  assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'ask');
});

test('real probe: branch, first push and staged secrets', async () => {
  const work = repoWithOrigin();
  const p = makeProbe(work);
  assert.equal(await p.branch(), 'main');
  assert.equal(await p.hasCommits(), true);
  assert.equal(await p.remoteHasMain(), true);
  writeFileSync(join(work, '.env'), 'KEY=1');
  git(work, 'add', '-f', '.env');
  const staged = await makeProbe(work).staged(false);
  assert.ok(staged.some((f) => f.path === '.env'));
});

test('real probe: no origin remote means no main on the remote', async () => {
  const d = mkdtempSync(join(tmpdir(), 'btb-noremote-'));
  git(d, 'init', '-q', '-b', 'main');
  assert.equal(await makeProbe(d).remoteHasMain(), false);
  assert.equal(await makeProbe(d).hasCommits(), false);
});

test('rollup maps GitHub check results', () => {
  assert.equal(rollup([]), 'none');
  assert.equal(rollup([{ status: 'COMPLETED', conclusion: 'SUCCESS' }, { state: 'SUCCESS' }]), 'pass');
  assert.equal(rollup([{ status: 'COMPLETED', conclusion: 'FAILURE' }]), 'fail');
  assert.equal(rollup([{ state: 'ERROR' }]), 'fail');
  assert.equal(rollup([{ status: 'IN_PROGRESS', conclusion: '' }]), 'pending');
  assert.equal(rollup([{ state: 'PENDING' }]), 'pending');
  assert.equal(rollup([{ status: 'COMPLETED', conclusion: 'SKIPPED' }]), 'pass');
});
