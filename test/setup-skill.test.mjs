import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const text = readFileSync(new URL('../skills/setup/SKILL.md', import.meta.url), 'utf8');

test('setup has its frontmatter', () => {
  assert.match(text, /^---\nname: setup\ndescription: .+\n---\n/);
});

test('setup carries every decided install and step', () => {
  for (const s of [
    'xcode-select --install', 'brew install git node gh', 'gh auth login --web',
    '@playwright/cli@0.1.25', 'playwright-cli install-browser', 'playwright-cli install --skills',
    'superpowers@claude-plugins-official', 'ponytail@ponytail', 'impeccable@impeccable',
    'design-taste-frontend', 'better-ui', 'better-typography', 'ayghri/i-have-adhd', 'skills@1.9.1',
    'api.mobbin.com/mcp', 'allowlist.mjs', 'templates/gitignore', 'templates/pr-checks.yml',
    'branches/main/protection', 'enforce_admins', 'mattpocock/skills -g -a claude-code -s grilling grill-me', 'have you built software before', 'kickoff', 'new company', '22.12', '--no-preview',
    'get.maestro.mobile.dev', "you're set, tell me what you want to build",
  ]) assert.ok(text.includes(s), s);
});

test('no em dashes', () => assert.ok(!text.includes('—')));
