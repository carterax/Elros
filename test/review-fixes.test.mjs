// Findings from the final review, each pinned by a test that failed first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { decideLine } from '../lib/rules.mjs';
import { splitCommands, expandPath } from '../lib/shell.mjs';
import { setStage, readStage } from '../lib/stage.mjs';
import { findSecrets } from '../lib/secrets.mjs';
import { fakeProbe } from './fake-probe.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const hook = join(root, 'hooks/pre-tool-use.mjs');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const run = (line, over) => decideLine(line, fakeProbe(over));
const decision = async (line, over = {}) => (await run(line, over)).decision;

function realRepo(dir = mkdtempSync(join(tmpdir(), 'btb-fix-'))) {
  git(dir, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  const work = join(dir, 'app');
  git(dir, 'init', '-q', '-b', 'main', 'app');
  git(work, 'config', 'user.email', 't@t');
  git(work, 'config', 'user.name', 't');
  writeFileSync(join(work, 'a.txt'), 'a');
  git(work, 'add', 'a.txt');
  git(work, 'commit', '-qm', 'init');
  git(work, 'remote', 'add', 'origin', join(dir, 'origin.git'));
  git(work, 'push', '-q', 'origin', 'main');
  return work;
}
const hookSays = (command, cwd, env = {}) => {
  const r = spawnSync(process.execPath, [hook], { input: JSON.stringify({ tool_input: { command }, cwd }), encoding: 'utf8', env: { ...process.env, ...env } });
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : 'allow';
};

// ---- C1: the session context fits Claude Code's 10,000 character cap per hook

test('C1: every SessionStart hook output stays under 10,000 characters and all rules still arrive', () => {
  const home = mkdtempSync(join(tmpdir(), 'btb-home-'));
  mkdirSync(join(home, '.claude/skills/i-have-adhd'), { recursive: true });
  writeFileSync(join(home, '.claude/skills/i-have-adhd/SKILL.md'), '---\nname: i-have-adhd\n---\n' + 'x'.repeat(7200));
  const repo = mkdtempSync(join(tmpdir(), 'btb-c1-'));
  git(repo, 'init', '-q', '-b', 'main');
  const { hooks } = JSON.parse(readFileSync(join(root, 'hooks/hooks.json'), 'utf8'));
  const cmds = hooks.SessionStart[0].hooks.map((h) => h.command);
  assert.ok(cmds.length >= 2, 'context is split across hooks');
  let all = '';
  for (const c of cmds) {
    const r = spawnSync('bash', ['-c', c.replaceAll('${CLAUDE_PLUGIN_ROOT}', root.replace(/\/$/, ''))], {
      input: JSON.stringify({ cwd: repo }), encoding: 'utf8',
      env: { HOME: home, PATH: `${dirname(process.execPath)}:/usr/bin:/bin` },
    });
    assert.equal(r.status, 0, r.stderr);
    const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
    assert.ok(ctx.length < 10000, `${c} gave ${ctx.length} characters`);
    all += ctx;
  }
  for (const s of ['Plugin folder: /', 'Next step:', 'i would never do such a thing', '### 8. Merge', '## Standing habits', '## House rules', 'ADHD MODE ACTIVE'])
    assert.ok(all.includes(s), s);
  assert.ok(all.indexOf('Plugin folder:') < all.indexOf('### 1. Start'), 'status and folder come first');
});

// ---- C2: secrets can't slip through git add && git commit, or a push

test('C2: git add -A && git commit with an untracked .env is denied (real hook)', () => {
  const work = realRepo();
  git(work, 'switch', '-qc', 'feat/x');
  writeFileSync(join(work, '.env'), 'KEY=1');
  assert.equal(hookSays('git add -A && git commit -m x', work), 'deny');
});

test('C2: a key in an untracked file is caught at commit time (real hook)', () => {
  const work = realRepo();
  git(work, 'switch', '-qc', 'feat/x');
  writeFileSync(join(work, 'key.js'), `const k = "sk_live_${'9'.repeat(24)}";`);
  assert.equal(hookSays('git add key.js && git commit -m x', work), 'deny');
  assert.equal(hookSays('git commit -m x key.js', work), 'deny');
});

test('C2: a push that would carry a committed secret is denied (real hook)', () => {
  const work = realRepo();
  git(work, 'switch', '-qc', 'feat/x');
  writeFileSync(join(work, 'key.js'), `const k = "sk_live_${'9'.repeat(24)}";`);
  git(work, 'add', 'key.js');
  git(work, 'commit', '-qm', 'oops');
  assert.equal(hookSays('git push -u origin feat/x', work), 'deny');
});

test('C2: a clean push is still allowed (real hook)', () => {
  const work = realRepo();
  git(work, 'switch', '-qc', 'feat/x');
  writeFileSync(join(work, 'b.txt'), 'b');
  git(work, 'add', 'b.txt');
  git(work, 'commit', '-qm', 'b');
  assert.equal(hookSays('git push -u origin feat/x', work), 'allow');
});

test('C2: rules scan pushed content', async () => {
  assert.equal(await decision('git push -u origin feat/x', { pushed: () => [{ path: '.env', added: 'A=1' }] }), 'deny');
});

// ---- C3: a folder that can't be resolved never opens main

test('C3: ~ and $HOME are expanded', () => {
  assert.equal(expandPath('~/app'), join(homedir(), 'app'));
  assert.equal(expandPath('$HOME/app'), join(homedir(), 'app'));
  assert.equal(expandPath('${HOME}/app'), join(homedir(), 'app'));
  assert.equal(splitCommands('cd ~/app && git status').at(-1).cwd, join(homedir(), 'app'));
});

test('C3: cd ~/app && git push origin main is denied in a real repo under HOME (real hook)', () => {
  const home = mkdtempSync(join(tmpdir(), 'btb-c3home-'));
  realRepo(home);
  for (const line of ['cd ~/app && git push origin main', 'cd "$HOME/app" && git push origin main', 'git -C ~/app push origin main'])
    assert.equal(hookSays(line, '/', { HOME: home }), 'deny', line);
});

test('C3: a folder that does not exist asks instead of allowing (real hook)', () => {
  assert.equal(hookSays('cd /nope/nowhere && git push origin main', '/'), 'ask');
});

// ---- I1: merge reads the stage of the PR's own branch

test('I1: merge checks the PR branch stage, not the current one', async () => {
  const stageOf = (b) => (b === 'feat/pr' ? 'review-done' : 'pr-open');
  assert.equal(await decision('gh pr merge 14 --squash', { stageOf, stage: 'pr-open', pr: { headRefName: 'feat/pr' } }), 'allow');
  const stageOf2 = (b) => (b === 'feat/pr' ? 'pr-open' : 'review-done');
  assert.equal(await decision('gh pr merge 14 --squash', { stageOf: stageOf2, stage: 'review-done', pr: { headRefName: 'feat/pr' } }), 'deny');
});

// ---- I2: a task can always restart

test('I2: acs-agreed restarts a branch from any stage', () => {
  const d = mkdtempSync(join(tmpdir(), 'btb-i2-'));
  for (const s of ['acs-agreed', 'preview-approved', 'tested', 'pr-open', 'review-done']) setStage(d, 'b', s);
  assert.deepEqual(setStage(d, 'b', 'acs-agreed'), { ok: true });
  assert.equal(readStage(d, 'b'), 'acs-agreed');
});

// ---- I3: un-tracking a .env is allowed

test('I3: git rm --cached .env then commit is allowed (real hook)', () => {
  const work = realRepo();
  git(work, 'switch', '-qc', 'feat/x');
  writeFileSync(join(work, '.env'), 'KEY=1');
  execFileSync('git', ['add', '-f', '.env'], { cwd: work });
  execFileSync('git', ['commit', '-qm', 'tracked env'], { cwd: work });
  execFileSync('git', ['rm', '-q', '--cached', '.env'], { cwd: work });
  writeFileSync(join(work, '.gitignore'), '.env\n');
  execFileSync('git', ['add', '.gitignore'], { cwd: work });
  assert.equal(hookSays("git commit -m 'stop tracking .env'", work), 'allow');
});

// ---- I4: ordinary names that contain sk- are not keys

test('I4: names containing sk- are not flagged', () => {
  for (const s of ['task-management-dashboard', 'desk-navigation-container', './risk-assessment-calculator-v2', '/ask-question-modal-wrapper'])
    assert.equal(findSecrets([{ path: 'a.ts', added: s }]).length, 0, s);
  assert.equal(findSecrets([{ path: 'a.ts', added: 'k = "sk-proj-abc123def456ghi789jkl0"' }]).length, 1);
});

// ---- I5: a body file path with ~ or $VAR is read, and a bad path gets its own message

test('I5: --body-file with ~ is expanded before reading', async () => {
  let seen;
  await decideLine('gh pr create --base main --body-file ~/pr.md', fakeProbe({ readFile: (p) => { seen = p; return ''; } }));
  assert.equal(seen, join(homedir(), 'pr.md'));
});

test('I5: an unreadable body file says so, not "gh auth status"', async () => {
  const d = await run('gh pr create --base main --body-file /nope/pr.md', { readFile: () => { throw new Error('ENOENT'); } });
  assert.equal(d.decision, 'deny');
  assert.match(d.reason, /body file/);
  assert.doesNotMatch(d.reason, /gh auth status/);
});

// ---- I6: SQL through stdin

test('I6: SQL fed through stdin is denied, reads and listing still work', async () => {
  for (const line of ['psql < x.sql', 'cat x.sql | psql', "echo 'DROP TABLE x' | psql", 'psql $DATABASE_URL'])
    assert.equal(await decision(line), 'deny', line);
  for (const line of ['psql -l', 'psql --version', 'psql -c "select 1"', 'sqlite3 dev.db "select * from users"'])
    assert.equal(await decision(line), 'allow', line);
});

// ---- I7: gh global flags, aliases and api writes

test('I7: gh --repo before the subcommand is still checked', async () => {
  assert.equal(await decision('gh --repo o/r pr merge 12 --squash', { stage: 'review-done', pr: { checks: 'fail' } }), 'deny');
  assert.equal(await decision('gh -R o/r pr create --title t', {}), 'deny');
});

test('I7: gh pr new is gh pr create', async () => {
  assert.equal(await decision('gh pr new --title t'), 'deny');
});

test('I7: gh api writes that merge, move refs or drop protection are denied', async () => {
  for (const line of [
    'gh api -X PUT repos/o/r/pulls/12/merge',
    'gh api --method DELETE repos/o/r/branches/main/protection',
    'gh api -X DELETE repos/o/r/git/refs/heads/x',
    'gh api -X PATCH repos/o/r/git/refs/heads/main -F force=true',
    'gh api repos/o/r/git/refs -f ref=refs/heads/x -f sha=abc',
  ]) assert.equal(await decision(line), 'deny', line);
  assert.equal(await decision('gh api -X PUT repos/o/r/branches/main/protection --input -'), 'allow', 'setup protects main');
  assert.equal(await decision('gh api repos/o/r/pulls/12'), 'allow', 'reads are fine');
});

// ---- I8: commands that make commits are treated like commit on main

test('I8: revert, cherry-pick, merge and am on main are denied', async () => {
  for (const line of ['git revert abc123', 'git cherry-pick abc123', 'git merge feat/x', 'git am patch.mbox'])
    assert.equal(await decision(line, { branch: 'main' }), 'deny', line);
  assert.equal(await decision('git merge --ff-only origin/main', { branch: 'main' }), 'allow');
  assert.equal(await decision('git pull', { branch: 'main' }), 'allow');
  assert.equal(await decision('git revert abc123', { branch: 'fix/undo' }), 'allow');
});

// ---- I9: the checks workflow works without a lockfile and only checks migrations for drift

test('I9: npm steps need a lockfile or package.json, drift check looks at migrations only', () => {
  const y = readFileSync(join(root, 'templates/pr-checks.yml'), 'utf8');
  assert.match(y, /run: npm ci\n\s+if: hashFiles\('package-lock\.json'\) != ''/);
  assert.match(y, /run: npm run build --if-present\n\s+if: hashFiles\('package\.json'\) != ''/);
  assert.doesNotMatch(y, /test -z "\$\(git status --porcelain\)"/);
  assert.match(y, /\\\.sql\$/);
});

// ---- I10: wrapped and aliased git and gh

test('I10: absolute paths to git and gh are judged the same', async () => {
  assert.equal(await decision('/usr/bin/git push origin main'), 'deny');
  assert.equal(await decision('/opt/homebrew/bin/gh pr merge 12', { stage: 'review-done' }), 'deny');
});

test('I10: shell keywords and wrapper flags are stripped', async () => {
  for (const line of [
    'if true; then echo; else git commit -m x; fi',
    'for f in a; do git commit -m x; done',
    '! git commit -m x',
    'env -i git commit -m x',
    'sudo -u me git commit -m x',
    'time -p git commit -m x',
    'nice -n 5 git commit -m x',
    'timeout 30 git commit -m x',
  ]) assert.equal(await decision(line, { branch: 'main' }), 'deny', line);
});

test('I10: @ and $(...) refspecs resolve to the current branch', async () => {
  assert.equal(await decision('git push origin @', { branch: 'main' }), 'deny');
  assert.equal(await decision('git push origin "$(git branch --show-current)"', { branch: 'main' }), 'deny');
  assert.equal(await decision('git push origin "$(git branch --show-current)"', { branch: 'feat/x' }), 'allow');
});

// ---- M1 (re-graded): a crashed hook never lets the command through

test('M1: run.sh turns a crashed hook into ask', () => {
  const fake = mkdtempSync(join(tmpdir(), 'btb-m1-'));
  writeFileSync(join(fake, 'node'), '#!/bin/bash\nexit 3\n', { mode: 0o755 });
  const r = spawnSync('bash', [join(root, 'hooks/run.sh'), 'pre-tool-use'], {
    input: JSON.stringify({ tool_input: { command: 'git push origin main' } }), encoding: 'utf8', env: { ...process.env, BTB_NODE: join(fake, 'node') },
  });
  assert.equal(r.status, 0);
  assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'ask');
});

// ---- M2 (re-graded): forced discards ask too

test('M2: forced checkout, switch and worktree removal ask', async () => {
  for (const line of ['git checkout -f main', 'git switch -f main', 'git switch --discard-changes main', 'git worktree remove --force ../wt', 'git worktree remove -f ../wt'])
    assert.equal(await decision(line), 'ask', line);
  assert.equal(await decision('git worktree remove ../wt'), 'allow');
});
