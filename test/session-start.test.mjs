import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('../hooks/session-start.mjs', import.meta.url));

function run(withAdhd, part = 'core') {
  const home = mkdtempSync(join(tmpdir(), 'btb-home-'));
  if (withAdhd) {
    mkdirSync(join(home, '.claude/skills/i-have-adhd'), { recursive: true });
    writeFileSync(join(home, '.claude/skills/i-have-adhd/SKILL.md'), '---\nname: i-have-adhd\n---\n\n# i-have-adhd\nLead with the next action.\n');
  }
  const repo = mkdtempSync(join(tmpdir(), 'btb-ss-'));
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: repo });
  // node only on PATH, so gh and friends are missing
  const r = spawnSync(process.execPath, [hook, part], {
    input: JSON.stringify({ cwd: repo }),
    encoding: 'utf8',
    env: { HOME: home, PATH: `${dirname(process.execPath)}:/usr/bin:/bin` },
  });
  return r;
}

test('session start loads the rules and says setup is missing', () => {
  const r = run(true);
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.hookEventName, 'SessionStart');
  assert.match(out.additionalContext, /i would never do such a thing/);
  assert.match(out.additionalContext, /Plugin folder: \//);
  assert.match(out.additionalContext, /by-the-book:setup/);
});

test('ADHD mode is loaded from the installed skill, without frontmatter', () => {
  const ctx = JSON.parse(run(true, 'adhd').stdout).hookSpecificOutput.additionalContext;
  assert.match(ctx, /ADHD MODE ACTIVE/);
  assert.match(ctx, /Lead with the next action/);
  assert.ok(!ctx.includes('name: i-have-adhd'));
});

test('without the ADHD skill it says so', () => {
  const ctx = JSON.parse(run(false, 'adhd').stdout).hookSpecificOutput.additionalContext;
  assert.match(ctx, /ADHD mode not installed yet/);
});
