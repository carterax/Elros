// One small JSON file per branch, inside .git so it is never committed, recording where the task is in the loop.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const STAGES = ['acs-agreed', 'preview-approved', 'tested', 'pr-open', 'review-done', 'review-skipped'];

const NEXT = {
  none: ['acs-agreed'],
  'acs-agreed': ['preview-approved'],
  'preview-approved': ['tested'],
  tested: ['pr-open'],
  'pr-open': ['review-done', 'review-skipped'],
  'review-done': ['review-done'],
  'review-skipped': [],
};

export const stagePath = (commonDir, branch) => join(commonDir, 'by-the-book', `${encodeURIComponent(branch)}.json`);

const read = (file) => {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; }
};

/** @returns {string|null} */
export const readStage = (commonDir, branch) => read(stagePath(commonDir, branch))?.stage ?? null;

/** @returns {Record<string, string>} */
export function readAllStages(commonDir) {
  let files = [];
  try { files = readdirSync(join(commonDir, 'by-the-book')); } catch { return {}; }
  const out = {};
  for (const f of files.filter((f) => f.endsWith('.json'))) {
    const s = read(join(commonDir, 'by-the-book', f))?.stage;
    if (s) out[decodeURIComponent(f.slice(0, -5))] = s;
  }
  return out;
}

const refuse = (why, next) => ({
  ok: false,
  reason: `i would never do such a thing. ${why} The next step is ${next.join(' or ')}.`,
});

/** @returns {{ok: true}|{ok: false, reason: string}} */
export function setStage(commonDir, branch, next, opts = {}) {
  if (!STAGES.includes(next)) return { ok: false, reason: `"${next}" is not a stage. Stages: ${STAGES.join(', ')}.` };
  const prev = readStage(commonDir, branch) ?? 'none';
  const allowed = [...NEXT[prev], 'acs-agreed']; // a task can always start over
  if (prev === 'acs-agreed' && next === 'tested' && opts.noPreview) allowed.push('tested');
  if (!allowed.includes(next)) {
    const why = prev === 'acs-agreed' && next === 'tested'
      ? 'Every feature gets a preview he approves before it is built. Only a bug fix that restores what was agreed can skip it, with --no-preview "<reason>".'
      : `This task is at ${prev}, so it cannot jump to ${next}.`;
    return refuse(why, NEXT[prev].length ? NEXT[prev] : ['a new task']);
  }
  mkdirSync(join(commonDir, 'by-the-book'), { recursive: true });
  const record = { stage: next, updatedAt: new Date().toISOString(), ...(opts.noPreview ? { noPreview: opts.noPreview } : {}) };
  writeFileSync(stagePath(commonDir, branch), JSON.stringify(record, null, 2) + '\n');
  return { ok: true };
}
