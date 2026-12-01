import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, decideLine } from '../lib/rules.mjs';
import { fakeProbe, GOOD_BODY } from './fake-probe.mjs';


const run = (line, over) => decideLine(line, fakeProbe(over));
const DENY = /^i would never do such a thing\./;

async function expectDecision(line, over, decision, reasonRe) {
  const d = await run(line, over);
  assert.equal(d.decision, decision, `${line} → ${JSON.stringify(d)}`);
  if (decision === 'deny') assert.match(d.reason, DENY, line);
  if (reasonRe) assert.match(d.reason, reasonRe, line);
}

// ---- commits

test('commit-main: committing on main is denied', () => expectDecision('git commit -m x', { branch: 'main' }, 'deny', /main/));
test('commit-main: master too', () => expectDecision('git commit -m x', { branch: 'master' }, 'deny'));
test('commit-main: the first commit of an empty repo is allowed', () => expectDecision('git commit -m init', { branch: 'main', hasCommits: false }, 'allow'));
test('commit-detached: no branch asks', () => expectDecision('git commit -m x', { branch: null }, 'ask'));
test('no-verify: --no-verify is denied', () => expectDecision('git commit --no-verify -m x', {}, 'deny'));
test('no-verify: -n on commit is denied', () => expectDecision('git commit -n -m x', {}, 'deny'));
test('no-verify: on push too', () => expectDecision('git push --no-verify origin feat/x', {}, 'deny'));
test('secrets: a pending .env is denied', () =>
  expectDecision('git commit -m x', { pending: [{ path: '.env', added: 'A=1' }] }, 'deny', /\.env/));
test('secrets: the reason never holds the key', async () => {
  const key = 'sk_live_' + 'z'.repeat(24);
  const d = await run('git commit -m x', { pending: [{ path: 'a.ts', added: key }] });
  assert.equal(d.decision, 'deny');
  assert.ok(!d.reason.includes(key));
});
test('a normal commit on a branch is allowed', () => expectDecision('git commit -m "add page"', {}, 'allow'));

// ---- pushes

test('force: --force', () => expectDecision('git push --force origin feat/x', {}, 'deny'));
test('force: -f', () => expectDecision('git push -f', {}, 'deny'));
test('force: --force-with-lease', () => expectDecision('git push --force-with-lease', {}, 'deny'));
test('force: a + refspec', () => expectDecision('git push origin +feat/x', {}, 'deny'));
test('push-delete: --delete', () => expectDecision('git push origin --delete feat/x', {}, 'deny'));
test('push-delete: -d', () => expectDecision('git push -d origin feat/x', {}, 'deny'));
test('push-delete: a : refspec', () => expectDecision('git push origin :feat/x', {}, 'deny'));
test('push-delete: deleting pr-screenshots is denied too', () => expectDecision('git push origin :refs/heads/pr-screenshots', {}, 'deny'));
test('push-all: --all', () => expectDecision('git push --all', {}, 'deny'));
test('push-all: --mirror', () => expectDecision('git push --mirror', {}, 'deny'));
test('push-main: origin main', () => expectDecision('git push origin main', {}, 'deny', /PR/));
test('push-main: HEAD:main', () => expectDecision('git push origin HEAD:main', {}, 'deny'));
test('push-main: refs/heads/main', () => expectDecision('git push origin feat/x:refs/heads/main', {}, 'deny'));
test('push-main: bare push while on main', () => expectDecision('git push', { branch: 'main' }, 'deny'));
test('push-main: the first push of a new repo is allowed', () => expectDecision('git push -u origin main', { remoteHasMain: false }, 'allow'));
test('a branch push is allowed', () => expectDecision('git push -u origin feat/x', {}, 'allow'));
test('the screenshot upload push is allowed', () => expectDecision('git push origin abc123:refs/heads/pr-screenshots', {}, 'allow'));

// ---- branches and discarding

test('branch-delete-main: deleting main is denied', () => expectDecision('git branch -D main', {}, 'deny'));
test('branch-delete: deleting another branch asks', () => expectDecision('git branch -D feat/old', {}, 'ask', /feat\/old/));
test('branch-delete: -d asks too', () => expectDecision('git branch --delete feat/old', {}, 'ask'));
test('discard: reset --hard asks', () => expectDecision('git reset --hard HEAD~1', {}, 'ask'));
test('discard: clean -fd asks', () => expectDecision('git clean -fd', {}, 'ask'));
test('discard: checkout -- . asks', () => expectDecision('git checkout -- .', {}, 'ask'));
test('discard: checkout . asks', () => expectDecision('git checkout .', {}, 'ask'));
test('discard: restore asks', () => expectDecision('git restore src/a.ts', {}, 'ask'));
test('discard: restore --staged is fine', () => expectDecision('git restore --staged src/a.ts', {}, 'allow'));
test('discard: stash drop and clear ask', async () => {
  await expectDecision('git stash drop', {}, 'ask');
  await expectDecision('git stash clear', {}, 'ask');
});
test('switching branches is fine', () => expectDecision('git checkout -b feat/y', {}, 'allow'));

