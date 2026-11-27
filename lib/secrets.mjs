// Finds secrets about to be committed. Reports the file and the kind, never the value.

const NAME_RULES = [
  [/^\.env(\..+)?$/, 'an env file', (b) => !/^\.env\.(example|sample|template)$/.test(b)],
  [/\.(pem|key|p12|pfx)$/, 'a key or certificate file'],
  [/^id_(rsa|ed25519)$/, 'an SSH private key'],
];

const CONTENT_RULES = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'a private key'],
  [/AKIA[0-9A-Z]{16}/, 'an AWS access key'],
  [/(?<![A-Za-z0-9])sk-(?:ant-|proj-)?(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{20,}/, 'an OpenAI or Anthropic API key'],
  [/gh[pousr]_[A-Za-z0-9]{36}/, 'a GitHub token'],
  [/github_pat_[A-Za-z0-9_]{22,}/, 'a GitHub token'],
  [/xox[baprs]-[A-Za-z0-9-]{10,}/, 'a Slack token'],
  [/(sk|rk)_live_[A-Za-z0-9]{20,}/, 'a live Stripe key'],
  [/AIza[0-9A-Za-z_-]{35}/, 'a Google API key'],
];

/** @param {{path: string, added: string}[]} files @returns {{path: string, why: string}[]} */
export function findSecrets(files) {
  const hits = [];
  for (const { path, added } of files) {
    const base = path.split('/').pop();
    const byName = NAME_RULES.find(([re, , ok]) => re.test(base) && (!ok || ok(base)));
    if (byName) { hits.push({ path, why: `it is ${byName[1]}` }); continue; }
    const byContent = CONTENT_RULES.find(([re]) => re.test(added ?? ''));
    if (byContent) hits.push({ path, why: `it contains ${byContent[1]}` });
  }
  return hits;
}
