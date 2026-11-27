// PreToolUse(Bash): judge the command and answer deny, ask, or nothing (allow).
import { decideLine } from '../lib/rules.mjs';
import { makeProbe } from '../lib/probe.mjs';

const say = (decision, reason) =>
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } }) + '\n');

let input = '';
for await (const chunk of process.stdin) input += chunk;
try {
  const { tool_input: { command = '' } = {}, cwd } = JSON.parse(input);
  // Claude Code gives the hook 30 seconds; answer ask well before that rather than let a slow check through.
  const late = new Promise((ok) => setTimeout(() => ok({ decision: 'ask', reason: 'by-the-book took too long to check this command. Say no unless you know why it is needed.' }), 20000).unref());
  const d = await Promise.race([decideLine(command, makeProbe(cwd || process.cwd())), late]);
  if (d.decision !== 'allow') say(d.decision, d.reason);
} catch (err) {
  say('ask', `by-the-book could not check this command (${String(err?.message ?? err).split('\n')[0]}). Say no unless you know why it's needed.`);
}