// ---- gh pr create

const CREATE = 'gh pr create --base main --title t --body-file pr.md';
test('pr-create-base: no --base', () => expectDecision('gh pr create --title t --body-file pr.md', {}, 'deny', /--base main/));
test('pr-create-base: a base other than main', () => expectDecision('gh pr create -B develop --body-file pr.md', {}, 'deny'));
test('pr-create-body: no --body-file', () => expectDecision('gh pr create --base main --title t --body "hi"', {}, 'deny', /--body-file/));
test('pr-create-proof: a body missing sections', () =>
  expectDecision(CREATE, { readFile: () => '## What changed\nx' }, 'deny', /Preview/));
test('pr-create-stage: not tested yet', () => expectDecision(CREATE, { stage: 'preview-approved' }, 'deny', /tested/));
test('pr-create-migration: schema changed without migration', () =>
  expectDecision(CREATE, {
    drizzle: { schema: ['src/db/schema.ts'], out: 'drizzle' },
    changedFiles: [{ path: 'src/db/schema.ts', status: 'M' }],
  }, 'deny', /migration/));
test('a good PR opens', () => expectDecision(CREATE, {}, 'allow'));
test('-B main and -F work too', () => expectDecision('gh pr create -B main -F pr.md', {}, 'allow'));

// ---- gh pr merge

const MERGE = 'gh pr merge 12 --squash --delete-branch';
const R = { stage: 'review-done' };
test('merge-flags: no --squash', () => expectDecision('gh pr merge 12 --merge', R, 'deny', /squash/));
test('merge-flags: --admin', () => expectDecision('gh pr merge 12 --squash --admin', R, 'deny'));
test('merge-state: not open', () => expectDecision(MERGE, { ...R, pr: { state: 'MERGED' } }, 'deny', /MERGED/));
test('merge-base: not main', () => expectDecision(MERGE, { ...R, pr: { baseRefName: 'feat/a' } }, 'deny', /feat\/a/));
test('merge-checks: failing', () => expectDecision(MERGE, { ...R, pr: { checks: 'fail' } }, 'deny', /fail/));
test('merge-checks: pending', () => expectDecision(MERGE, { ...R, pr: { checks: 'pending' } }, 'deny', /pending/));
test('merge-body: missing proof', () => expectDecision(MERGE, { ...R, pr: { body: 'hi' } }, 'deny', /Preview/));
test('merge-stage: review not offered', () => expectDecision(MERGE, { stage: 'pr-open' }, 'deny', /review/));
test('merge: review skipped is fine', () => expectDecision(MERGE, { stage: 'review-skipped' }, 'allow'));
test('merge: no checks configured is fine', () => expectDecision(MERGE, { ...R, pr: { checks: 'none' } }, 'allow'));
test('a good merge goes through', () => expectDecision(MERGE, R, 'allow'));

// ---- other

test('repo-delete', () => expectDecision('gh repo delete me/app --yes', {}, 'deny'));
test('drizzle-push: direct', () => expectDecision('drizzle-kit push', {}, 'deny', /generate/));
test('drizzle-push: npx', () => expectDecision('npx drizzle-kit push --force', {}, 'deny'));
test('drizzle-push: db:push scripts', async () => {
  await expectDecision('npm run db:push', {}, 'deny');
  await expectDecision('pnpm db:push', {}, 'deny');
  await expectDecision('yarn db:push', {}, 'deny');
});
test('drizzle generate and migrate are fine', async () => {
  await expectDecision('npx drizzle-kit generate', {}, 'allow');
  await expectDecision('npm run db:migrate', {}, 'allow');
});
test('sql-write: psql -c with a write', () => expectDecision('psql -c "ALTER TABLE users ADD x int"', {}, 'deny'));
test('sql-write: heredoc', () => expectDecision("psql $DATABASE_URL <<'SQL'\ndelete from users;\nSQL", {}, 'deny'));
test('sql-write: -f file', () => expectDecision('psql -f fix.sql', {}, 'deny'));
test('sql-write: sqlite3 and mysql', async () => {
  await expectDecision('sqlite3 dev.db "DROP TABLE x"', {}, 'deny');
  await expectDecision('mysql -e "truncate t"', {}, 'deny');
});
test('sql read is fine', async () => {
  await expectDecision('psql -l', {}, 'allow');
  await expectDecision('psql -c "select count(*) from users"', {}, 'allow');
});
test('unrelated commands are allowed', () => expectDecision('ls -la && npm test', {}, 'allow'));

