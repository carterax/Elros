#!/usr/bin/env node
// Usage: node check-brand.mjs <variation app folder>. Prints what's wrong with its data, or that it looks right.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { checkVariationData } from '../lib/variation-data.mjs';

const dir = resolve(process.argv[2] ?? '.');
const read = (f) => {
  try { return JSON.parse(readFileSync(join(dir, 'data', f), 'utf8')); } catch (e) {
    console.error(`data/${f} can't be read: ${e.message.split('\n')[0]}`);
    process.exit(1);
  }
};
const problems = checkVariationData({ references: read('references.json'), directions: read('directions.json') }, (p) => existsSync(join(dir, p)));
for (const p of problems) console.error(p);
if (problems.length) process.exit(1);
console.log('brand data looks right');
