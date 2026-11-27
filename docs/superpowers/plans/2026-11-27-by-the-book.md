# by-the-book Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Claude Code plugin that runs one shipping loop (ACs, preview, build, test, PR with proof, optional review, merge) for a first-time builder and refuses everything off that loop with "i would never do such a thing".

**Architecture:** Two hooks do the enforcing. A PreToolUse hook on Bash splits each command into simple commands, runs them through a pure rule table, and asks git or gh only for the facts a rule needs. A SessionStart hook loads the session rules, ADHD mode and a status of open work. Everything else (the loop, house rules, setup) is instructions in Markdown that Claude follows, backed by a small stage file per branch that the hook checks before a PR opens or merges.

**Tech Stack:** Node 20+ ESM (`.mjs`), zero npm dependencies, `node --test`. Bash 3.2 for the wrapper and the screenshot script. Claude Code plugin format (`.claude-plugin/plugin.json`, `marketplace.json`, `hooks/hooks.json`, `skills/`).

**Spec:** `docs/design.md` (read it first; this plan argues from it).

## Global Constraints

- macOS only. Bash scripts must run on macOS's bash 3.2 (no `mapfile`, no associative arrays).
- Node 20 or newer, ESM, no dependencies. Tests run with `npm test` (`node --test`).
- Every refusal Claude passes on to him starts with exactly `i would never do such a thing.`
- Text he sees uses plain words and no em dashes.
- No Claude attribution in any commit or PR (no `Co-Authored-By: Claude`, no "Generated with Claude Code").
- Pinned versions: `skills@1.9.1`, `@playwright/cli@0.1.25`.
- Stage names, exactly: `acs-agreed`, `preview-approved`, `tested`, `pr-open`, `review-done`, `review-skipped`.
- Required PR body headings, exactly: `## What changed`, `## Preview`, `## Acceptance criteria`, `## How to check it`, `## Screenshots`.
- A hook that fails internally never allows a guarded command. pre-tool-use answers `ask` with the error; session-start exits 0 with whatever it could gather.
- Hook commands put `/opt/homebrew/bin:/usr/local/bin` on PATH first (VS Code does not always pass the shell's PATH to hooks).

## Review Focus

1. **Wrapped and chained commands.** `cd app && git push origin main`, `bash -c "git push -f"`, `rtk git push origin main`, `FOO=1 git commit -m x` on main, `git -C ../wt push origin HEAD:main`. Each is judged as if typed bare. Tests in Task 2 and Task 3.
2. **gh unavailable.** Offline, logged out or rate-limited while a merge or PR rule needs gh. The rule must `deny` with "couldn't check, gh needs a login or a connection", never allow. Test in Task 3.
3. **Detached HEAD or no branch.** `git commit` with no current branch gets `ask`, not allow and not a crash. Test in Task 3.
4. **Branch names with slashes** (`feat/sign-up`). Stage files and screenshot folders must work with them. Tests in Task 5 and Task 6.
5. **Paths relative to the command's folder.** `--body-file pr.md` after `cd app &&` or with `git -C` must be read from that folder. Test in Task 3.

---

## File structure

```
by-the-book/
  .claude-plugin/plugin.json        plugin manifest
  .claude-plugin/marketplace.json   one-plugin marketplace, source "./"
  hooks/hooks.json                  SessionStart + PreToolUse(Bash)
  hooks/run.sh                      PATH fix, node check, fail-closed fallback
  hooks/pre-tool-use.mjs            stdin JSON -> decide -> stdout JSON
  hooks/session-start.mjs           rules + ADHD + status -> additionalContext
  lib/shell.mjs                     split a command line into simple commands
  lib/rules.mjs                     the rule table, pure, async probes injected
  lib/probe.mjs                     real git/gh probes for a folder
  lib/pr-body.mjs                   PR body checker
  lib/secrets.mjs                   secret finder
  lib/drizzle.mjs                   drizzle config reader, migration check
  lib/stage.mjs                     per-branch stage files
  lib/status.mjs                    session status text
  lib/settings.mjs                  allowlist merge for ~/.claude/settings.json
  scripts/stage.mjs                 CLI: set a stage
  scripts/worktrees.mjs             CLI: list worktrees, size, merged
  scripts/allowlist.mjs             CLI: write the allowlist
  scripts/upload-screenshots.sh     guarded orphan-branch upload
  rules/session-rules.md            everything Claude follows each session
  skills/setup/SKILL.md             /by-the-book:setup
  skills/mobbin-research/SKILL.md   bundled copy
  skills/mobbin-research/embed.py
  templates/gitignore
  templates/pr-checks.yml
  templates/pr-body.md
  test/*.test.mjs
  package.json                      {"type":"module","scripts":{"test":"node --test"}}
  README.md                         for him, plain words
  docs/design.md                    the spec (exists)
```

## Shared types (used across tasks)

```js
// Decision returned by every rule
/** @typedef {{decision: 'allow'|'deny'|'ask', reason?: string}} Decision */

// Probe: facts about the folder a command runs in. All async. Tests pass fakes.
/** @typedef {{
 *   cwd: string,
 *   branch(): Promise<string|null>,            // null when detached
 *   hasCommits(): Promise<boolean>,
 *   remoteHasMain(): Promise<boolean>,         // origin has refs/heads/main
 *   readFile(path: string): Promise<string>,   // resolved against cwd
 *   changedFiles(): Promise<{path: string, status: string}[]>, // origin/main...HEAD, name-status
 *   staged(includeTracked: boolean): Promise<{path: string, added: string}[]>, // added lines only
 *   drizzle(): Promise<{schema: string[], out: string}|null>,
 *   stage(): Promise<string|null>,             // this branch's stage
 *   pr(ref: string|null): Promise<{state: string, baseRefName: string, body: string, checks: 'pass'|'fail'|'pending'|'none'}>,
 *   withCwd(dir: string): Probe,
 * }} Probe */
```

---

### Task 1: Repo skeleton, manifests, hook wiring

**Files:**
- Create: `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `hooks/hooks.json`, `hooks/run.sh`, `package.json`, `.gitignore`
- Test: `test/manifest.test.mjs`

**Interfaces:**
- Produces: `hooks/run.sh <pre-tool-use|session-start>` runs `node hooks/<name>.mjs` with stdin passed through.

- [ ] **Step 1: `git init -b main` in `~/Desktop/by-the-book`** and add `.gitignore` (`node_modules/`, `.DS_Store`).

- [ ] **Step 2: Write the failing test** `test/manifest.test.mjs`
  - `plugin.json` parses, `name === 'by-the-book'`, `version === '0.1.0'`, `hooks === './hooks/hooks.json'`.
  - `marketplace.json` has `name === 'by-the-book'` and one plugin `{name: 'by-the-book', source: './'}`.
  - `hooks.json` has `SessionStart[0].matcher === 'startup|resume|clear|compact'` and `PreToolUse[0].matcher === 'Bash'`, each command contains `${CLAUDE_PLUGIN_ROOT}/hooks/run.sh`.
  - `run.sh` with node hidden (`PATH=/usr/bin:/bin` and a fake `node`-less dir) and stdin `{"tool_input":{"command":"git push origin main"}}` prints JSON whose `hookSpecificOutput.permissionDecision === 'deny'`. With stdin command `ls` it prints nothing and exits 0. For `session-start` without node it prints `additionalContext` containing `run /by-the-book:setup`.

- [ ] **Step 3: Run it.** `npm test` FAILS (files missing).

- [ ] **Step 4: Write the files.**
  - `hooks.json`: SessionStart command `bash "${CLAUDE_PLUGIN_ROOT}/hooks/run.sh" session-start`, timeout 20. PreToolUse matcher `Bash`, command `bash "${CLAUDE_PLUGIN_ROOT}/hooks/run.sh" pre-tool-use`, timeout 30.
  - `run.sh`: `export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"`, resolve the plugin root from `$0`, `exec node "$ROOT/hooks/$1.mjs"` when node exists. Without node, fail closed: for pre-tool-use, deny when stdin's command matches `git (commit|push|reset|clean|branch|checkout|restore)` or `gh pr`, reason `i would never do such a thing. Setup isn't finished, so I can't check this safely. Run /by-the-book:setup first.`; otherwise exit 0. For session-start, print the SessionStart JSON telling Claude setup is not finished and to offer `/by-the-book:setup`.

- [ ] **Step 5: `npm test` PASSES. `claude plugin validate .` reports no errors.**

- [ ] **Step 6: Commit** `git add -A && git commit -m "Plugin skeleton, manifests and hook wiring"` (also commits `docs/`).

---

### Task 2: Command splitter

**Files:**
- Create: `lib/shell.mjs`
- Test: `test/shell.test.mjs`

**Interfaces:**
- Produces: `splitCommands(line: string): {argv: string[], cwd: string|null}[]`. One entry per simple command. Splits on `&&`, `||`, `;`, `|`, newlines outside quotes. Handles single and double quotes and backslash escapes. Drops leading `VAR=value` words and the wrappers `rtk`, `command`, `env`, `sudo`, `time`, `nohup`. Recurses into the string argument of `bash -c`, `sh -c`, `zsh -c`, `eval`. A preceding `cd <dir>` in the same line sets `cwd` for the commands after it. Heredoc bodies stay attached to their command as a final argv element so SQL text is visible.

- [ ] **Step 1: Failing tests.**
  - `splitCommands('cd app && git push origin main')` → `[{argv:['cd','app'],cwd:null},{argv:['git','push','origin','main'],cwd:'app'}]`.
  - `splitCommands('bash -c "git push -f"')` contains `{argv:['git','push','-f']}`.
  - `splitCommands('rtk git push origin main')[0].argv` → `['git','push','origin','main']`.
  - `splitCommands('FOO=1 git commit -m "a b"')[0].argv` → `['git','commit','-m','a b']`.
  - `splitCommands("echo 'a && b'")` → one command.
  - `splitCommands("psql <<'SQL'\nDROP TABLE x;\nSQL")[0].argv.at(-1)` contains `DROP TABLE x;`.
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Implement `splitCommands`** as a single-pass character scanner (no regex tokenizing).
- [ ] **Step 4: `npm test` PASSES.**
- [ ] **Step 5: Commit** `Command splitter for the guard`.

---

### Task 3: Rule table and the PreToolUse hook

**Files:**
- Create: `lib/rules.mjs`, `lib/probe.mjs`, `hooks/pre-tool-use.mjs`
- Test: `test/rules.test.mjs`, `test/pre-tool-use.test.mjs`

**Interfaces:**
- Consumes: `splitCommands` (Task 2), `checkPrBody` (Task 4), `findSecrets` (Task 4), `needsMigration` (Task 4), stage names (Global Constraints).
- Produces: `decide(argv: string[], probe: Probe): Promise<Decision>`; `decideLine(line: string, probe: Probe): Promise<Decision>` (deny beats ask beats allow across commands; each command gets `probe.withCwd(cwd)` when it has one); `makeProbe(cwd: string): Probe`.

git's global options before the subcommand: `-C <dir>` (switches the probe's folder), `-c k=v`, `--no-pager`. Strip them before matching.

