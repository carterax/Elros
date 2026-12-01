// Real facts about a folder, from git and gh. Each fact is fetched once per probe.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readDrizzleConfigs } from './drizzle.mjs';
import { readStage } from './stage.mjs';
import { expandPath } from './shell.mjs';

/** @typedef {ReturnType<typeof makeProbe>} Probe */

const env = { ...process.env, PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH ?? ''}`, GIT_TERMINAL_PROMPT: '0' };
const run = (cwd, cmd, args) =>
  new Promise((ok, fail) =>
    execFile(cmd, args, { cwd, env, timeout: 15000, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8' }, (err, stdout, stderr) =>
      err ? fail(Object.assign(err, { message: (stderr || err.message).trim() })) : ok(stdout)));
const succeeds = (p) => p.then(() => true, () => false);

const FAILED = new Set(['FAILURE', 'ERROR', 'CANCELLED', 'TIMED_OUT', 'ACTION_REQUIRED', 'STARTUP_FAILURE']);
/** @param {{status?: string, conclusion?: string, state?: string}[]} list */
export function rollup(list) {
  if (!list?.length) return 'none';
  if (list.some((c) => FAILED.has(c.conclusion) || FAILED.has(c.state))) return 'fail';
  if (list.some((c) => (c.status && c.status !== 'COMPLETED') || c.state === 'PENDING' || c.state === 'EXPECTED')) return 'pending';
  return 'pass';
}

// "+line" content per file from a unified diff
function addedByFile(diff) {
  const out = {};
  let file = null;
  for (const line of diff.split('\n')) {
    const m = /^\+\+\+ b\/(.+)$/.exec(line);
    if (m) { file = m[1]; out[file] ??= ''; continue; }
    if (file && line.startsWith('+') && !line.startsWith('+++')) out[file] += line.slice(1) + '\n';
  }
  return out;
}

export function makeProbe(cwd) {
  const cache = new Map();
  const once = (key, fn) => () => {
    if (!cache.has(key)) cache.set(key, fn());
    return cache.get(key);
  };
  const git = (...a) => run(cwd, 'git', a);

  // Throws when the folder is missing or not a git repo, so no rule ever reads "no repo" as "nothing to protect".
  const repo = once('repo', () => git('rev-parse', '--git-dir'));
  const branch = once('branch', async () => {
    await repo();
    return git('symbolic-ref', '--quiet', '--short', 'HEAD').then((s) => s.trim(), () => null);
  });
  const commonDir = once('commonDir', async () => resolve(cwd, (await git('rev-parse', '--git-common-dir')).trim()));
  const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
  const p = {
    cwd,
    branch,
    hasCommits: once('hasCommits', async () => {
      await repo();
      return succeeds(git('rev-parse', '--verify', '--quiet', 'HEAD'));
    }),
    // Only "git has no remote called origin" means nothing to protect yet. Anything else throws, so the rule fails closed.
    remoteHasMain: once('remoteHasMain', async () => {
      await repo();
      if (!(await git('remote')).split('\n').includes('origin')) return false;
      return (await git('ls-remote', '--heads', 'origin', 'main', 'master')).trim() !== '';
    }),
    readFile: (path) => readFile(resolve(cwd, expandPath(path)), 'utf8'),
    changedFiles: once('changed', async () => {
      await git('fetch', '--quiet', 'origin', 'main').catch(() => {});
      const out = await git('diff', '--name-status', 'origin/main...HEAD');
      return out.split('\n').filter(Boolean).map((l) => {
        const parts = l.split('\t');
        return { status: parts[0], path: parts.at(-1) };
      });
    }),
    // Everything a commit in this folder could pick up: staged, changed tracked files, and untracked files git doesn't ignore.
    pending: once('pending', async () => {
      await repo();
      const lines = (out) => out.split('\n').filter(Boolean);
      const names = [
        ...lines(await git('diff', '--cached', '--name-only', '--diff-filter=ACMR')),
        ...lines(await git('diff', '--name-only', '--diff-filter=ACMR')),
      ];
      const added = { ...addedByFile(await git('diff', '-U0', '--no-color')), ...addedByFile(await git('diff', '--cached', '-U0', '--no-color')) };
      for (const f of lines(await git('ls-files', '--others', '--exclude-standard'))) {
        names.push(f);
        const text = await readFile(resolve(cwd, f), 'utf8').catch(() => '');
        added[f] = text.length < 1024 * 1024 && !text.includes('\0') ? text : '';
      }
      return [...new Set(names)].map((path) => ({ path, added: added[path] ?? '' }));
    }),
    // What a push of `src` would add to GitHub: everything since it left origin/main, or all of it on a first push.
    pushed: (src) =>
      once(`pushed:${src}`, async () => {
        await repo();
        const from = await git('merge-base', 'origin/main', src).then((s) => s.trim(), () => EMPTY_TREE);
        const names = (await git('diff', '--name-only', '--diff-filter=ACMR', from, src)).split('\n').filter(Boolean);
        const added = addedByFile(await git('diff', '-U0', '--no-color', from, src));
        return names.map((path) => ({ path, added: added[path] ?? '' }));
      })(),
    drizzle: once('drizzle', async () => readDrizzleConfigs((await git('rev-parse', '--show-toplevel')).trim())),
    stage: once('stage', async () => {
      const b = await branch();
      return b ? readStage(await commonDir(), b) : null;
    }),
    stageOf: async (b) => (b ? readStage(await commonDir(), b) : null),
    pr: (ref) =>
      once(`pr:${ref}`, async () => {
        const args = ['pr', 'view', ...(ref ? [ref] : []), '--json', 'state,baseRefName,headRefName,body,statusCheckRollup'];
        const j = JSON.parse(await run(cwd, 'gh', args));
        return { state: j.state, baseRefName: j.baseRefName, headRefName: j.headRefName, body: j.body ?? '', checks: rollup(j.statusCheckRollup) };
      })(),
    withCwd: (dir) => makeProbe(resolve(cwd, expandPath(dir))),
  };
  return p;
}
