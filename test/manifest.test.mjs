import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const json = (p) => JSON.parse(readFileSync(root + p, 'utf8'));
const runSh = (arg, stdin) =>
  spawnSync('bash', [root + 'hooks/run.sh', arg], {
    input: stdin,
    encoding: 'utf8',
    env: { ...process.env, BTB_NODE: '/nonexistent/node' },
  });

test('plugin.json names the plugin and its hooks', () => {
  const p = json('.claude-plugin/plugin.json');
  assert.equal(p.name, 'by-the-book');
  assert.equal(p.version, '0.1.0');
  assert.equal(p.hooks, './hooks/hooks.json');
});

test('marketplace.json lists the one plugin from ./', () => {
  const m = json('.claude-plugin/marketplace.json');
  assert.equal(m.name, 'by-the-book');
  assert.equal(m.plugins.length, 1);
  assert.equal(m.plugins[0].name, 'by-the-book');
  assert.equal(m.plugins[0].source, './');
});

test('hooks.json wires SessionStart and PreToolUse(Bash) through run.sh', () => {
  const { hooks } = json('hooks/hooks.json');
  assert.equal(hooks.SessionStart[0].matcher, 'startup|resume|clear|compact');
  assert.equal(hooks.PreToolUse[0].matcher, 'Bash');
  for (const h of [hooks.SessionStart[0], hooks.PreToolUse[0]])
    assert.match(h.hooks[0].command, /\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/run\.sh/);
});

test('without node, run.sh denies a guarded git command', () => {
  const r = runSh('pre-tool-use', JSON.stringify({ tool_input: { command: 'git push origin main' } }));
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(out.hookSpecificOutput.permissionDecisionReason, /^i would never do such a thing\./);
});

test('without node, run.sh allows an unguarded command', () => {
  const r = runSh('pre-tool-use', JSON.stringify({ tool_input: { command: 'ls' } }));
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('without node, session-start says to run setup', () => {
  const r = runSh('session-start', '{}');
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.match(out.hookSpecificOutput.additionalContext, /run \/by-the-book:setup/);
});
