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

const { readdirSync, statSync } = await import('node:fs');
const walk = (rel) => readdirSync(new URL(`../${rel}`, import.meta.url)).flatMap((f) =>
  statSync(new URL(`../${rel}/${f}`, import.meta.url)).isDirectory() ? walk(`${rel}/${f}`) : [`${rel}/${f}`]);

test('the variation app template carries nothing from IJE', () => {
  for (const f of walk('templates/variation-app')) {
    const t = read(f);
    assert.ok(!/\bIje\b|\bIJE\b/.test(t) && !/lagos|danfo/i.test(t), f);
    assert.ok(!t.includes('—'), `${f} has an em dash`);
  }
});

test('the variation app pins its packages exactly', () => {
  const p = JSON.parse(read('templates/variation-app/package.json'));
  for (const [k, v] of Object.entries({ ...p.dependencies, ...p.devDependencies })) assert.match(v, /^\d+\.\d+\.\d+$/, k);
  assert.ok(p.devDependencies.vite);
});
