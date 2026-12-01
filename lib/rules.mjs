// The guard's rule table. Pure: every fact about the folder comes from the injected probe.
import { splitCommands, expandPath } from './shell.mjs';
import { checkPrBody } from './pr-body.mjs';
import { findSecrets } from './secrets.mjs';
import { needsMigration } from './drizzle.mjs';

const ALLOW = { decision: 'allow' };
const deny = (why, next) => ({
  decision: 'deny',
  reason: `i would never do such a thing. ${why} Say that first line to them in those words, then the right step: ${next} Offer to do it now.`,
});
const ask = (text) => ({ decision: 'ask', reason: text });
const ghFailed = (err) =>
  deny(`I couldn't check this safely (${String(err?.message ?? err).split('\n')[0]}).`, 'make sure gh is logged in (gh auth status) and online, then try again.');
const gitFailed = (err) =>
  ask(`Claude couldn't check this command safely (${String(err?.message ?? err).split('\n')[0]}). Say no unless you know why it's needed.`);

const MAIN = new Set(['main', 'master']);
const isFlag = (a) => a.startsWith('-') && a !== '-';
const hasLong = (args, ...names) => args.some((a) => names.some((n) => a === n || a.startsWith(`${n}=`)));
const hasShort = (args, ch) => args.some((a) => /^-[A-Za-z]+$/.test(a) && a.includes(ch));
const positional = (args) => args.filter((a) => !isFlag(a));
function flagValue(args, long, short) {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === long || args[i] === short) return args[i + 1] ?? '';
    if (args[i].startsWith(`${long}=`)) return args[i].slice(long.length + 1);
  }
  return null;
}
const base = (s) => s.split('/').pop();
const shortRef = (r) => r.replace(/^refs\/heads\//, '');

// git [-C dir] [-c k=v] [--no-pager] <sub> <args>
function parseGit(argv) {
  let i = 1;
  const dirs = [];
  while (i < argv.length && isFlag(argv[i])) {
    if (argv[i] === '-C') { dirs.push(argv[i + 1]); i += 2; continue; }
    if (argv[i] === '-c') { i += 2; continue; }
    i++;
  }
  return { sub: argv[i], args: argv.slice(i + 1), dirs };
}

async function gitRule(sub, args, probe) {
  if (args.includes('--no-verify') || (sub === 'commit' && hasShort(args, 'n')))
    return deny('Skipping the checks hides problems.', 'run it without skipping the checks.');

  const makesCommit = ['commit', 'revert', 'cherry-pick', 'am'].includes(sub) || (sub === 'merge' && !args.includes('--ff-only'));
  if (makesCommit && !args.some((a) => ['--abort', '--quit', '--skip'].includes(a))) {
    const branch = await probe.branch();
    if (MAIN.has(branch) && (await probe.hasCommits()))
      return deny('Changes never go straight onto main.', 'make a branch for this task and commit there.');
  }

  if (sub === 'commit') {
    const branch = await probe.branch();
    const hits = findSecrets(await probe.pending());
    if (hits.length) {
      const list = hits.map((h) => `${h.path}: ${h.why}`).join('; ');
      return deny(`That would put a secret on GitHub (${list}).`, 'unstage it, move the value into .env and check .gitignore covers .env.');
    }
    if (branch === null)
      return ask("Claude wants to save work while not on any task's branch. Say no unless you know why.");
    return ALLOW;
  }

  if (sub === 'push') {
    if (hasLong(args, '--force', '--force-with-lease', '--force-if-includes') || hasShort(args, 'f'))
      return deny('Force pushing can wipe out work.', "push normally. If it's rejected, bring the branch up to date with main first.");
    const refs = positional(args).slice(1);
    if (refs.some((r) => r.startsWith('+')))
      return deny('Force pushing can wipe out work.', "push normally. If it's rejected, bring the branch up to date with main first.");
    if (hasLong(args, '--delete') || hasShort(args, 'd') || refs.some((r) => r.startsWith(':')))
      return deny('That deletes a branch on GitHub.', 'leave it. Merged branches are deleted by the merge.');
    if (hasLong(args, '--all', '--mirror'))
      return deny('That pushes every branch at once.', "push only this task's branch.");
    // HEAD, @ and anything the shell would expand ($(...), `...`, $VAR) mean the current branch
    const current = (r) => r === 'HEAD' || r === '@' || /[$`]/.test(r);
    const branch = refs.length && !refs.some(current) ? null : await probe.branch();
    const specs = (refs.length ? refs : ['HEAD']).map((r) => {
      const [src, dst = src] = r.split(':');
      return { src: current(src) ? 'HEAD' : src, dst: current(dst) ? branch : shortRef(dst) };
    });
    if (specs.some((x) => MAIN.has(x.dst)) && (await probe.remoteHasMain()))
      return deny('Changes reach main only through a PR.', "push this task's branch and open a PR.");
    for (const { src, dst } of specs) {
      if (dst === 'pr-screenshots') continue;
      const hits = findSecrets(await probe.pushed(src));
      if (hits.length)
        return deny(`That push would put a secret on GitHub (${hits.map((h) => `${h.path}: ${h.why}`).join('; ')}).`, 'take it out of the commits on this branch, move the value into .env, and check .gitignore covers .env.');
    }
    return ALLOW;
  }

  if (sub === 'branch' && (hasLong(args, '--delete') || hasShort(args, 'd') || hasShort(args, 'D'))) {
    const names = positional(args);
    if (names.some((n) => MAIN.has(n))) return deny('Main is never deleted.', 'nothing to do here.');
    return ask(`This deletes the branch ${names.join(', ')} on this computer. Say yes only if its PR is merged or you asked to drop it.`);
  }

  const DISCARD = 'This throws away unsaved changes. Say yes only if you asked Claude to drop that work.';
  if (sub === 'reset' && args.includes('--hard')) return ask(DISCARD);
  if (sub === 'clean' && (hasShort(args, 'f') || hasLong(args, '--force'))) return ask(DISCARD);
  if (sub === 'checkout' && (args.includes('--') || positional(args).includes('.') || hasShort(args, 'f') || hasLong(args, '--force'))) return ask(DISCARD);
  if (sub === 'switch' && (hasShort(args, 'f') || hasLong(args, '--force', '--discard-changes'))) return ask(DISCARD);
  if (sub === 'worktree' && args[0] === 'remove' && (hasShort(args, 'f') || hasLong(args, '--force'))) return ask(DISCARD);
  if (sub === 'restore' && (!(args.includes('--staged') || hasShort(args, 'S')) || args.includes('--worktree') || hasShort(args, 'W')))
    return ask(DISCARD);
  if (sub === 'stash' && ['drop', 'clear'].includes(args[0])) return ask(DISCARD);
  return ALLOW;
}

async function prCreate(args, probe) {
  if (flagValue(args, '--base', '-B') !== 'main')
    return deny("Every PR must target main so changes don't land somewhere else.", 'open it again with --base main.');
  const file = flagValue(args, '--body-file', '-F');
  if (!file || file === '-') return deny('The PR body has to be checked.', 'write the body to a file and pass --body-file.');
  let body;
  try { body = await probe.readFile(expandPath(file)); } catch {
    return deny(`I couldn't read the body file ${file}.`, 'write the body to a file with a full path, like /tmp/pr-body.md, and pass that to --body-file.');
  }
  const problems = checkPrBody(body);
  if (problems.length) return deny(`The PR is missing ${problems.join(', ')}.`, 'add them, then open it.');
  if ((await probe.stage()) !== 'tested')
    return deny('Every acceptance criterion has to pass before a PR opens.', 'finish testing, then set the stage to tested.');
  const changed = await probe.changedFiles();
  if ([].concat((await probe.drizzle()) ?? []).some((cfg) => needsMigration(changed, cfg)))
    return deny('The schema changed but no generated migration came with it.', 'run drizzle-kit generate, commit the migration, then open the PR.');
  return ALLOW;
}

async function prMerge(args, probe) {
  if (!(hasLong(args, '--squash') || hasShort(args, 's')) || args.includes('--admin'))
    return deny('Merges are squash merges and never bypass the checks.', 'merge with --squash.');
  const pr = await probe.pr(positional(args)[0] ?? null);
  if (pr.state !== 'OPEN') return deny(`That PR isn't open (it's ${pr.state}).`, 'start a new branch off main for this change.');
  if (pr.baseRefName !== 'main') return deny(`That PR targets ${pr.baseRefName}, not main.`, 'retarget it with gh pr edit --base main.');
  if (pr.checks === 'fail' || pr.checks === 'pending')
    return deny(`GitHub's checks are ${pr.checks === 'fail' ? 'failing' : 'pending'}.`, 'wait for them, or fix what failed and retest.');
  const problems = checkPrBody(pr.body);
  if (problems.length) return deny(`The PR is missing ${problems.join(', ')}.`, 'add them to the PR first.');
  const stage = pr.headRefName ? await probe.stageOf(pr.headRefName) : await probe.stage();
  if (stage !== 'review-done' && stage !== 'review-skipped')
    return deny("The review loop hasn't been offered yet.", 'offer it, with its cost and what it catches.');
  return ALLOW;
}

const SQL_CLIENTS = new Set(['psql', 'mysql', 'mariadb', 'sqlite3', 'pgcli']);
const SQL_WRITE = /\b(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|TRUNCATE|GRANT)\b|\bREPLACE\s+INTO\b/i;
const SQL_DENY = () => deny('Nobody hand-runs SQL against a database.', 'make the change in the schema and generate a migration. A data change uses drizzle-kit generate --custom.');

function sqlRule(name, args) {
  if (args.some((a) => ['-l', '--list', '-V', '--version', '--help'].includes(a))) return ALLOW;
  if (args.some((a) => SQL_WRITE.test(a)) || args.includes('-f') || hasLong(args, '--file')) return SQL_DENY();
  if (args.some((a) => ['-c', '--command', '-e', '--execute'].includes(a) || a.startsWith('--command=') || a.startsWith('--execute='))) return ALLOW;
  if (name === 'sqlite3' && positional(args).length >= 2) return ALLOW;
  return SQL_DENY(); // SQL from stdin or an interactive session can't be checked
}

// gh api: writes that merge, move branches or drop protection. Setup's PUT on protection is the one write allowed.
const API_VALUE_FLAGS = new Set(['-X', '--method', '-f', '-F', '--field', '--raw-field', '-H', '--header', '--input', '-q', '--jq', '-t', '--template', '-p', '--preview', '--hostname', '--cache']);
function apiRule(args) {
  let method = null;
  let endpoint = null;
  let writes = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-X' || a === '--method') method = (args[i + 1] ?? '').toUpperCase();
    else if (a.startsWith('--method=')) method = a.slice(9).toUpperCase();
    if (['-f', '-F', '--field', '--raw-field', '--input'].includes(a)) writes = true;
    if (API_VALUE_FLAGS.has(a)) { i++; continue; }
    if (!isFlag(a) && endpoint === null) endpoint = a;
  }
  method ??= writes ? 'POST' : 'GET';
  if (method === 'GET' || !endpoint) return ALLOW;
  if (/\/branches\/[^/]+\/protection/.test(endpoint))
    return method === 'PUT' ? ALLOW : deny('That removes the protection on main.', 'leave it on.');
  if (/\/pulls\/\d+\/merge\b/.test(endpoint)) return deny('Merges only go through the loop.', 'merge with gh pr merge --squash after the checks.');
  if (/\/git\/refs/.test(endpoint)) return deny('That moves or deletes a branch on GitHub directly.', 'use normal pushes and PRs.');
  return ALLOW;
}

/** @param {string[]} argv @param {import('./probe.mjs').Probe} probe */
export async function decide(argv, probe) {
  const name = base(argv[0]);

  if (name === 'git') {
    const { sub, args, dirs } = parseGit(argv);
    const p = dirs.reduce((acc, d) => acc.withCwd(d), probe);
    try { return await gitRule(sub, args, p); } catch (err) { return gitFailed(err); }
  }

  if (name === 'gh') {
    const rest = [];
    for (let i = 1; i < argv.length; i++) {
      if (argv[i] === '-R' || argv[i] === '--repo') { i++; continue; }
      if (argv[i].startsWith('--repo=')) continue;
      rest.push(argv[i]);
    }
    const [group, rawVerb, ...args] = rest;
    if (group === 'repo' && rawVerb === 'delete') return deny('That deletes the whole project on GitHub.', 'nothing to do here.');
    if (group === 'api') return apiRule([rawVerb, ...args].filter((a) => a !== undefined));
    const verb = rawVerb === 'new' ? 'create' : rawVerb;
    if (group !== 'pr' || !['create', 'merge'].includes(verb)) return ALLOW;
    try { return await (verb === 'create' ? prCreate(args, probe) : prMerge(args, probe)); } catch (err) { return ghFailed(err); }
  }

  const dk = argv.findIndex((a) => base(a) === 'drizzle-kit');
  if ((dk !== -1 && argv.slice(dk + 1).includes('push')) || argv.some((a) => a === 'db:push'))
    return deny('Schema changes only go through generated migrations.', 'run drizzle-kit generate, then drizzle-kit migrate.');

  const wr = argv.findIndex((a) => /^wrangler(@.+|\.js)?$/.test(base(a)));
  if (wr !== -1) return wranglerRule(argv.slice(wr + 1));

  if (SQL_CLIENTS.has(name)) return sqlRule(name, argv.slice(1));

  return ALLOW;
}

// wrangler: the live D1 database and Pages deploys change only through the deploy workflow on merge.
const LIVE_DENY = () => deny('Live database changes and deploys only happen through the deploy on merge.',
  'apply it locally with --local, commit the generated migration, and merge the PR. The deploy applies it to the live database.');
// flags that take a value, wherever they sit, so the value isn't read as a subcommand
const WRANGLER_VALUE_FLAGS = new Set(['-c', '--config', '-e', '--env', '--cwd', '--env-file', '--profile']);
function wranglerRule(args) {
  const words = [];
  const sqls = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--command') { sqls.push(args[++i] ?? ''); continue; }
    if (a.startsWith('--command=')) { sqls.push(a.slice(10)); continue; }
    if (WRANGLER_VALUE_FLAGS.has(a)) { i++; continue; }
    if (!isFlag(a)) words.push(a);
  }
  const [a, b, c] = words.slice(Math.max(0, words.findIndex((w) => w === 'pages' || w === 'd1')));
  if (a === 'pages' && (b === 'deploy' || b === 'publish' || (b === 'deployment' && c === 'create'))) return LIVE_DENY();
  if (a !== 'd1') return ALLOW;
  if (b === 'delete' || (b === 'time-travel' && c === 'restore')) return LIVE_DENY();
  if (b === 'migrations' && c === 'create')
    return deny('Migrations are generated by drizzle-kit, never written by hand.', 'change the schema and run drizzle-kit generate.');
  if (b === 'migrations' && c === 'apply' && hasLong(args, '--remote')) return LIVE_DENY();
  if (b === 'execute' && (hasLong(args, '--file') || !sqls.length || sqls.some((q) => SQL_WRITE.test(q))))
    return deny('Nobody hand-runs SQL that changes a database.', 'make the change in the schema and generate a migration. A data change uses drizzle-kit generate --custom.');
  return ALLOW;
}

const RANK = { deny: 2, ask: 1, allow: 0 };

/** @param {string} line @param {import('./probe.mjs').Probe} probe */
export async function decideLine(line, probe) {
  let worst = ALLOW;
  for (const { argv, cwd } of splitCommands(line)) {
    const d = await decide(argv, cwd ? probe.withCwd(cwd) : probe);
    if (RANK[d.decision] > RANK[worst.decision]) worst = d;
    if (worst.decision === 'deny') break;
  }
  return worst;
}