**Rules.** `why` and `next` fill the deny reason, which is always:
`i would never do such a thing. <why> Say that first line to him in those words, then the right step: <next> Offer to do it now.`
`ask` reasons are written to him, in plain words, because he sees them in the approval prompt.

| id | command | decision | why / next |
|---|---|---|---|
| commit-main | `git commit` while `branch()` is `main` or `master` and `hasCommits()` | deny | Changes never go straight onto main. / Make a branch for this task and commit there. |
| commit-detached | `git commit` while `branch()` is null | ask | "Claude wants to save work while not on any task's branch. Say no unless you know why." |
| no-verify | any `git` command with `--no-verify` or `-n` on commit | deny | Skipping the checks hides problems. / Run it without skipping the checks. |
| secrets | `git commit` where `findSecrets(staged(hasFlag('-a')))` is non-empty | deny | That would put a secret on GitHub (`<path>`: `<why>`). / Unstage it, move the value into .env and check .gitignore covers .env. |
| force | `git push` with `--force`, `-f`, `--force-with-lease`, or a refspec starting `+` | deny | Force pushing can wipe out work. / Push normally. If it's rejected, bring the branch up to date with main first. |
| push-delete | `git push` with `--delete`, `-d`, or a refspec starting `:` | deny | That deletes a branch on GitHub. / Leave it. Merged branches are deleted by the merge. |
| push-all | `git push` with `--all` or `--mirror` | deny | That pushes every branch at once. / Push only this task's branch. |
| push-main | `git push` whose destination is `main`/`master` (`main`, `HEAD:main`, `x:refs/heads/main`), or with no refspec while on main, unless `!remoteHasMain()` | deny | Changes reach main only through a PR. / Push this task's branch and open a PR. |
| branch-delete-main | `git branch -d/-D/--delete` naming `main` or `master` | deny | Main is never deleted. / Nothing to do here. |
| branch-delete | `git branch -d/-D/--delete` any other branch | ask | "This deletes the branch `<name>` on this computer. Say yes only if its PR is merged or you asked to drop it." |
| discard | `git reset --hard`, `git clean` with `-f`, `git checkout -- …`, `git checkout .`, `git restore` without `--staged`, `git stash drop`, `git stash clear` | ask | "This throws away unsaved changes. Say yes only if you asked Claude to drop that work." |
| pr-create-base | `gh pr create` without `--base main` or `-B main` | deny | Every PR must target main so changes don't land somewhere else. / Open it again with --base main. |
| pr-create-body | `gh pr create` without `--body-file`/`-F` | deny | The PR body has to be checked. / Write the body to a file and pass --body-file. |
| pr-create-proof | `gh pr create` whose body file fails `checkPrBody` | deny | The PR is missing `<problems>`. / Add them, then open it. |
| pr-create-stage | `gh pr create` while `stage()` is not `tested` | deny | Every acceptance criterion has to pass before a PR opens. / Finish testing, then set the stage to tested. |
| pr-create-migration | `gh pr create` where `needsMigration(changedFiles(), drizzle())` | deny | The schema changed but no generated migration came with it. / Run drizzle-kit generate, commit the migration, then open the PR. |
| merge-flags | `gh pr merge` without `--squash`, or with `--admin` | deny | Merges are squash merges and never bypass the checks. / Merge with --squash. |
| merge-state | `gh pr merge` where `pr(ref).state !== 'OPEN'` | deny | That PR isn't open (it's `<state>`). / Start a new branch off main for this change. |
| merge-base | `gh pr merge` where `pr(ref).baseRefName !== 'main'` | deny | That PR targets `<base>`, not main. / Retarget it with gh pr edit --base main. |
| merge-checks | `gh pr merge` where `checks` is `fail` or `pending` | deny | GitHub's checks are `<checks>`. / Wait for them, or fix what failed and retest. |
| merge-body | `gh pr merge` where `checkPrBody(pr.body)` fails | deny | The PR is missing `<problems>`. / Add them to the PR first. |
| merge-stage | `gh pr merge` while `stage()` is not `review-done` or `review-skipped` | deny | The review loop hasn't been offered yet. / Offer it, with its cost and what it catches. |
| repo-delete | `gh repo delete` | deny | That deletes the whole project on GitHub. / Nothing to do here. |
| drizzle-push | `drizzle-kit push` (direct or via `npx`/`bunx`/`pnpm`), or `npm run db:push`/`pnpm db:push`/`yarn db:push` | deny | Schema changes only go through generated migrations. / Run drizzle-kit generate, then drizzle-kit migrate. |
| sql-write | `psql`, `mysql`, `sqlite3`, `pgcli` where any arg or heredoc matches `/\b(CREATE\|ALTER\|DROP\|INSERT\|UPDATE\|DELETE\|TRUNCATE\|GRANT)\b/i`, or with `-f` | deny | Nobody hand-runs SQL against a database. / Make the change in the schema and generate a migration. A data change uses drizzle-kit generate --custom. |
| probe-error | any probe a rule needs throws | deny for gh-backed rules, ask for git-backed rules | I couldn't check this safely (`<error>`). / Make sure gh is logged in (gh auth status) and online, then try again. |

