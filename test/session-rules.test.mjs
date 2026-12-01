import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const core = readFileSync(new URL('../rules/core.md', import.meta.url), 'utf8');
const more = readFileSync(new URL('../rules/more.md', import.meta.url), 'utf8');
const text = core + more;

test('session rules carry every decided rule', () => {
  for (const s of [
    'i would never do such a thing',
    'acs-agreed', 'preview-approved', 'tested', 'pr-open', 'review-done', 'review-skipped',
    '--base main', '--body-file', 'drizzle-kit generate', 'drizzle-kit push',
    'saves us a lot of back and forth', 'want a review loop?',
    'Apify', 'Claude in Chrome', 'skills@1.9.1', 'pkill -f', 'Co-Authored-By',
    'upload-screenshots.sh', 'stage.mjs', 'templates/pr-body.md', 'worktrees.mjs',
    'No preview:', 'merging this puts it live',
    'kickoff', 'DESIGN.md', 'App Store or Play Store', 'wrangler d1 migrations apply DB --local',
  ]) assert.ok(text.includes(s), s);
});

test('no em dashes', () => assert.ok(!text.includes('—')));
test('they/them grammar holds', () => assert.ok(!/they (gets|clicks|signs)\b/.test(text)));
test('each part fits its hook with room for the status', () => {
  assert.ok(core.length < 8500, `core is ${core.length}`);
  assert.ok(more.length < 9500, `more is ${more.length}`);
});

test('the preview is designed with all four design skills', () => {
  const preview = text.split('### 3. Preview')[1].split('### 4.')[0];
  for (const s of ['design-taste-frontend', 'impeccable', 'better-ui', 'better-typography']) assert.ok(preview.includes(s), s);
  assert.ok(!preview.includes('rough looks'));
});
