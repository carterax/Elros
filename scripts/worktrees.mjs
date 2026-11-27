#!/usr/bin/env node
// Lists this project's extra worktrees with their size and whether their PR merged.
import { listWorktrees } from '../lib/status.mjs';

const list = await listWorktrees(process.cwd());
if (!list.length) console.log('No extra worktrees.');
for (const w of list) console.log(`${w.path} (${w.branch}): ${Math.round(w.kb / 1024)} MB${w.merged ? ', PR merged, safe to remove' : ''}`);