// ---- Review Focus

test('RF1: chained and wrapped commands are judged bare', async () => {
  for (const line of [
    'cd app && git push origin main',
    'bash -c "git push -f"',
    'rtk git push origin main',
    'git -C ../wt push origin HEAD:main',
  ]) await expectDecision(line, {}, 'deny');
  await expectDecision('FOO=1 git commit -m x', { branch: 'main' }, 'deny');
});
test('RF1: git -C switches the folder the facts come from', async () => {
  let seen;
  const over = { readFile: (p, cwd) => { seen = cwd; return GOOD_BODY; } };
  await decideLine('cd app && gh pr create --base main --body-file pr.md', fakeProbe(over));
  assert.equal(seen, 'app');
});
test('RF2: gh failing during a merge denies with a login hint', () =>
  expectDecision(MERGE, { ...R, prThrows: true }, 'deny', /gh auth status/));
test('RF3: detached HEAD asks', () => expectDecision('git commit -m x', { branch: null }, 'ask'));
test('deny beats ask across commands', () => expectDecision('git reset --hard && git push -f', {}, 'deny'));
test('decide works on a bare argv', async () => {
  const d = await decide(['git', 'push', 'origin', 'main'], fakeProbe());
  assert.equal(d.decision, 'deny');
});

// ---- wrangler: live database and deploys only through the deploy workflow
for (const line of [
  'wrangler d1 migrations apply DB --remote',
  'npx wrangler d1 migrations apply DB --remote',
  'cd site && npx wrangler pages deploy',
  'wrangler pages deploy public --project-name acme',
  'npx wrangler@4.0.0 pages deploy',
  'wrangler d1 migrations create DB add_waitlist',
  'wrangler d1 execute DB --remote --command "DELETE FROM waitlist"',
  'bunx wrangler d1 execute DB --local --command "insert into waitlist (email) values (\'a@b.co\')"',
  'wrangler d1 execute DB --remote --file seed.sql',
  'wrangler d1 execute DB --remote',
]) test(`wrangler: denied: ${line}`, () => expectDecision(line, {}, 'deny'));

for (const line of [
  'wrangler d1 migrations apply DB --local',
  'wrangler d1 migrations apply DB',
  'wrangler d1 migrations list DB --remote',
  'wrangler d1 execute DB --remote --command "SELECT count(*) FROM waitlist"',
  'wrangler pages dev public',
  'npx wrangler dev',
]) test(`wrangler: allowed: ${line}`, () => expectDecision(line, {}, 'allow'));
test('wrangler: a global flag before the subcommand still gets checked', async () => {
  await expectDecision('wrangler -c site/wrangler.toml d1 migrations apply DB --remote', {}, 'deny');
  await expectDecision('wrangler --env production pages deploy', {}, 'deny');
  await expectDecision('wrangler --config=w.toml d1 execute DB --remote --command "DROP TABLE waitlist"', {}, 'deny');
});

for (const line of [
  'npx wrangler pages deployment create',
  'npx wrangler d1 migrations apply DB --remote=true',
  'npx wrangler d1 delete DB -y',
  'npx wrangler d1 time-travel restore DB --timestamp 1700000000',
  'wrangler d1 -c w.toml execute DB --remote --file x.sql',
  'wrangler d1 --env prod migrations apply DB --remote',
  'wrangler pages --cwd site deploy',
  'node node_modules/wrangler/bin/wrangler.js pages deploy',
  'wrangler d1 execute DB --remote --command "REPLACE INTO waitlist (email) VALUES (\'a@b.co\')"',
  'wrangler d1 execute DB --remote --command "SELECT 1" --command "DELETE FROM waitlist"',
]) test(`wrangler: review gap denied: ${line}`, () => expectDecision(line, {}, 'deny'));

test('wrangler: listing deployments is still fine', () => expectDecision('npx wrangler pages deployment list', {}, 'allow'));
test('sql: REPLACE INTO is a write for psql too', () => expectDecision('psql -c "REPLACE INTO t VALUES (1)"', {}, 'deny'));
test('sql: the replace() function is not a write', () => expectDecision('psql -c "SELECT replace(name, \'a\', \'b\') FROM t"', {}, 'allow'));
test('pr-create: a site schema change without its migration is denied', () =>
  expectDecision('gh pr create --base main --title t --body-file /tmp/b.md', {
    changedFiles: [{ path: 'site/schema.ts', status: 'M' }],
    drizzle: [{ schema: ['src/db/schema.ts'], out: 'drizzle' }, { schema: ['site/schema.ts'], out: 'site/migrations' }],
  }, 'deny', /migration/));