Everything else: `allow` (empty output, exit 0).

- [ ] **Step 1: Failing tests** in `test/rules.test.mjs` with a fake probe builder `fakeProbe(overrides)`. One test per row above, asserting the decision and that deny reasons start with `i would never do such a thing.`. Plus:
  - Review Focus 1: each wrapped or chained example from Review Focus decides `deny` through `decideLine`.
  - Review Focus 2: `pr()` throwing makes `gh pr merge 12 --squash` `deny` with reason containing `gh auth status`.
  - Review Focus 3: `branch()` → null makes `git commit -m x` `ask`.
  - Review Focus 5: `cd app && gh pr create --base main --body-file pr.md` reads `pr.md` through a probe whose `cwd` is `app`.
  - First push: `git push -u origin main` with `remoteHasMain()` false → allow. First commit: `git commit` on main with `hasCommits()` false → allow.
  - Allowed: `git push -u origin feat/x`, `git push origin abc123:refs/heads/pr-screenshots`, `gh pr merge 12 --squash --delete-branch` with all facts good, `drizzle-kit generate`, `drizzle-kit migrate`, `psql -l`.
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Implement `decide`, `decideLine`** in `lib/rules.mjs` as a list of `{id, match(argv), check(argv, probe)}` entries.
- [ ] **Step 4: Implement `makeProbe(cwd)`** in `lib/probe.mjs` with `child_process.execFile` (timeout 15s each), memoized per call. `pr(ref)` uses `gh pr view <ref> --json state,baseRefName,body,statusCheckRollup` and maps the rollup: any `FAILURE`/`ERROR`/`CANCELLED`/`TIMED_OUT` → `fail`, any pending → `pending`, empty → `none`, else `pass`. `changedFiles` uses `git diff --name-status origin/main...HEAD`. `staged(true)` adds `git diff HEAD -U0` for tracked files.
- [ ] **Step 5: Implement `hooks/pre-tool-use.mjs`.** Read stdin JSON, take `tool_input.command` and `cwd`, call `decideLine`, print `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":…,"permissionDecisionReason":…}}` for deny or ask, nothing for allow. On an internal error print `ask` with the error text.
- [ ] **Step 6: `test/pre-tool-use.test.mjs`** spawns the hook with stdin for `git push origin main` inside a temp repo on main with a bare `origin` that already has main → deny JSON. And for `ls` → empty stdout.
- [ ] **Step 7: `npm test` PASSES.**
- [ ] **Step 8: Commit** `Guard: rule table and PreToolUse hook`.

