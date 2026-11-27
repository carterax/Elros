#!/usr/bin/env node
// Usage: node stage.mjs <stage> [--no-preview "<reason>"]
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { setStage } from '../lib/stage.mjs';

const [next, flag, reason] = process.argv.slice(2);
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
const commonDir = resolve(git('rev-parse', '--git-common-dir'));
const branch = git('symbolic-ref', '--quiet', '--short', 'HEAD');
const r = setStage(commonDir, branch, next, flag === '--no-preview' ? { noPreview: reason } : {});
if (!r.ok) {
  console.error(r.reason);
  process.exit(1);
}
console.log(`${branch} is now at ${next}`);
