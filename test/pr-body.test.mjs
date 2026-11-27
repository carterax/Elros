import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkPrBody } from '../lib/pr-body.mjs';

const good = `## What changed
Adds the sign-up page.

## Preview
![preview](https://github.com/me/app/blob/pr-screenshots/feat/sign-up/preview.png?raw=true)

## Acceptance criteria
- [x] Entering an email shows the welcome screen (tested with playwright-cli)

## How to check it
1. Open /signup
2. Enter an email

## Screenshots
![signup](https://github.com/me/app/blob/pr-screenshots/feat/sign-up/signup.png?raw=true)
`;

test('a complete body has no problems', () => {
  assert.deepEqual(checkPrBody(good), []);
});

test('each missing heading is named', () => {
  for (const h of ['What changed', 'Preview', 'Acceptance criteria', 'How to check it', 'Screenshots']) {
    const body = good.replace(`## ${h}`, '## Something else');
    assert.ok(checkPrBody(body).some((p) => p.includes(h)), h);
  }
});

test('an unticked criterion is a problem', () => {
  const body = good.replace('- [x] Entering', '- [ ] Entering');
  assert.ok(checkPrBody(body).some((p) => /not ticked/.test(p)));
});

test('a bug fix can say there was no preview', () => {
  const body = good.replace(/## Preview\n.*\n/, '## Preview\nNo preview: bug fix restoring the sign-up button\n');
  assert.deepEqual(checkPrBody(body), []);
});

test('an empty preview section is a problem', () => {
  const body = good.replace(/## Preview\n.*\n/, '## Preview\n\n');
  assert.ok(checkPrBody(body).some((p) => p.includes('Preview')));
});

test('screenshots need a pr-screenshots link or the no-screens line', () => {
  const none = good.replace(/## Screenshots\n.*\n/, '## Screenshots\nNo screens changed.\n');
  assert.deepEqual(checkPrBody(none), []);
  const bad = good.replace(/## Screenshots\n.*\n/, '## Screenshots\nsee slack\n');
  assert.ok(checkPrBody(bad).some((p) => p.includes('Screenshots')));
});

test('how to check it needs numbered steps', () => {
  const body = good.replace('1. Open /signup\n2. Enter an email', 'open it');
  assert.ok(checkPrBody(body).some((p) => p.includes('How to check it')));
});
