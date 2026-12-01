// The few lines Claude reads at session start: what's open, where each task is, the one next step.
import { execFile } from 'node:child_process';

const RANK = { 'acs-agreed': 1, 'preview-approved': 2, tested: 3, 'pr-open': 4, 'review-done': 5, 'review-skipped': 5 };
const NEXT = {
  none: 'agree the acceptance criteria',
  'acs-agreed': 'show the preview',
  'preview-approved': 'build it, then test every acceptance criterion',
  tested: 'open the PR',
};
const PLUGINS = ['superpowers', 'ponytail', 'impeccable'];

/** @param {{plugins?: Record<string, unknown>}|null} installed */
export function missingPlugins(installed) {
  const keys = Object.keys(installed?.plugins ?? {});
  return PLUGINS.filter((p) => !keys.some((k) => k.startsWith(`${p}@`)));
}

const mb = (kb) => `${Math.round(kb / 1024)} MB`;

function nextStep({ prs, stages, dirty, branch, worktrees, missing, kickoff }) {
  if (missing.length) return 'run /elros:setup';
  const offMain = prs.find((p) => p.baseRefName !== 'main');
  if (offMain) return `retarget PR #${offMain.number} to main`;
  if (dirty.length) return `save or finish the work on ${branch ?? 'this folder'}`;
  if (prs.length) {
    const top = [...prs].sort((a, b) => (RANK[stages[b.headRefName]] ?? 4) - (RANK[stages[a.headRefName]] ?? 4))[0];
    const st = stages[top.headRefName] ?? 'pr-open';
    return RANK[st] >= 5 ? `merge PR #${top.number} when they say yes` : `offer the review loop on PR #${top.number}`;
  }
  if (branch && stages[branch] && NEXT[stages[branch]]) return `${NEXT[stages[branch]]} for ${branch}`;
  if (kickoff) return `kickoff step ${kickoff.n}: ${kickoff.label}`;
  if (worktrees.some((w) => w.merged)) return 'remove merged worktrees';
  return 'tell me what you want to build';
}

/** @param {{prs: {number: number, title: string, headRefName: string, baseRefName: string}[], stages: Record<string,string>, dirty: string[], branch: string|null, worktrees: {path: string, branch: string, kb: number, merged: boolean}[], missing: string[], kickoff?: {n: number, label: string}|null}} f */
export function buildStatus(f) {
  const lines = ['## Status right now'];
  if (f.prs.length) {
    lines.push('Open PRs:');
    for (const p of f.prs) lines.push(`- #${p.number} ${p.title} (${p.headRefName}): ${f.stages[p.headRefName] ?? 'pr-open'}${p.baseRefName !== 'main' ? `, targets ${p.baseRefName}, not main` : ''}`);
  } else lines.push('No open PRs.');
  if (f.branch && f.stages[f.branch] && !f.prs.some((p) => p.headRefName === f.branch)) lines.push(`Task on ${f.branch}: ${f.stages[f.branch]}`);
  if (f.dirty.length) lines.push(`Unsaved changes on ${f.branch ?? 'this folder'}: ${f.dirty.length} file${f.dirty.length === 1 ? '' : 's'}`);
  if (f.worktrees.length) {
    lines.push('Worktrees:');
    for (const w of f.worktrees) lines.push(`- ${w.path} (${w.branch}): ${mb(w.kb)}${w.merged ? ', PR merged, safe to remove' : ''}`);
  }
  if (f.kickoff) lines.push(`Kickoff: step ${f.kickoff.n} of 7, ${f.kickoff.label}`);
  if (f.missing.length) lines.push(`Setup not finished: ${f.missing.join(', ')}`);
  lines.push(`Next step: ${nextStep(f)}`);
  return lines.join('\n');
}

const run = (cwd, cmd, args) =>
  new Promise((ok, fail) => execFile(cmd, args, { cwd, timeout: 5000, encoding: 'utf8' }, (e, out) => (e ? fail(e) : ok(out))));

/** Extra worktrees (not the main folder), with size and whether their PR merged. */
export async function listWorktrees(cwd) {
  const out = await run(cwd, 'git', ['worktree', 'list', '--porcelain']);
  const all = out.split('\n\n').filter(Boolean).map((block) => ({
    path: /^worktree (.+)$/m.exec(block)?.[1],
    branch: /^branch refs\/heads\/(.+)$/m.exec(block)?.[1] ?? '(detached)',
  }));
  return Promise.all(all.slice(1).map(async (w) => {
    const kb = Number((await run(cwd, 'du', ['-sk', w.path]).catch(() => '0')).split('\t')[0]) || 0;
    const merged = await run(cwd, 'gh', ['pr', 'list', '--state', 'merged', '--head', w.branch, '--json', 'number'])
      .then((s) => JSON.parse(s).length > 0, () => false);
    return { ...w, kb, merged };
  }));
}
