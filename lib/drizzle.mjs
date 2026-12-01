// Reads drizzle.config.* and decides whether a schema change came with its generated migration.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const CONFIGS = ['drizzle.config.ts', 'drizzle.config.js', 'drizzle.config.mjs', 'drizzle.config.cjs'];
const clean = (p) => p.trim().replace(/^\.\//, '').split('*')[0];
const strings = (s) => [...s.matchAll(/(['"`])(.+?)\1/g)].map((m) => m[2]);

/** @param {string} root @returns {{schema: string[], out: string}|null} */
export function readDrizzle(root) {
  const file = CONFIGS.map((f) => join(root, f)).find(existsSync);
  if (!file) return null;
  const text = readFileSync(file, 'utf8');
  const arr = /schema\s*:\s*\[([^\]]*)\]/.exec(text);
  const one = /schema\s*:\s*(['"`])(.+?)\1/.exec(text);
  const schema = (arr ? strings(arr[1]) : one ? [one[2]] : []).map(clean);
  const out = /out\s*:\s*(['"`])(.+?)\1/.exec(text);
  return { schema, out: out ? clean(out[2]).replace(/\/$/, '') : 'drizzle' };
}

/** Every drizzle config in the repo: the root one, and the kickoff site's under site/ with its paths prefixed. */
export function readDrizzleConfigs(root) {
  const site = readDrizzle(join(root, 'site'));
  return [
    readDrizzle(root),
    site && { schema: site.schema.map((s) => `site/${s}`), out: `site/${site.out}` },
  ].filter(Boolean);
}

/** @param {{path: string, status: string}[]} changed @param {{schema: string[], out: string}|null} cfg */
export function needsMigration(changed, cfg) {
  if (!cfg || !cfg.schema.length) return false;
  const schemaChanged = changed.some(({ path }) => cfg.schema.some((s) => path === s || (s.endsWith('/') && path.startsWith(s))));
  if (!schemaChanged) return false;
  const newMigration = changed.some(({ path, status }) => status.startsWith('A') && path.startsWith(`${cfg.out}/`) && path.endsWith('.sql'));
  return !newMigration;
}
