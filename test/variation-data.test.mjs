import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkVariationData } from '../lib/variation-data.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../templates/variation-app/data/${p}`, import.meta.url), 'utf8'));
const templateData = { references: read('references.json'), directions: read('directions.json') };

const ref = { name: 'Studio', url: 'https://studio.example', cat: 'editorial', desc: 'd', tags: ['a'], brief: 'b', img: 'i' };
const dir = (over = {}) => ({
  id: 'quiet-ledger', name: 'Quiet Ledger', palette: ['#112233', '#445566', '#778899'], vocab: ['a', 'b', 'c'],
  brief: 'b', img: 'i', kept: true, variants: [], ...over,
});
const app = (over = {}) => ({
  references: { ...templateData.references, company: 'Acme', references: [ref] },
  directions: { directions: [dir(over)] },
});

test('the empty template passes', () => assert.deepEqual(checkVariationData(templateData, () => true), []));

test('a minimal reference and a kept direction with no variants yet pass', () =>
  assert.deepEqual(checkVariationData(app(), () => true), []));

test('a palette colour that is not a hex is named', () => {
  const p = checkVariationData(app({ palette: ['#112233', 'red', '#445566'] }), () => true);
  assert.equal(p.length, 1);
  assert.match(p[0], /red/);
});

test('a reference in an unknown category is named', () => {
  const a = app();
  a.references.references = [{ ...ref, cat: 'nope' }];
  assert.match(checkVariationData(a, () => true)[0], /nope/);
});

test('a reference without a web address is named', () => {
  const a = app();
  a.references.references = [{ ...ref, url: 'studio.example' }];
  assert.match(checkVariationData(a, () => true)[0], /Studio/);
});

test('a direction id that is not a slug is named', () =>
  assert.match(checkVariationData(app({ id: 'Quiet Ledger' }), () => true)[0], /Quiet Ledger/));

test('a variant file that does not exist is named', () => {
  const p = checkVariationData(app({ variants: [{ label: 'taste-1', file: 'variants/quiet-ledger/taste-1.html' }] }), () => false);
  assert.match(p[0], /taste-1\.html/);
});

test('an empty company name is named', () => {
  const a = app();
  a.references.company = ' ';
  assert.match(checkVariationData(a, () => true)[0], /company/);
});

test('a category without its vocabulary is named', () => {
  const a = app();
  a.references.categories = { ...a.references.categories, extra: { name: 'Extra', desc: 'd' } };
  assert.match(checkVariationData(a, () => true)[0], /Extra|extra/);
});

test('a built-in name is not a category', () => {
  const a = app();
  a.references.references = [{ ...ref, cat: 'toString' }];
  assert.match(checkVariationData(a, () => true)[0], /toString/);
});

test('references that are not a list are named', () => {
  const a = app();
  a.references.references = { name: 'x' };
  assert.match(checkVariationData(a, () => true)[0], /list/);
});
