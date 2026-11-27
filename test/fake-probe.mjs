// Shared fake probe for rule tests. Every fact defaults to the happy path.
export const GOOD_BODY = `## What changed
x
## Preview
![p](https://github.com/me/app/blob/pr-screenshots/feat/x/p.png?raw=true)
## Acceptance criteria
- [x] works
## How to check it
1. open it
## Screenshots
No screens changed.
`;

export function fakeProbe(over = {}, cwd = '.') {
  const p = {
    cwd,
    branch: async () => ('branch' in over ? over.branch : 'feat/x'),
    hasCommits: async () => over.hasCommits ?? true,
    remoteHasMain: async () => over.remoteHasMain ?? true,
    readFile: async (path) => {
      if (over.readFile) return over.readFile(path, cwd);
      return GOOD_BODY;
    },
    changedFiles: async () => over.changedFiles ?? [],
    pending: async () => over.pending ?? [],
    pushed: async (src) => (over.pushed ? over.pushed(src) : []),
    drizzle: async () => over.drizzle ?? null,
    stage: async () => ('stage' in over ? over.stage : 'tested'),
    stageOf: async (b) => (over.stageOf ? over.stageOf(b) : 'stage' in over ? over.stage : 'tested'),
    pr: async (ref) => {
      if (over.prThrows) throw new Error('gh: not logged in');
      return { state: 'OPEN', baseRefName: 'main', headRefName: 'feat/x', body: GOOD_BODY, checks: 'pass', ...over.pr };
    },
    withCwd: (dir) => fakeProbe(over, dir),
  };
  return p;
}

