import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStatus, missingPlugins } from '../lib/status.mjs';

const base = { prs: [], stages: {}, dirty: [], branch: 'main', worktrees: [], missing: [] };
const next = (over) => /Next step: (.+)/.exec(buildStatus({ ...base, ...over }))[1];

test('missing setup comes first', () => {
  assert.match(next({ missing: ['gh login'], prs: [{ number: 3, title: 't', headRefName: 'a', baseRefName: 'dev' }] }), /elros:setup/);
});

test('a PR not aimed at main comes next', () => {
  assert.match(next({ prs: [{ number: 3, title: 't', headRefName: 'a', baseRefName: 'dev' }], dirty: ['x'] }), /retarget PR #3 to main/);
});

test('then unsaved work, naming the branch', () => {
  assert.match(next({ dirty: ['src/a.ts'], branch: 'feat/sign-up' }), /feat\/sign-up/);
});

test('then the PR furthest along, by its next stage', () => {
  const prs = [
    { number: 3, title: 'A', headRefName: 'a', baseRefName: 'main' },
    { number: 4, title: 'B', headRefName: 'b', baseRefName: 'main' },
  ];
  assert.match(next({ prs, stages: { a: 'pr-open', b: 'review-done' } }), /merge PR #4/);
  assert.match(next({ prs, stages: { a: 'pr-open' } }), /review loop on PR #3/);
});

test('a task on the current branch with no PR yet gets its next step', () => {
  assert.match(next({ branch: 'feat/x', stages: { 'feat/x': 'acs-agreed' } }), /preview/);
  assert.match(next({ branch: 'feat/x', stages: { 'feat/x': 'tested' } }), /open the PR/);
});

test('then merged worktrees', () => {
  assert.match(next({ worktrees: [{ path: '/w', branch: 'b', kb: 1024, merged: true }] }), /remove merged worktrees/);
});

test('otherwise ask what to build', () => {
  assert.match(next({}), /tell me what you want to build/);
});

test('the block shows PRs with stages, sizes in MB and safe-to-remove worktrees', () => {
  const s = buildStatus({
    ...base,
    prs: [{ number: 7, title: 'Sign-up page', headRefName: 'feat/sign-up', baseRefName: 'main' }],
    stages: { 'feat/sign-up': 'pr-open' },
    worktrees: [{ path: '/Users/x/app-wt', branch: 'feat/old', kb: 524288, merged: true }],
  });
  assert.match(s, /#7 Sign-up page \(feat\/sign-up\): pr-open/);
  assert.match(s, /512 MB/);
  assert.match(s, /PR merged, safe to remove/);
});

test('missingPlugins reads installed_plugins.json', () => {
  const installed = { plugins: { 'superpowers@claude-plugins-official': [], 'ponytail@ponytail': [] } };
  assert.deepEqual(missingPlugins(installed), ['impeccable']);
  assert.deepEqual(missingPlugins(null), ['superpowers', 'ponytail', 'impeccable']);
});

test('a kickoff step shows and is the next step when nothing else is open', () => {
  const s = buildStatus({ ...base, kickoff: { n: 2, label: 'pick and check the name' } });
  assert.match(s, /Kickoff: step 2 of 7, pick and check the name/);
  assert.match(next({ kickoff: { n: 2, label: 'pick and check the name' } }), /kickoff step 2: pick and check the name/);
});

test('open PRs still come before kickoff', () => {
  assert.match(next({ kickoff: { n: 7, label: 'x' }, prs: [{ number: 5, title: 't', headRefName: 'a', baseRefName: 'main' }] }), /PR #5/);
});

test('no kickoff, no kickoff line', () => assert.doesNotMatch(buildStatus(base), /Kickoff/));
