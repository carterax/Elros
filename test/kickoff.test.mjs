import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { KICKOFF_STEPS, kickoffStep, readKickoff } from '../lib/kickoff.mjs';

const repo = (files = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'kickoff-'));
  for (const [p, body] of Object.entries(files)) {
    mkdirSync(join(dir, p, '..'), { recursive: true });
    if (!p.endsWith('/')) writeFileSync(join(dir, p), body);
  }
  return dir;
};

test('the seven steps, in order', () => {
  assert.deepEqual(KICKOFF_STEPS.map((s) => s.label), [
    'agree the company brief', 'pick and check the name', 'build the taste library', 'pick the design directions',
    'run the variant rounds and pick one', 'make the logo, images and DESIGN.md', 'build the landing page through the loop',
  ]);
  assert.deepEqual(KICKOFF_STEPS.map((s) => s.n), [1, 2, 3, 4, 5, 6, 7]);
});

test('no brand folder means no kickoff, even with a site and a DESIGN.md', () => {
  const dir = repo({ 'site/public/index.html': '<h1>x</h1>', 'DESIGN.md': '# d' });
  assert.equal(readKickoff(dir, true, false), null);
});

test('an empty brand folder starts at the brief', () => {
  assert.deepEqual(readKickoff(repo({ 'brand/x/': '' }), false, true), { n: 1, label: 'agree the company brief' });
});

test('each signal moves to the next step', () => {
  const all = { brief: true, name: true, references: 3, keptDirections: 2, pickedVariant: true, design: true, live: true };
  assert.equal(kickoffStep(all), null);
  assert.equal(kickoffStep({ ...all, brief: false }).n, 1);
  assert.equal(kickoffStep({ ...all, references: 0 }).n, 3);
  assert.equal(kickoffStep({ ...all, keptDirections: 0 }).n, 4);
  assert.equal(kickoffStep({ ...all, pickedVariant: false }).n, 5);
  assert.equal(kickoffStep({ ...all, design: false }).n, 6);
  assert.equal(kickoffStep({ ...all, live: false }).n, 7);
});

test('brand files on disk drive the step', () => {
  const app = 'brand/variation-app/data/';
  const dir = repo({
    'brand/brief.md': 'b', 'brand/name.md': 'n',
    [app + 'references.json']: JSON.stringify({ references: [{ name: 'a' }] }),
    [app + 'directions.json']: JSON.stringify({ directions: [{ id: 'a', kept: false }, { id: 'b', kept: true }] }),
    'brand/picks.json': JSON.stringify({ direction: 'b', variant: 'variants/b/taste-1.html' }),
    'brand/DESIGN.md': '# d',
  });
  assert.equal(readKickoff(dir, false, true).n, 7);
  assert.equal(readKickoff(dir, true, true), null);
});

test('broken JSON in brand/ reads as not done, never throws', () => {
  const dir = repo({ 'brand/brief.md': 'b', 'brand/name.md': 'n', 'brand/variation-app/data/references.json': '{not json' });
  assert.equal(readKickoff(dir, false, true).n, 3);
});

test('the SessionStart hook prints the kickoff step for a repo with brand/', async () => {
  const { spawnSync, execFileSync } = await import('node:child_process');
  const dir = repo({ 'brand/brief.md': 'b' });
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir });
  const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
  const r = spawnSync('bash', [`${root}/hooks/run.sh`, 'session-start', 'core'], {
    input: JSON.stringify({ cwd: dir }), encoding: 'utf8',
    env: { HOME: mkdtempSync(join(tmpdir(), 'home-')), PATH: process.env.PATH },
  });
  assert.match(JSON.parse(r.stdout).hookSpecificOutput.additionalContext, /Kickoff: step 2 of 7, pick and check the name/);
});

test('a brand folder that is not kickoff\'s is left alone', () => {
  assert.equal(readKickoff(repo({ 'brand/logo.svg': '<svg/>' }), false, false), null);
});

test('a brief marks brand/ as kickoff\'s even when git does not ignore it', () => {
  assert.equal(readKickoff(repo({ 'brand/brief.md': 'b' }), false, false).n, 2);
});

test('a live site ends kickoff, even when brand/ later lost files', () => {
  assert.equal(readKickoff(repo({ 'brand/brief.md': 'b', 'brand/name.md': 'n' }), true, true), null);
});

test('a session started in a subfolder of a live company shows no kickoff', async () => {
  const { spawnSync, execFileSync } = await import('node:child_process');
  const dir = repo({ 'brand/brief.md': 'b', 'site/public/index.html': '<h1>x</h1>' });
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir });
  g('init', '-q', '-b', 'main'); g('add', 'site'); g('commit', '-q', '-m', 'site');
  const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
  const r = spawnSync('bash', [`${root}/hooks/run.sh`, 'session-start', 'core'], {
    input: JSON.stringify({ cwd: join(dir, 'site') }), encoding: 'utf8',
    env: { HOME: mkdtempSync(join(tmpdir(), 'home-')), PATH: process.env.PATH },
  });
  assert.doesNotMatch(JSON.parse(r.stdout).hookSpecificOutput.additionalContext, /Kickoff:/);
});
