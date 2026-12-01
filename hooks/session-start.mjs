// SessionStart: load the rules, ADHD mode and the status of open work. Never fails the session.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, writeSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStatus, listWorktrees, missingPlugins } from '../lib/status.mjs';
import { readAllStages } from '../lib/stage.mjs';
import { readKickoff } from '../lib/kickoff.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const PATH = `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH ?? ''}`;
const run = (cwd, cmd, args) =>
  new Promise((ok, fail) => execFile(cmd, args, { cwd, timeout: 5000, encoding: 'utf8', env: { ...process.env, PATH } }, (e, out) => (e ? fail(e) : ok(out))));
const quiet = (p, fallback) => p.catch(() => fallback);
const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };

let input = '';
for await (const chunk of process.stdin) input += chunk;
let cwd = process.cwd();
try { cwd = JSON.parse(input).cwd || cwd; } catch {}

// Claude Code keeps at most 10,000 characters of each hook's context, so the context comes in three parts,
// one hook each: core (folder, status, the loop), more (the other rules), adhd (ADHD mode).
const part = process.argv[2] ?? 'core';
const say = (text) =>
  // written synchronously: an async write to a pipe is cut off at 8,192 bytes by the process.exit that follows
  writeSync(1, JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }) + '\n');
const rules = (name) => { try { return readFileSync(join(root, `rules/${name}.md`), 'utf8'); } catch { return ''; } };
const adhd = join(homedir(), '.claude/skills/i-have-adhd/SKILL.md');

if (part === 'more') { say(rules('more')); process.exit(0); }
if (part === 'adhd') {
  if (existsSync(adhd)) {
    const body = readFileSync(adhd, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
    say(`ADHD MODE ACTIVE (always-on). "stop adhd mode" turns it off for this session.\n\n${body.trim()}`);
  } else say('ADHD mode not installed yet, run /elros:setup');
  process.exit(0);
}

const has = (cmd) => quiet(run(cwd, 'sh', ['-c', `command -v ${cmd}`]).then(() => true), false);
const [git, node, gh, pw] = await Promise.all(['git', 'node', 'gh', 'playwright-cli'].map(has));
const missing = [!git && 'git', !node && 'node', !gh && 'gh', !pw && 'playwright-cli'].filter(Boolean);
if (gh && !(await quiet(run(cwd, 'gh', ['auth', 'status']).then(() => true), false))) missing.push('GitHub login');
missing.push(...missingPlugins(readJson(join(homedir(), '.claude/plugins/installed_plugins.json'))));
if (!existsSync(adhd)) missing.push('ADHD mode');

const inRepo = git && (await quiet(run(cwd, 'git', ['rev-parse', '--git-common-dir']).then((s) => resolve(cwd, s.trim())), null));
let status;
if (inRepo) {
  const [prs, branch, dirty, worktrees, top] = await Promise.all([
    gh ? quiet(run(cwd, 'gh', ['pr', 'list', '--author', '@me', '--state', 'open', '--json', 'number,title,headRefName,baseRefName']).then(JSON.parse), []) : [],
    quiet(run(cwd, 'git', ['symbolic-ref', '--quiet', '--short', 'HEAD']).then((s) => s.trim()), null),
    quiet(run(cwd, 'git', ['status', '--porcelain']).then((s) => s.split('\n').filter(Boolean)), []),
    quiet(listWorktrees(cwd), []),
    quiet(run(cwd, 'git', ['rev-parse', '--show-toplevel']).then((s) => s.trim()), null),
  ]);
  const [site, brandIgnored] = top ? await Promise.all([
    quiet(run(top, 'git', ['ls-files', 'site/public/index.html']).then((s) => s.trim() !== ''), false),
    quiet(run(top, 'git', ['check-ignore', '-q', 'brand/']).then(() => true), false),
  ]) : [false, false];
  const kickoff = top ? readKickoff(top, site, brandIgnored) : null;
  status = buildStatus({ prs, stages: readAllStages(inRepo), dirty, branch, worktrees, missing, kickoff });
} else {
  status = buildStatus({ prs: [], stages: {}, dirty: [], branch: null, worktrees: [], missing });
}

say([`Plugin folder: ${root}`, status, rules('core')].join('\n\n---\n\n'));
