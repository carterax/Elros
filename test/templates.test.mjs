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
  for (const line of ['.env', '.env.*', '!.env.example', '*.pem', '*.key', 'node_modules/', '.playwright-cli/', 'qa/*.png', '/brand/', '.dev.vars', '.wrangler/'])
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

test('the deploy workflow runs on main and migrates before it deploys', () => {
  const y = read('templates/site-deploy.yml');
  assert.match(y, /branches: \[main\]/);
  const migrate = y.indexOf('wrangler d1 migrations apply DB --remote');
  const deploy = y.indexOf('wrangler pages deploy');
  assert.ok(migrate > 0 && deploy > migrate, 'migrate comes before deploy');
  assert.match(y, /secrets\.CLOUDFLARE_API_TOKEN/);
  assert.match(y, /secrets\.CLOUDFLARE_ACCOUNT_ID/);
});

test('the site template has no push script and pins its packages', () => {
  const p = JSON.parse(read('templates/site/package.json'));
  assert.ok(!Object.keys(p.scripts ?? {}).some((k) => /push/.test(k)), 'no push script');
  assert.equal(p.scripts['db:generate'], 'drizzle-kit generate');
  for (const [k, v] of Object.entries({ ...p.dependencies, ...p.devDependencies })) assert.match(v, /^\d+\.\d+\.\d+$/, k);
  for (const k of ['drizzle-kit', 'drizzle-orm', 'wrangler']) assert.ok(p.devDependencies[k], k);
});

test('Cloudflare publishes only site/public and reads the generated migrations', () => {
  const w = read('templates/site/wrangler.toml');
  assert.match(w, /pages_build_output_dir = "public"/);
  assert.match(w, /migrations_dir = "migrations"/);
  assert.match(w, /binding = "DB"/);
  assert.match(read('templates/site/drizzle.config.ts'), /out: '\.\/migrations'/);
});

test('the site template carries nothing from IJE and no em dashes', () => {
  for (const f of [...walk('templates/site'), 'templates/site-deploy.yml']) {
    const t = read(f);
    assert.ok(!/\bIje\b|\bIJE\b/.test(t) && !/lagos|danfo/i.test(t), f);
    assert.ok(!t.includes('—'), `${f} has an em dash`);
  }
});

test('brand/ is ignored only at the repo root', () => assert.ok(!read('templates/gitignore').split('\n').includes('brand/')));

test('the PR check also compares the kickoff site schema with its migrations', () =>
  assert.match(read('templates/pr-checks.yml'), /hashFiles\('site\/drizzle\.config\.\*'\)/));

test('the deploy keeps the Cloudflare token away from npm installs and reads only', () => {
  const y = read('templates/site-deploy.yml');
  assert.ok(y.indexOf('CLOUDFLARE_API_TOKEN') > y.indexOf('run: npm ci'), 'token only on the wrangler steps');
  assert.match(y, /permissions:\s*\n\s*contents: read/);
  assert.match(y, /wrangler pages deploy --branch main/);
});

test('the thank-you is announced to screen readers', () =>
  assert.match(read('templates/site/waitlist-form.html'), /id="wl-thanks"[^>]*role="status"|role="status"[^>]*id="wl-thanks"/));
