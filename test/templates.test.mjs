import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the checks workflow has the job the branch protection requires', () => {
  const y = read('templates/pr-checks.yml');
  assert.match(y, /^  check:$/m);
  assert.match(y, /drizzle-kit generate/);
  assert.match(y, /on: pull_request/);
});

test('the gitignore template keeps secrets out but the example in', () => {
  const g = read('templates/gitignore').split('\n');
  for (const line of ['.env', '.env.*', '!.env.example', '*.pem', '*.key', 'node_modules/', '.playwright-cli/', 'qa/*.png'])
    assert.ok(g.includes(line), line);
});

test('the mobbin copy points at the plugin, not the owner\'s machine', () => {
  const m = read('skills/mobbin-research/SKILL.md');
  assert.ok(!m.includes('~/.claude/skills'));
  assert.match(m, /<Plugin folder>\/skills\/mobbin-research\/embed\.py/);
  assert.match(m, /open report\.html/);
  assert.ok(read('skills/mobbin-research/embed.py').startsWith('#!/usr/bin/env python3'));
});
