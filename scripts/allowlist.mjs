#!/usr/bin/env node
// Usage: node allowlist.mjs <pluginRoot>. Backs up ~/.claude/settings.json once, then adds the allowlist.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { allowEntries, mergeAllow } from '../lib/settings.mjs';

const dir = join(homedir(), '.claude');
const file = join(dir, 'settings.json');
const backup = `${file}.bak-by-the-book`;
mkdirSync(dir, { recursive: true });
const current = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
if (existsSync(file) && !existsSync(backup)) copyFileSync(file, backup);
writeFileSync(file, JSON.stringify(mergeAllow(current, allowEntries(process.argv[2])), null, 2) + '\n');
console.log('Added the routine commands to the allowlist, so you will see fewer approval prompts.');