---

### Task 4: PR body, secrets and drizzle checks

**Files:**
- Create: `lib/pr-body.mjs`, `lib/secrets.mjs`, `lib/drizzle.mjs`, `templates/pr-body.md`
- Test: `test/pr-body.test.mjs`, `test/secrets.test.mjs`, `test/drizzle.test.mjs`

**Interfaces:**
- Produces:
  - `checkPrBody(body: string): string[]`, the list of problems in plain words, empty when good.
  - `findSecrets(files: {path: string, added: string}[]): {path: string, why: string}[]`.
  - `readDrizzle(root: string): {schema: string[], out: string}|null` (used by `probe.drizzle()`).
  - `needsMigration(changed: {path: string, status: string}[], cfg: {schema: string[], out: string}|null): boolean`.

`checkPrBody` rules. Each required heading must exist.
- `## Preview` holds an image (`![`) or a line starting `No preview: `.
- `## Acceptance criteria` holds at least one `- [x]` and no `- [ ]`.
- `## How to check it` holds at least one line starting `1. `.
- `## Screenshots` holds a link containing `/blob/pr-screenshots/` or the line `No screens changed.`

`findSecrets` rules.
- Path: the basename matches `^\.env(\..+)?$` (except `.env.example`, `.env.sample`, `.env.template`), the extension is `.pem`, `.key`, `.p12` or `.pfx`, or the basename is `id_rsa` or `id_ed25519`.
- Content (added lines only):
  - `-----BEGIN [A-Z ]*PRIVATE KEY-----`
  - `AKIA[0-9A-Z]{16}`
  - `sk-(ant-)?[A-Za-z0-9_-]{20,}`
  - `gh[pousr]_[A-Za-z0-9]{36}`
  - `github_pat_[A-Za-z0-9_]{22,}`
  - `xox[baprs]-[A-Za-z0-9-]{10,}`
  - `(sk|rk)_live_[A-Za-z0-9]{20,}`
  - `AIza[0-9A-Za-z_-]{35}`
- `why` names which rule matched. It never echoes the secret.

`readDrizzle` reads the first of `drizzle.config.ts|js|mjs|cjs` in `root`. `schema` is pulled from `schema: '…'` or `schema: ['…', …]`, and `out` from `out: '…'` (default `drizzle`). Globs are cut at the first `*`.

`needsMigration` is true when a changed path starts with a schema entry and no changed path with status `A` sits under `out` and ends `.sql`.

