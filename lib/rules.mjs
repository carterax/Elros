// The guard's rule table. Pure: every fact about the folder comes from the injected probe.
import { splitCommands } from './shell.mjs';
import { checkPrBody } from './pr-body.mjs';
import { findSecrets } from './secrets.mjs';
import { needsMigration } from './drizzle.mjs';

const ALLOW = { decision: 'allow' };
const deny = (why, next) => ({
  decision: 'deny',
  reason: `i would never do such a thing. ${why} Say that first line to him in those words, then the right step: ${next} Offer to do it now.`,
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

  if (sub === 'commit') {
    const branch = await probe.branch();
    if (MAIN.has(branch) && (await probe.hasCommits()))
      return deny('Changes never go straight onto main.', 'make a branch for this task and commit there.');
    const hits = findSecrets(await probe.staged(hasShort(args, 'a') || hasLong(args, '--all')));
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
    const branch = refs.length && !refs.includes('HEAD') ? null : await probe.branch();
    const dests = refs.length ? refs.map((r) => (r === 'HEAD' ? branch : shortRef(r.includes(':') ? r.split(':')[1] : r))) : [branch];
    if (dests.some((d) => MAIN.has(d)) && (await probe.remoteHasMain()))
      return deny('Changes reach main only through a PR.', "push this task's branch and open a PR.");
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
  if (sub === 'checkout' && (args.includes('--') || positional(args).includes('.'))) return ask(DISCARD);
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
  const problems = checkPrBody(await probe.readFile(file));
  if (problems.length) return deny(`The PR is missing ${problems.join(', ')}.`, 'add them, then open it.');
  if ((await probe.stage()) !== 'tested')
    return deny('Every acceptance criterion has to pass before a PR opens.', 'finish testing, then set the stage to tested.');
  if (needsMigration(await probe.changedFiles(), await probe.drizzle()))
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
  const stage = await probe.stage();
  if (stage !== 'review-done' && stage !== 'review-skipped')
    return deny("The review loop hasn't been offered yet.", 'offer it, with its cost and what it catches.');
  return ALLOW;
}

const SQL_CLIENTS = new Set(['psql', 'mysql', 'mariadb', 'sqlite3', 'pgcli']);
const SQL_WRITE = /\b(CREATE|ALTER|DROP|INSERT|UPDATE|DELETE|TRUNCATE|GRANT)\b/i;

/** @param {string[]} argv @param {import('./probe.mjs').Probe} probe */
export async function decide(argv, probe) {
  const [name] = argv;

  if (name === 'git') {
    const { sub, args, dirs } = parseGit(argv);
    const p = dirs.reduce((acc, d) => acc.withCwd(d), probe);
    try { return await gitRule(sub, args, p); } catch (err) { return gitFailed(err); }
  }

  if (name === 'gh') {
    const [, group, verb, ...args] = argv;
    if (group === 'repo' && verb === 'delete') return deny('That deletes the whole project on GitHub.', 'nothing to do here.');
    if (group !== 'pr' || !['create', 'merge'].includes(verb)) return ALLOW;
    try { return await (verb === 'create' ? prCreate(args, probe) : prMerge(args, probe)); } catch (err) { return ghFailed(err); }
  }

  const dk = argv.findIndex((a) => base(a) === 'drizzle-kit');
  if ((dk !== -1 && argv.slice(dk + 1).includes('push')) || argv.some((a) => a === 'db:push'))
    return deny('Schema changes only go through generated migrations.', 'run drizzle-kit generate, then drizzle-kit migrate.');

  if (SQL_CLIENTS.has(base(name)) && (argv.includes('-f') || hasLong(argv, '--file') || argv.slice(1).some((a) => SQL_WRITE.test(a))))
    return deny('Nobody hand-runs SQL against a database.', 'make the change in the schema and generate a migration. A data change uses drizzle-kit generate --custom.');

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
