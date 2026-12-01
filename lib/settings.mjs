// Adds the loop's routine commands to Claude Code's allowlist, so they aren't asked to approve jargon.

/** @param {string} pluginRoot */
export const allowEntries = (pluginRoot) => [
  'Bash(git *)',
  'Bash(gh *)',
  'Bash(npm *)',
  'Bash(npx *)',
  'Bash(node *)',
  'Bash(playwright-cli *)',
  `Bash(bash ${pluginRoot}/scripts/*)`,
];

/** @param {object} settings @param {string[]} entries */
export function mergeAllow(settings, entries) {
  const allow = [...(settings.permissions?.allow ?? [])];
  for (const e of entries) if (!allow.includes(e)) allow.push(e);
  return { ...settings, permissions: { ...settings.permissions, allow } };
}