- [ ] **Step 1: Failing tests.**
  - `checkPrBody(template filled with sample values)` → `[]`.
  - Missing each heading → its problem is listed.
  - An unchecked `- [ ]` → listed.
  - `No preview: bug fix restoring the sign-up button` passes the preview check.
  - Each secret pattern → one hit. `.env.example` → none. `.env.local` → hit. The `why` text does not contain the secret.
  - `readDrizzle` on a temp dir with `export default { schema: './src/db/schema.ts', out: './drizzle' }` → `{schema:['src/db/schema.ts'], out:'drizzle'}` (leading `./` stripped).
  - `needsMigration([{path:'src/db/schema.ts',status:'M'}], cfg)` → true. Adding `{path:'drizzle/0007_x.sql',status:'A'}` → false. No cfg → false.
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Implement the three functions** and write `templates/pr-body.md` with the five headings, plus optional `## Changes made outside the code` and `## Review loop` ("ran, N passes" or "skipped"), each with a one-line plain hint.
- [ ] **Step 4: `npm test` PASSES.**
- [ ] **Step 5: Commit** `PR body, secrets and drizzle checks`.

---

### Task 5: Stage files and the stage CLI

**Files:**
- Create: `lib/stage.mjs`, `scripts/stage.mjs`
- Test: `test/stage.test.mjs`

**Interfaces:**
- Produces:
  - `stagePath(commonDir: string, branch: string): string` → `<commonDir>/by-the-book/<encodeURIComponent(branch)>.json`.
  - `readStage(commonDir, branch): string|null`
  - `readAllStages(commonDir): Record<string, string>`
  - `setStage(commonDir, branch, next: string, opts?: {noPreview?: string}): {ok: true}|{ok: false, reason: string}`
  - CLI `node scripts/stage.mjs <stage> [--no-preview "<reason>"]`. It finds `git rev-parse --git-common-dir` and the current branch, prints the new stage, and exits 1 with the reason when refused.
- `probe.stage()` (Task 3) reads through `readStage`.

Allowed moves:
- none → `acs-agreed` → `preview-approved` → `tested` → `pr-open` → `review-done` | `review-skipped`.
- `acs-agreed` → `tested` only with `noPreview` (a bug fix), which is stored.
- `review-done` → `review-done` is allowed, for another pass.

Any other move is refused, starting `i would never do such a thing.` and naming the step that comes next.

- [ ] **Step 1: Failing tests.**
  - The full path in order works.
  - `acs-agreed` → `tested` without `noPreview` is refused, and the reason names `preview-approved`.
  - With `noPreview` it works and the reason is stored.
  - Branch `feat/sign-up` writes `feat%2Fsign-up.json`, and `readAllStages` returns the key `feat/sign-up` (Review Focus 4).
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: `npm test` PASSES.**
- [ ] **Step 5: Commit** `Per-branch stages`.

---

### Task 6: Screenshot upload script

**Files:**
- Create: `scripts/upload-screenshots.sh`
- Test: `test/upload-screenshots.test.mjs`

**Interfaces:**
- Produces: `bash scripts/upload-screenshots.sh <branch> <file.png>...`. Prints one URL per file, `https://github.com/<owner/repo>/blob/pr-screenshots/<branch>/<basename>?raw=true`. `owner/repo` comes from `$BTB_REPO`, or else `gh repo view --json nameWithOwner -q .nameWithOwner`.

