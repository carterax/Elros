import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { KICKOFF_STEPS } from '../lib/kickoff.mjs';

const at = (p) => new URL(`../skills/kickoff/${p}`, import.meta.url);
const STEPS = ['1-brief', '2-name', '3-taste-library', '4-directions', '5-variants', '6-brand', '7-landing'];

test('every step has its file', () => {
  for (const s of STEPS) assert.ok(existsSync(at(`steps/${s}.md`)), s);
});

const skill = existsSync(at('SKILL.md')) ? readFileSync(at('SKILL.md'), 'utf8') : '';
const all = skill + STEPS.map((s) => (existsSync(at(`steps/${s}.md`)) ? readFileSync(at(`steps/${s}.md`), 'utf8') : '')).join('\n');

test('the skill has its frontmatter and fires on starting a company', () => {
  assert.match(skill, /^---\nname: kickoff\ndescription: .+\n---\n/);
  assert.match(skill.split('\n---\n')[0], /starting a company/);
});

test('the skill names the steps the session status shows', () => {
  for (const { label } of KICKOFF_STEPS) assert.ok(skill.includes(label), label);
});

test('kickoff carries every decided detail', () => {
  for (const s of [
    'grilling', 'brand/brief.md', 'brand/name.md', 'rdap.org', 'not legal advice', 'gh repo rename',
    'templates/variation-app', 'check-brand.mjs', 'Aesthetic', 'Reference', 'Intent', 'Guardrails',
    '5 with the taste skill', '5 with impeccable', 'brand/picks.json', 'fal.ai', 'FAL_KEY', 'estimated cost',
    'Claude in Chrome', 'brand/DESIGN.md', 'preview-approved', 'templates/site', 'site-deploy.yml',
    'gh secret set', 'merging this puts it live', 'package-lock.json', 'never committed',
    'git check-ignore', '.git/info/exclude', 'curl -sL', 'data.iana.org/rdap/dns.json', 'whois',
    'gh repo rename --yes', 'lowercase with dashes',
  ]) assert.ok(all.includes(s), s);
});

test('no em dashes, no Higgsfield, nothing from IJE', () => {
  assert.ok(!all.includes('—'));
  assert.ok(!/higgsfield/i.test(all));
  assert.ok(!/\bIje\b|\bIJE\b/.test(all) && !/lagos|danfo/i.test(all));
});
