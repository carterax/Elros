// Real facts about a folder, from git and gh. Each fact is fetched once per probe.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { readDrizzle } from './drizzle.mjs';
import { readStage } from './stage.mjs';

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

  const branch = once('branch', () => git('symbolic-ref', '--quiet', '--short', 'HEAD').then((s) => s.trim(), () => null));
  const p = {
    cwd,
    branch,
    hasCommits: once('hasCommits', () => succeeds(git('rev-parse', '--verify', '--quiet', 'HEAD'))),
    // No origin remote means nothing to protect yet. A network failure throws, so the rule fails closed.
    remoteHasMain: once('remoteHasMain', async () => {
      if (!(await succeeds(git('remote', 'get-url', 'origin')))) return false;
      return (await git('ls-remote', '--heads', 'origin', 'main', 'master')).trim() !== '';
    }),
    readFile: (path) => readFile(resolve(cwd, path), 'utf8'),
    changedFiles: once('changed', async () => {
      await git('fetch', '--quiet', 'origin', 'main').catch(() => {});
      const out = await git('diff', '--name-status', 'origin/main...HEAD');
      return out.split('\n').filter(Boolean).map((l) => {
        const parts = l.split('\t');
        return { status: parts[0], path: parts.at(-1) };
      });
    }),
    staged: (includeTracked) =>
      once(`staged:${includeTracked}`, async () => {
        const names = (await git('diff', '--cached', '--name-only')).split('\n').filter(Boolean);
        const added = addedByFile(await git('diff', '--cached', '-U0', '--no-color'));
        if (includeTracked) {
          names.push(...(await git('diff', '--name-only')).split('\n').filter(Boolean));
          Object.assign(added, addedByFile(await git('diff', '-U0', '--no-color')));
        }
        return [...new Set(names)].map((path) => ({ path, added: added[path] ?? '' }));
      })(),
    drizzle: once('drizzle', async () => readDrizzle((await git('rev-parse', '--show-toplevel')).trim())),
    stage: once('stage', async () => {
      const b = await branch();
      if (!b) return null;
      return readStage(resolve(cwd, (await git('rev-parse', '--git-common-dir')).trim()), b);
    }),
    pr: (ref) =>
      once(`pr:${ref}`, async () => {
        const args = ['pr', 'view', ...(ref ? [ref] : []), '--json', 'state,baseRefName,body,statusCheckRollup'];
        const j = JSON.parse(await run(cwd, 'gh', args));
        return { state: j.state, baseRefName: j.baseRefName, body: j.body ?? '', checks: rollup(j.statusCheckRollup) };
      })(),
    withCwd: (dir) => makeProbe(resolve(cwd, dir)),
  };
  return p;
}