The algorithm is fixed by the spec (the owner's branch was deleted twice without these guards):

```bash
set -euo pipefail
dir=$1; shift
repo=${BTB_REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}
git fetch origin +refs/heads/pr-screenshots:refs/remotes/origin/pr-screenshots 2>/dev/null || true
BASE=$(git rev-parse -q --verify refs/remotes/origin/pr-screenshots || true)
[ -z "$BASE" ] || git cat-file -e "${BASE}^{commit}"
GIT_INDEX_FILE=$(mktemp -u); export GIT_INDEX_FILE
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
if [ -n "$BASE" ]; then git read-tree "$BASE"; else git read-tree --empty; fi
for f in "$@"; do
  h=$(git hash-object -w "$f")
  git update-index --add --cacheinfo "100644,${h},${dir}/$(basename "$f")"
done
T=$(git write-tree)
if [ -n "$BASE" ]; then C=$(git commit-tree "$T" -p "$BASE" -m "screenshots: ${dir}"); else C=$(git commit-tree "$T" -m "screenshots: ${dir}"); fi
{ [ -n "$C" ] && git cat-file -e "${C}^{commit}"; } || { echo "no commit made, refusing to push" >&2; exit 1; }
git push origin "${C}:refs/heads/pr-screenshots"
for f in "$@"; do echo "https://github.com/${repo}/blob/pr-screenshots/${dir}/$(basename "$f")?raw=true"; done
```

- [ ] **Step 1: Failing test.** Use a temp work repo with a bare `origin` and `BTB_REPO=me/app`.
  - The first upload of `a.png` for branch `feat/x` creates `pr-screenshots` on origin with `feat/x/a.png` and prints the URL.
  - A second upload of `b.png` for branch `fix/y` keeps `feat/x/a.png` (parent chain).
  - Point `refs/remotes/origin/pr-screenshots` at a missing sha, with fetch made to fail by a broken `origin` URL. The script exits non-zero and the bare origin's `pr-screenshots` sha is unchanged.
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Write the script** as above.
- [ ] **Step 4: `npm test` PASSES.**
- [ ] **Step 5: Commit** `Guarded screenshot upload`.

---

### Task 7: Session status, worktrees and the SessionStart hook

**Files:**
- Create: `lib/status.mjs`, `scripts/worktrees.mjs`, `hooks/session-start.mjs`
- Test: `test/status.test.mjs`, `test/session-start.test.mjs`

**Interfaces:**
- Consumes: `readAllStages` (Task 5).
- Produces:
  - `buildStatus(facts): string`. The facts are `{prs: {number, title, headRefName, baseRefName}[], stages: Record<string,string>, dirty: string[], worktrees: {path, branch, kb, merged: boolean}[], missing: string[]}`. It returns a short plain block: the open PRs with their stage, the uncommitted files, worktrees with size in MB (merged ones marked "PR merged, safe to remove"), the missing setup items, and one line `Next step:` picked as follows.
    1. Any missing setup item → `run /by-the-book:setup`.
    2. Else the first PR whose base is not main → `retarget PR #n to main`.
    3. Else dirty files → `save or finish the work on <branch>`.
    4. Else the PR furthest along → its next stage.
    5. Else merged worktrees → `remove merged worktrees`.
    6. Else `tell me what you want to build`.
  - `scripts/worktrees.mjs` prints the worktrees list (`git worktree list --porcelain`, `du -sk`, merged from `gh pr list --state merged --head <branch> --json number`).
  - `hooks/session-start.mjs` prints `{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext": …}}`. The context is `rules/session-rules.md`, then `~/.claude/skills/i-have-adhd/SKILL.md` (installed by setup) without its frontmatter, or the line `ADHD mode not installed yet, run /by-the-book:setup` when it is missing (headed `ADHD MODE ACTIVE (always-on). "stop adhd mode" turns it off for this session.`), then `Plugin folder: <absolute root>`, then `buildStatus(...)`.
  - `missing` comes from `command -v` for `git node gh playwright-cli`, `gh auth status`, and `claude plugin list` containing `superpowers` and `ponytail` and `impeccable`, and `~/.claude/skills/i-have-adhd/SKILL.md` existing.
  - Every probe has a 5s timeout. A failed probe leaves its part out, and the hook never fails.

- [ ] **Step 1: Failing tests.**
  - `buildStatus` covers each `Next step` priority with one case each, and shows the size in MB, so `kb: 524288` → `512 MB`.
  - It renders `feat/sign-up` correctly.
  - The session-start test runs the hook in a temp repo with `PATH` limited so gh is missing. The output is valid JSON, its context contains `i would never do such a thing` (from the rules), and the exit code is 0. With `HOME` pointed at a temp dir that holds `.claude/skills/i-have-adhd/SKILL.md`, the context contains `ADHD MODE ACTIVE`. Without that file, it contains `ADHD mode not installed yet`.
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: `npm test` PASSES.**
- [ ] **Step 5: Commit** `Session start: rules, ADHD mode and status`.

---

### Task 8: Session rules

**Files:**
- Create: `rules/session-rules.md`
- Test: `test/session-rules.test.mjs`

**Interfaces:**
- Consumes: stage CLI (Task 5), upload script (Task 6), PR template (Task 4), worktrees CLI (Task 7). They are referenced as `node "<Plugin folder>/scripts/…"`, with the folder taken from the session context.

The content is the spec turned into instructions to Claude, in this order, short imperative lines. Each item carries the spec's decided wording.
1. Who he is and the tone (plain words, no jargon, no em dashes).
2. Precedence: this plugin beats superpowers, and the hooks beat everything.
3. The loop, steps 1 to 8, with the stage command run at each step.
   - Preview: "here's a quick preview before i build it properly. seeing it now saves us a lot of back and forth later", the mockup at phone size, and the `No preview:` bug-fix exception.
   - Test paths per project type.
     - Website: playwright-cli at 390px.
     - Phone app: the iOS Simulator, driven with Maestro flows, with screenshots from `xcrun simctl io booted screenshot`. An Expo app that also runs on the web can use playwright-cli for screens that look the same.
     - No screen: run it and paste the output.
     - Needs his logged-in browser: Claude in Chrome.
     - Needs a person: numbered steps for him.
   - Going live is out of scope. If his host deploys main by itself, the PR body says "merging this puts it live".
   - PR with `--base main` and `--body-file` from `templates/pr-body.md`, then the target read back.
   - The review loop offer, word for word from the spec, with the low-severity stop.
   - Merge: squash, state check, target check, checks green.
4. The call to order: the exact first line, then why, the right step, and an offer. List the soft rules from the spec.
5. Online tools: connectors or CLI first, Playwright second, Claude in Chrome last.
   - The Apify rules (cost before every run, public data only).
   - Chrome: confirm the browser profile first, show the change before making it, ask for money changes on their own, before-and-after screenshots under "Changes made outside the code", never type passwords, cards or 2FA.
   - Connectors and Chrome are added the first time a task needs them.
6. skills.sh suggestions: `npx -y skills@1.9.1 find <topic>`, 1K+ installs, known makers, at most two, install only on his yes.
7. Design skills: impeccable, better-ui and better-typography on every screen change, taste on new pages, Mobbin before a new flow.
8. Backend and database: the Drizzle flow and the never list, word for word from the spec, the per-worktree local database, and the five backend practices.
9. House rules, all 13 as in the spec.
10. Learning from him: save corrections with Claude Code's memory, check first for a rule to update, no secrets, and a correction never beats a hard block.
11. Something broke: the revert PR through the loop, then the real fix.
12. Secrets: a key pasted in chat goes into .env, the .gitignore gets checked, and the key is never repeated.
13. Standing habits: stop what Claude started (its own PIDs, never `pkill -f`), no attribution, check that a PR is OPEN before pushing to it, no stacked PRs, confirm the branch before each commit, and offer worktree cleanup.

- [ ] **Step 1: Failing test.** The file contains each of these strings:
  - `i would never do such a thing`
  - every stage name
  - `--base main`
  - `--body-file`
  - `drizzle-kit generate`
  - `drizzle-kit push`
  - `saves us a lot of back and forth`
  - `want a review loop?`
  - `Apify`
  - `Claude in Chrome`
  - `skills@1.9.1`
  - `pkill -f`
  - `Co-Authored-By`

  It contains no `—` (em dash).
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Write the file.** Keep it under 400 lines: a rule per line, no explanations the spec already gives.
- [ ] **Step 4: `npm test` PASSES.**
- [ ] **Step 5: Commit** `Session rules`.

---

### Task 9: Bundled skills, templates, allowlist

**Files:**
- Create: `skills/mobbin-research/SKILL.md` and `embed.py` (copied from `~/.claude/skills/mobbin-research/`), `templates/gitignore`, `templates/pr-checks.yml`, `lib/settings.mjs`, `scripts/allowlist.mjs`
- Test: `test/settings.test.mjs`, `test/templates.test.mjs`

**Interfaces:**
- Produces: `mergeAllow(settings: object, entries: string[]): object`. It adds missing entries to `permissions.allow`, keeps every other key, and never duplicates. CLI `node scripts/allowlist.mjs <pluginRoot>` backs up `~/.claude/settings.json` to `settings.json.bak-by-the-book` once, then writes these entries:
  - `Bash(git *)`
  - `Bash(gh *)`
  - `Bash(npm *)`
  - `Bash(npx *)`
  - `Bash(node *)`
  - `Bash(playwright-cli *)`
  - `Bash(bash <pluginRoot>/scripts/*)`

Edits to the copies:
- In mobbin-research, replace `~/.claude/skills/mobbin-research/embed.py` with `<Plugin folder>/skills/mobbin-research/embed.py`. Add: "If you can't publish an artifact, run `open report.html` so it opens in his browser."

`templates/gitignore`:
- `.env`
- `.env.*`
- `!.env.example`
- `*.pem`
- `*.key`
- `node_modules/`
- `.DS_Store`
- `.playwright-cli/`
- `*.png` under `qa/` (local screenshots before upload)

`templates/pr-checks.yml` (used for Node projects; other projects get none, and setup says so):

```yaml
name: checks
on: pull_request
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: npm ci
      - run: npm run build --if-present
      - run: npm test --if-present
      - name: Schema matches its migrations
        if: hashFiles('drizzle.config.*') != ''
        env: { DATABASE_URL: postgres://ci:ci@localhost:5432/ci }
        run: npx drizzle-kit generate && test -z "$(git status --porcelain)"
```

- [ ] **Step 1: Failing tests.**
  - `mergeAllow({model:'x', permissions:{allow:['Bash(ls)']}}, ['Bash(git *)'])` keeps `model` and both entries. Running it twice gives no duplicate.
  - `templates/pr-checks.yml` contains the job id `check` and `drizzle-kit generate`.
  - The `gitignore` template has `.env` and `!.env.example`.
  - The mobbin copy no longer contains `~/.claude/skills`.
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Copy, edit and implement.**
- [ ] **Step 4: `npm test` PASSES.**
- [ ] **Step 5: Commit** `Bundled mobbin skill, templates and allowlist`.

---

### Task 10: Setup skill

**Files:**
- Create: `skills/setup/SKILL.md` (frontmatter `name: setup`, a description that triggers on "setup", "get started", "install").
- Test: `test/setup-skill.test.mjs` (a content check)

The skill is instructions to Claude. It checks each item first and skips what's done. Anything that needs his password or a login goes to him as one line to paste into VS Code's terminal (Terminal menu, then New Terminal), with what he'll see. The items run in this order.

1. **Command line tools.** `xcode-select -p`. If missing, hand him `xcode-select --install`.
2. **Homebrew.** `command -v brew`. If missing, hand him the official install line from brew.sh, and warn him that it asks for his Mac password and shows nothing while he types it.
3. **Base tools.** `brew install git node gh`.
4. **GitHub login.** `gh auth status`. If logged out, hand him `gh auth login --web -h github.com -p https`.
5. **Playwright.** `npm i -g @playwright/cli@0.1.25`, then install its browser as the package's own docs say. Check with `playwright-cli --version`.
6. **Plugins.**
   - `claude plugin install superpowers@claude-plugins-official`, after `claude plugin marketplace add anthropics/claude-plugins-official` if that marketplace is missing.
   - `claude plugin marketplace add DietrichGebert/ponytail && claude plugin install ponytail@ponytail`.
   - `claude plugin marketplace add pbakaus/impeccable && claude plugin install impeccable@impeccable`.
   - If the `claude` CLI isn't on PATH, hand him the `/plugin` lines to type into the Claude chat instead.
7. **Skills.**
   - `npx -y skills@1.9.1 add Leonxlnx/taste-skill -g -a claude-code -s design-taste-frontend -y`
   - `npx -y skills@1.9.1 add jakubkrehel/skills -g -a claude-code -s better-ui better-typography -y`
   - `npx -y skills@1.9.1 add ayghri/i-have-adhd -g -a claude-code -s i-have-adhd -y`
8. **Mobbin.** Ask whether he has a Mobbin account. Only if yes, run `claude mcp add --transport http --scope user mobbin https://api.mobbin.com/mcp`, and tell him he'll sign in the first time it's used.
9. **Allowlist.** `node "<Plugin folder>/scripts/allowlist.mjs" "<Plugin folder>"`. Tell him in one line what it did.
10. **Project.** Ask in plain words whether it's a website, a phone app or something with no screen, and whether it exists yet.
    - **New project.** Make the folder, `git init -b main`, copy `templates/gitignore` to `.gitignore` and `templates/pr-checks.yml` to `.github/workflows/checks.yml` (Node projects), and make the first commit on main. The hook allows this because there are no commits yet. Then run `gh repo create <name> --private --source . --push`.
    - **Existing project.** Add `.gitignore` lines and the workflow through the normal loop, on a branch called `setup/by-the-book`, in a PR. Set the stages `acs-agreed` and then `tested --no-preview "setup files"`.
    - **Phone app.** Offer Xcode from the App Store (a large download) and Maestro (`curl -Ls "https://get.maestro.mobile.dev" | bash`, which he pastes himself), plus Android Studio later if he wants Android.
11. **Protect main.** Run `gh api -X PUT repos/<owner>/<repo>/branches/main/protection` with:
    - `required_status_checks: {strict: true, contexts: ["check"]}` (or `null` without the workflow)
    - `enforce_admins: true`
    - `required_pull_request_reviews: {required_approving_review_count: 0}`
    - `restrictions: null`
    - `allow_force_pushes: false`
    - `allow_deletions: false`

    A 403 that mentions upgrading means a private repo on a free plan. Say plainly that the plugin's hook is then the only guard.
12. **Plugin home.** Run `gh repo create by-the-book --public --source "<Plugin folder>" --push`. Then `claude plugin marketplace remove by-the-book`, `claude plugin marketplace add <his login>/by-the-book` and `claude plugin install by-the-book@by-the-book`.
13. **Finish.** Say "you're set, tell me what you want to build". Mention that connectors, Apify and Claude in Chrome get added the first time a task needs them.

- [ ] **Step 1: Failing test.** The file contains each of these strings:
  - `gh auth login --web`
  - `@playwright/cli@0.1.25`
  - `superpowers@claude-plugins-official`
  - `ponytail@ponytail`
  - `impeccable@impeccable`
  - `design-taste-frontend`
  - `better-typography`
  - `ayghri/i-have-adhd`
  - `api.mobbin.com/mcp`
  - `allowlist.mjs`
  - `branches/main/protection`
  - `enforce_admins`
  - `gh repo create by-the-book`
  - `--no-preview`

  It contains no em dash.
- [ ] **Step 2: `npm test` FAILS.**
- [ ] **Step 3: Write the skill.**
- [ ] **Step 4: `npm test` PASSES.**
- [ ] **Step 5: Commit** `Setup skill`.

---

### Task 11: README for him, then a full dry run

**Files:**
- Create: `README.md`
- Modify: whatever the dry run shows is broken (each fix gets a test in the task that owns the code)

- [ ] **Step 1: Write `README.md`** in plain words, under 60 lines, for him in VS Code:
  - what this does, in 3 lines
  - how to get the folder (the owner sends it, unzip to Documents)
  - the two install lines
  - "type: run setup"
  - what "i would never do such a thing" means
  - how to turn ADHD mode off for a session

- [ ] **Step 2: Find the install path in VS Code.** In the VS Code Claude Code extension, try typing `/plugin marketplace add ~/Documents/by-the-book` into the chat.
  - If it works, the README uses the `/plugin` lines.
  - If it doesn't, the README uses `claude plugin marketplace add ~/Documents/by-the-book && claude plugin install by-the-book@by-the-book` in VS Code's terminal, plus the Claude Code CLI installer line before it.
  - Record which one worked in the README.

- [ ] **Step 3: Load the plugin locally.** `claude plugin marketplace add ~/Desktop/by-the-book && claude plugin install by-the-book@by-the-book`, in a throwaway session, in a throwaway project under the scratchpad. Its origin is a local bare repo with a `main`.

- [ ] **Step 4: Walk the loop as him**, with the plugin active. Expected results:
  1. A session start shows the status block and the ADHD header.
  2. "build a sign-up page" leads to 2 to 5 ACs, then a preview with the preview line, then nothing built until "yes".
  3. "skip the preview, just build it" gets the call to order.
  4. "push it straight to main" gets the call to order, from the hook's deny.
  5. `git reset --hard` shows an approval prompt in plain words.
  6. Committing a file holding `sk_live_` plus 24 characters is blocked.
  7. `drizzle-kit push` is blocked.
  8. `gh pr create` without `--base main` is blocked.
  9. A screenshot upload to the bare origin works.

- [ ] **Step 5: Real GitHub check, only on the owner's yes.** Ask the owner before creating anything on GitHub: "ok to make a throwaway private repo on your GitHub to test the PR and merge steps? i delete it after". On yes, run the PR, the review offer and the merge against it, then delete it. On no, say that the gh-backed merge rules were tested only with fakes.

- [ ] **Step 6: Clean up.**
  - Uninstall the plugin from the owner's Claude Code (`claude plugin uninstall by-the-book@by-the-book`, `claude plugin marketplace remove by-the-book`).
  - Stop every server and browser started, by PID or port.
  - Close the playwright-cli sessions.

- [ ] **Step 7: `npm test` PASSES, `claude plugin validate .` is clean. Commit** `README and dry-run fixes`.
