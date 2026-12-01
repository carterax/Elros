import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readDrizzle, readDrizzleConfigs, needsMigration } from '../lib/drizzle.mjs';
import { mkdirSync } from 'node:fs';

const dirWith = (name, text) => {
  const d = mkdtempSync(join(tmpdir(), 'btb-drizzle-'));
  writeFileSync(join(d, name), text);
  return d;
};

test('reads schema and out from drizzle.config.ts', () => {
  const d = dirWith('drizzle.config.ts', "export default { schema: './src/db/schema.ts', out: './drizzle', dialect: 'postgresql' }");
  assert.deepEqual(readDrizzle(d), { schema: ['src/db/schema.ts'], out: 'drizzle' });
});

test('reads a schema array and cuts globs, out defaults to drizzle', () => {
  const d = dirWith('drizzle.config.js', 'module.exports = { schema: ["./src/db/schema/*.ts", "./src/auth.ts"] }');
  assert.deepEqual(readDrizzle(d), { schema: ['src/db/schema/', 'src/auth.ts'], out: 'drizzle' });
});

test('no config means no drizzle', () => {
  assert.equal(readDrizzle(mkdtempSync(join(tmpdir(), 'btb-none-'))), null);
});

const cfg = { schema: ['src/db/schema.ts'], out: 'drizzle' };

test('a schema change without a new migration needs one', () => {
  assert.equal(needsMigration([{ path: 'src/db/schema.ts', status: 'M' }], cfg), true);
});

test('a schema change with a new migration is fine', () => {
  assert.equal(needsMigration([{ path: 'src/db/schema.ts', status: 'M' }, { path: 'drizzle/0007_x.sql', status: 'A' }], cfg), false);
});

test('an edited old migration does not count as new', () => {
  assert.equal(needsMigration([{ path: 'src/db/schema.ts', status: 'M' }, { path: 'drizzle/0003_y.sql', status: 'M' }], cfg), true);
});

test('no schema change or no config needs nothing', () => {
  assert.equal(needsMigration([{ path: 'src/app.ts', status: 'M' }], cfg), false);
  assert.equal(needsMigration([{ path: 'src/db/schema.ts', status: 'M' }], null), false);
});

test('the kickoff site config is read too, with its paths under site/', () => {
  const d = mkdtempSync(join(tmpdir(), 'btb-site-'));
  mkdirSync(join(d, 'site'));
  writeFileSync(join(d, 'site/drizzle.config.ts'), "export default defineConfig({ dialect: 'sqlite', schema: './schema.ts', out: './migrations' })");
  assert.deepEqual(readDrizzleConfigs(d), [{ schema: ['site/schema.ts'], out: 'site/migrations' }]);
  writeFileSync(join(d, 'drizzle.config.ts'), "export default { schema: './src/db/schema.ts', out: './drizzle' }");
  assert.equal(readDrizzleConfigs(d).length, 2);
});
