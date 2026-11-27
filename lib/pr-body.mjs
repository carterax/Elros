// Checks a PR body carries the proof the loop requires. Returns problems in plain words.

const HEADINGS = ['What changed', 'Preview', 'Acceptance criteria', 'How to check it', 'Screenshots'];

function sections(body) {
  const out = {};
  let name = null;
  for (const line of body.split('\n')) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m) { name = m[1]; out[name] = []; continue; }
    if (name) out[name].push(line);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.join('\n').trim()]));
}

/** @param {string} body @returns {string[]} */
export function checkPrBody(body) {
  const s = sections(body ?? '');
  const problems = HEADINGS.filter((h) => !(h in s)).map((h) => `the "## ${h}" section`);

  if ('Preview' in s && !/!\[/.test(s.Preview) && !/^No preview: \S/m.test(s.Preview))
    problems.push('a preview image (or a "No preview: <reason>" line for a bug fix) under "## Preview"');
  if ('Acceptance criteria' in s) {
    if (!/^\s*- \[x\]/im.test(s['Acceptance criteria'])) problems.push('at least one ticked "- [x]" line under "## Acceptance criteria"');
    if (/^\s*- \[ \]/m.test(s['Acceptance criteria'])) problems.push('every acceptance criterion passing (one is not ticked)');
  }
  if ('How to check it' in s && !/^1\. /m.test(s['How to check it']))
    problems.push('numbered steps ("1. ...") under "## How to check it"');
  if ('Screenshots' in s && !s.Screenshots.includes('/blob/pr-screenshots/') && !/^No screens changed\.$/m.test(s.Screenshots))
    problems.push('pr-screenshots links (or the line "No screens changed.") under "## Screenshots"');
  return problems;
}
