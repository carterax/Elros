// PreToolUse(Bash): judge the command and answer deny, ask, or nothing (allow).
import { decideLine } from '../lib/rules.mjs';
import { makeProbe } from '../lib/probe.mjs';

const say = (decision, reason) =>
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason } }) + '\n');

let input = '';
for await (const chunk of process.stdin) input += chunk;
try {
  const { tool_input: { command = '' } = {}, cwd } = JSON.parse(input);
  const d = await decideLine(command, makeProbe(cwd || process.cwd()));
  if (d.decision !== 'allow') say(d.decision, d.reason);
} catch (err) {
  say('ask', `by-the-book could not check this command (${String(err?.message ?? err).split('\n')[0]}). Say no unless you know why it's needed.`);
}
