# elros design

> Written when elros was built for one friend who had never written code, so it says "he" and "the friend". elros is now for founders at any level. The rules say "they", and setup asks how much the user has built before.

A Claude Code plugin that makes a first-time builder's Claude follow one way of shipping changes (branch, test, PR with proof, optional review, merge) and calls him to order when he asks for anything else.

Date 2026-11-27. Name `elros` (working name was by-the-book).

## Why

The owner works with Claude Code in a disciplined loop and wants to hand that loop to a friend who has never written a line of code. The friend builds his own project. The owner will not be involved after handover. Without guardrails a non-coder will ask Claude to "just push it" or "say it works", and Claude will often comply. The plugin makes the loop the default and the only easy path.

Success means the friend ships real changes to his project where every change was tested against agreed acceptance criteria, landed through a PR with QA steps and screenshots, and nothing reached main any other way.

## Who it is for

- Has never written code. Does not know git, GitHub, a terminal or a PR. Every message Claude sends him is in plain words, and any unavoidable term gets a one-line explanation the first time.
- Works alone. There is no human reviewer. Claude reviews.

## Goals

1. One install, then the loop runs with no git knowledge from him.
2. Every feature is previewed and approved by him before it is built in full.
3. Every change is tested against acceptance criteria (ACs) before Claude says it is good or opens a PR.
4. Every PR targets main, checked when it opens and again before it merges.
5. Every PR carries the ACs, plain QA steps and screenshots.
6. The review loop is offered every time, with its cost and benefit, and runs only on his yes.
7. Off-path requests are refused in the owner's voice with a way forward.
8. Leftover worktrees get cleaned up so his disk does not fill.
9. Changes in online tools are shown to him first, made only on his yes, and recorded.
10. His Claude learns from his corrections and keeps them.
11. A broken merge has a calm undo path, and secrets never reach GitHub.
12. Every session opens with where each task stands and the next step.

## Non-goals

- Teaching him to code.
- The owner maintaining or updating the plugin.
- Tamper-proofing. He can turn the plugin off. We do not fight that.
- Team workflows (approvals, CODEOWNERS, multiple reviewers).

## Anti-goals (failure even if it technically works)

- A block with no way forward. Every refusal names the right step and offers to do it.
- Jargon walls.
- Spending his usage without asking (review loop, big installs).
- Claude claiming something works without having tested it.
- Suggesting or installing skills from unknown or low-trust sources.

## Approaches considered

1. **Plugin in its own GitHub repo (picked).** Installed with two Claude Code commands, active in every project he opens. Carries hooks that can block, a setup command, and rules loaded into every session. Updates flow by updating the plugin.
2. **Files committed into his project's `.claude/`.** Same hooks and rules, no install. Covers one project only, and his Claude can edit the rules away when he asks.
3. **A skills.sh skill.** Easiest install, but a skill cannot block anything, so the call to order becomes advice he can talk Claude out of. Ruled out.

## Constraints

- Claude Code plugin format, installed from a marketplace (a GitHub repo).
- Hooks only see Claude's own tool calls. A click on GitHub's website is caught only by GitHub branch protection.
- GitHub branch protection on a **private** repo needs a paid plan (Pro or above). On a free account with a private repo, setup must say plainly that the hook is the only guard, and not pretend otherwise.
- He cannot read code or skills, so trust decisions (skills to install, what passed) are Claude's to make carefully and explain simply.

## The loop (decided)

### 0. Setup, once
A setup command the friend runs on day one (and Claude offers if anything is missing at session start).
- Checks for and installs git, Node, the GitHub CLI (`gh`). Walks him through `gh auth login` step by step.
- Installs Playwright's agent CLI (`npm i -g @playwright/cli`, the `playwright-cli` command) and its browser.
- Installs the superpowers plugin (`claude plugin install superpowers@claude-plugins-official`).
- Installs the ponytail plugin (marketplace `DietrichGebert/ponytail`, plugin `ponytail@ponytail`), level full.
- Installs the design skills from their sources, pinned to a known version (exact `npx skills add` flags for a global Claude Code install are the builder's to confirm):
  - `pbakaus/impeccable` (impeccable)
  - `Leonxlnx/taste-skill`, skill `design-taste-frontend` (taste)
  - `jakubkrehel/skills`, skills `better-ui` and `better-typography`
  - `ayghri/i-have-adhd`, skill `i-have-adhd` (ADHD mode)
  - `mobbin-research` ships inside this plugin (it is the owner's own skill, not on skills.sh). It needs the Mobbin MCP (`https://api.mobbin.com/mcp`) and his own Mobbin account. Setup asks whether he has one and adds the MCP only if he does.
- Writes an allowlist into his Claude Code user settings for the routine commands of the loop (git, gh, npm, npx, playwright-cli, the plugin's own scripts) so he is not shown approval prompts full of terms he doesn't know. Tells him in one line that it did. (builder's call, see Calls made)
- Turns on protection for main on his GitHub repo: changes only through a PR, no force pushes, no deletion. Free plan with a private repo, see Constraints.
- If the repo is empty, setup makes the first commit on main itself. This is the one planned exception to "never commit on main", and only setup may use it.
- Ends with a plain "you're set, tell me what you want to build".

### 1. Start
- He describes what he wants in his words.
- Claude writes 2 to 5 **acceptance criteria** in plain words ("on the sign-up page, entering an email shows the welcome screen") and gets his yes or edits before building.
- Claude fetches main and makes a fresh branch off `origin/main`. Never works on main.

### 2. Suggest skills (skills.sh)
- At the start of a task, Claude searches with `npx skills find <topic>`.
- Suggests at most two, each with what it does, install count, maker and its skills.sh link.
- Only skills with 1K+ installs from known makers (Anthropic, Vercel, Microsoft, the framework's own org). Nothing else gets suggested.
- Installs only on his yes (`npx skills add <owner/repo> --skill <name> -a claude-code`). A declined skill is not suggested again in that session.

### 3. Preview first (vital, cannot be skipped)
Before any feature is built in full, he sees a preview of it.
- Claude tells him why in plain words, roughly "here's a quick preview before i build it properly. seeing it now saves us a lot of back and forth later".
- **Something with a screen.** A throwaway clickable mockup of the screens and the flow, at phone size, opened in his browser (superpowers' brainstorming visual companion, or a plain HTML file). Real wording and real design: every preview screen is made with taste, impeccable, better-ui and better-typography, so what he approves is what he gets.
- **Something with no screen.** A worked example of what it will do (this input gives that output, this message gets sent at this time).
- They talk it through. Claude changes the preview, the ACs and the plan as needed, and shows it again until he says yes.
- Only his yes on the preview starts step 4. The approved preview is the spec, and step 4 builds all of it (house rule).
- The preview is not committed to his project. Claude keeps a screenshot of it for the PR body.
- The only changes with no preview are plain bug fixes that restore what was already agreed. Anything new or changed that a person sees or uses gets one. (builder's call on the edge, owner's rule on the rest)
- "Skip the preview" or "just build it" gets the call to order.

### 4. Build
Claude builds the full change from the approved preview.
- Before every commit, Claude confirms the current branch is this task's branch, so a change never lands on another task's branch.

### 5. Test every AC (hard gate)
Claude tests each AC itself, with the tool that fits the project.
- **Website.** Start the app locally, drive it with `playwright-cli` at phone width (390px), take a screenshot per screen touched.
- **Phone app.** iOS Simulator or Android emulator, driven and screenshotted by Claude. Tool choice is the builder's.
- **API, script, no screen.** Run it and capture the output as evidence.
- **Needs his real browser** (logged into real accounts, a live payment page, a third-party site Playwright can't sign in to). Claude uses the Claude in Chrome extension, following the browser rules in "Online tools" below.
- **Needs a person physically** (real phone, hardware). Claude sets up everything, gives him numbered steps, and records his pass or fail per AC.

Claude does not say "done", "works" or "looks good", and does not open a PR, until every AC passes. A failure means fix, then retest all ACs.

### 6. Open the PR
- Commit and push the branch, open a PR with the target set explicitly (`--base main`).
- **Target check.** Right after opening, Claude reads the PR's target back (`baseRefName`) and confirms it is main and that the PR holds only this task's commits. A wrong target gets fixed (`gh pr edit --base main`) before anything else happens.
- PR body, all in plain words:
  - What changed and why.
  - The approved preview (its screenshot) and anything that changed from it during the build.
  - The ACs, each with pass and how it was tested.
  - "How to check it", numbered QA steps, each one Claude actually ran.
  - Screenshots of every screen touched.
- Screenshots live on an orphan branch `pr-screenshots`, in a folder named after the PR branch (so they can be uploaded before the PR exists), linked as `https://github.com/<owner>/<repo>/blob/pr-screenshots/<branch>/<file>.png?raw=true`.
- The upload is one shipped script built with git plumbing (temp index, commit-tree, push to `refs/heads/pr-screenshots`) so nothing is checked out. It must run under `set -e`, fetch with the explicit refspec `+refs/heads/pr-screenshots:refs/remotes/origin/pr-screenshots`, confirm the base commit exists, and refuse to push unless the new sha is non-empty and exists. An empty sha turns the push into a delete of the branch; this has happened twice in the owner's own repo. Use `${C}` with braces (zsh reads `$C:r` as a modifier). Delete local PNGs after the PR body renders.

### 7. Offer the review loop
Every PR, Claude asks before running it, in roughly these words: "want a review loop? each pass takes about 5 minutes and uses some of your claude plan, usually 2 to 4 passes. it catches bugs before they go live. worth skipping for small text changes."
- Yes: run `/code-review --fix` passes. One plain line per pass on what it found and fixed. Stop once a pass finds only low-severity issues and offer one more instead of starting it. After the fixes, retest every AC (step 5) and update the PR's screenshots if a screen changed. Push.
- No: skip, and note "review loop skipped" in the PR body.

### 8. Merge
- Only on his explicit yes.
- Right before merging, check the PR's state is OPEN by its value, not by the command's exit code.
- Check the target again: it must still be main. If it isn't, stop, fix it and say so.
- Check GitHub's own checks (step "GitHub checks" below) are green. Red means no merge.
- Squash-merge, delete the branch, update his local main.
- Then offer the worktree cleanup (below).

## Online tools: connectors first, Chrome last (decided)

For changes in online tools that have no code (an ad account, Linear, a site's admin panel) and for the logged-in tests in step 5, Claude uses the fastest, cheapest way that works, in this order.
1. **A connector or a CLI for that tool.** For example the official Linear connector, or the GitHub, Stripe or Vercel CLI. These talk to the tool directly, use the least of his plan and break least often. Connectors are added in his Claude settings or with `claude mcp add`; he signs in to each one himself the first time.
2. **Playwright** for anything that does not need his logged-in accounts. It reads pages as text, so it is cheaper than screenshots, and it is free.
3. **Claude in Chrome** only for what needs his real logged-in browser and has no connector, a Meta ad account being the usual case. It works by screenshots, so it is the slowest and uses the most of his plan.

**Apify for data from websites.** When a task needs data pulled from websites (competitor pages, listings, public social posts, reviews), Claude uses the Apify connector (`https://mcp.apify.com`) rather than clicking through pages in a browser.
- It searches Apify's store for an existing Actor first, preferring ones with high usage and good ratings, and reads the Actor's input schema before running it.
- Apify runs cost money from his Apify account (the free plan includes a small monthly credit). Before every run Claude states the estimated cost and waits for his yes. After it, it says what the run actually spent.
- Only public data. No personal data about private individuals, and no logging in to scrape behind his accounts.
- Like the other connectors, it is added the first time a task needs it, and he signs in to Apify himself.

When a task needs a connector or Claude in Chrome he does not have yet, Claude names it, says in one line why it is the best route, and walks him through adding it then. Neither is installed on day one.

The rules below apply to every route, connector or browser.
- **Browser profile first, every Claude in Chrome task.** Before any Claude in Chrome task, Claude lists the connected browsers, tells him which profile it would use, and waits for his yes for that task. A wrong profile can leak across his accounts.
- **Show, then change.** Before saving anything in an online tool, Claude says exactly what it will change in plain words (field, old value, new value) and waits for his yes. Anything that spends money (ad budgets, purchases) states the amount and needs its own yes.
- **Record it.** Claude takes a screenshot before and after. If the change belongs to a PR's task, it goes in that PR's body under "Changes made outside the code". Otherwise Claude tells him in one line what changed and where.
- Never enters passwords, card details or 2FA codes for him. He types those himself.
- Installing Claude in Chrome is his click ("Add to Chrome" in the Chrome Web Store, then sign in with his Claude account). Claude walks him through it the first time a task needs it and checks it is connected. It comes with the paid Claude plan he already has for Claude Code.

## Learning from him (decided)

- When he corrects Claude ("don't do that", "i meant X", "always do Y"), Claude saves it with Claude Code's memory as a rule with the reason and how to apply it, then follows it from then on. It tells him in one line that it saved it.
- Before saving, it checks for an existing rule on the same thing and updates that instead of adding a duplicate.
- A correction never overrides the loop's hard blocks. If he asks for a rule that breaks the loop, he gets the call to order.
- Memory never holds secrets.

## Something broke after a merge (decided)

- When he says something is broken that worked before, Claude first finds which merged PR caused it.
- It opens a PR that undoes that merge (`git revert` of the merge commit on a fresh branch off main). That PR goes through the loop. It needs no preview, since it restores what was already agreed. Its one AC is "it works as it did before PR #n".
- Once the undo is merged, the real fix starts as a new task with its own preview.
- Claude never "fixes" main directly, never force pushes, and never resets main to an old commit.

## Secrets guard (decided)

- Setup writes a `.gitignore` that covers `.env*`, key files and the plugin's local state.
- A hook blocks any commit whose staged files include a `.env` file, a key file (`*.pem`, `*.key`) or text that looks like a secret (common API key prefixes, private key headers). The call to order explains it in one line, and Claude unstages the file and moves the value into `.env`.
- When he pastes a key into the chat, Claude puts it in `.env`, confirms git ignores that file, and never repeats the key back in replies, PRs or memory.
- The pattern list is the builder's, with a self-check that proves each pattern blocks.

## Pick up where we left off (decided)

At every session start the plugin's hook gives Claude, and Claude tells him in a few lines:
- his open PRs, each with where it is in the loop (preview approved, tested, review done, ready to merge)
- any uncommitted work and which task it belongs to
- leftover worktrees and their size
- the one next step

How each task's loop stage is stored (for example a small state file inside `.git/`, so it is never committed) is the builder's call.

## GitHub checks (decided)

- Setup adds a GitHub Actions workflow that runs on every PR: install, build, and the project's tests if it has any.
- With branch protection on (see Constraints), the check is required, so a red PR cannot merge even from the website.
- Without branch protection, Claude reads `gh pr checks` before merging and refuses on red with the call to order.
- A red check gets fixed on the PR's branch and the ACs retested before anything else.

## Superpowers inside the loop (decided)

Superpowers runs inside the loop, never around it.
- Its brainstorming is how Claude agrees the ACs with him in step 1, and its visual companion shows the preview in step 3.
- Its planning and test-first skills do the build in step 4.
- Its verification skill backs the step 5 gate.
- Its finishing skill offers "merge locally", "keep as is" and "discard". The plugin's rules override that. Every change ends in step 6's PR. Discarding work needs his explicit yes for that exact action, as with the other destructive actions.
- Where superpowers and this plugin disagree, this plugin wins. The session rules say so in plain terms.

## Always-on modes (decided)

- **ADHD mode (`i-have-adhd`).** Installed by setup from its source, `ayghri/i-have-adhd` on skills.sh (MIT). A plugin SessionStart hook loads it every session. It shapes every reply: next action first, numbered steps, state restated each turn, concrete time estimates, wins made visible. He turns it off for a session with "stop adhd mode". It fits a first-time builder well, since every reply ends in one thing he can do.
- **Ponytail.** On at level full. Claude takes the smallest change that works, reuses what the project already has, and adds no dependency it can avoid. Less code means fewer bugs he can't read. It never cuts testing, security, accessibility or anything he asked for, and it never overrides the step 5 gate.

## Design skills (decided)

- **Every preview** (step 3) is designed with taste, impeccable, better-ui and better-typography.
- **Every change that touches a screen** runs impeccable, better-ui and better-typography again before step 5's test. Each one's checks are run for real, and anything not checked is said plainly (house rule).
- **A new page or a redesign** also runs taste (`design-taste-frontend`).
- **Before designing a new page or flow**, Claude offers Mobbin research (`mobbin-research`) on how top apps do it, if he has a Mobbin account. The skill asks its own questions first.

## House rules (decided)

The owner's own working rules, made general. Loaded every session.

How Claude works with him
1. Push back on his ideas in a line or two when Claude would do it differently, then the call is his.
2. A small ask gets a small answer. No essays.
3. "Undo X" means undo the last change to X, not remove X.
4. Do exactly what he asked. Name related fixes and ask, never bundle them in.
5. Feedback from testers about how something was built to work is his decision, not a bug. Only plain bugs get fixed straight away.

Building
1. A design he approved gets built in full, never sliced into "step 1 of 6".
2. Screens show only what the user needs. No clutter.
3. Database changes go through generated migrations only (see "Backend and database"). Never hand-run SQL against any database.
4. Tests run against a local or test database, never live data.
5. Never commit secrets (.env files, keys).

Skills and writing
1. Use the skills he names, then add others that fit, and say which were added and why, one line each.
2. When he names a review skill, run its checks for real and say which were not run.
3. Anything written for other people to read uses plain sentences and no em dashes.
4. Messages he sends as himself read like a person typed them, not polished.

## Backend and database (decided)

The owner's own rule, made general: every schema change is a generated migration, committed, and applied the same way everywhere. Never deviate, and treat a deviation as a critical error.

**Default.** When his project needs a SQL database and Claude is choosing, it uses Drizzle ORM with drizzle-kit (TypeScript, Postgres). If the project already uses another tool with its own generated migrations (Prisma, Supabase, Rails), the same rules apply through that tool.

**The only way the schema changes (Drizzle)**
1. Edit the schema file.
2. `drizzle-kit generate` writes the migration SQL and its snapshot.
3. `drizzle-kit migrate` applies it to the local database.
4. The schema file and the generated migration files are committed together, in the same PR.
5. The live app runs `drizzle-kit migrate` when it deploys, before the server starts, so production records which migrations it has.

Data changes (backfills, moving values) use `drizzle-kit generate --custom`, through the same pipeline.

**Never**
- `drizzle-kit push` or any `db:push` script.
- Hand-written `.sql` migration files.
- `psql` or raw SQL to change any database, local or live.
- Editing a migration that has merged. Generate a new one.
- A schema change without its generated migration in the same PR.

**Enforced**
- The Bash hook blocks `drizzle-kit push`, `db:push`, and `psql` or other SQL clients running schema or data writes (CREATE, ALTER, DROP, INSERT, UPDATE, DELETE, TRUNCATE).
- The PR hook blocks `gh pr create` when the schema file changed but no new migration is in the diff.
- The GitHub check fails when `drizzle-kit generate` would produce a new migration, which means the schema drifted from its migrations.

**Worktree trap.** `drizzle-kit migrate` only applies migrations newer than the last one it recorded. If two worktrees share one local database, a newer migration from one branch makes the other branch's migration silently skip. Each worktree gets its own local database. (builder's call)

**Other backend practices**
1. Every input from the browser or another service is validated on the server (zod or the framework's own validator). Nothing the browser sends is trusted.
2. Who is allowed to do what is checked on the server, never only by hiding a button.
3. Sign-in and payments use a known provider and its library, never home-made. A payment counts only when the provider's verified webhook says so, not when the browser comes back from checkout.
4. Errors are never swallowed. They are logged, and the user sees a plain message, never a stack trace.
5. Anything that touches money, sign-in or deleting data gets a test.

## Standing habits (decided)

- Stop every server and test browser Claude started, by its own PIDs or ports, before replying. Never `pkill -f`.
- No Claude attribution on commits or PRs (no `Co-Authored-By: Claude`, no "Generated with Claude Code"), even when Claude Code's own reminder asks for it.
- Before any push to an existing PR's branch, check the PR is still OPEN. If it merged, start a new branch off main.
- Every PR branches off main. No stacked PRs.
- **Worktrees.** At session start and after each merge, list worktrees with their size. Offer to remove the ones whose PR merged, explaining in one line that each can take hundreds of MB.

## The call to order (decided)

When he asks for something off the path, Claude replies starting with **"i would never do such a thing"** (lowercase, the owner's voice), then one plain line on why, the right step, and an offer to do it now.

**Hard blocks (PreToolUse hook on Bash).** The hook refuses these and its message tells Claude to answer him with the call to order:
- Committing while on main, or pushing to main in any form.
- Force pushing (`--force`, `-f`, `--force-with-lease`).
- Deleting branches (`git branch -D`, `git push --delete`, `push origin :branch`), except the merge step's own branch deletion.
- `--no-verify`.
- Throwing work away (`git reset --hard`, `git clean -f`, `git checkout -- .`, `git restore .`) without his explicit yes for that exact action.
- `gh pr create` without `--base main`, or whose body lacks the preview, the ACs, the QA steps and the screenshot links.
- `gh pr merge` on a PR whose target is not main, whose GitHub checks are red, or whose body lacks them.
- `git commit` with a `.env` file, a key file or anything that looks like a secret staged.

**Soft rules (loaded every session).** Requests no hook can see, refused the same way: "skip the preview", "just build it", "skip testing", "just say it works", "no screenshots", "open the PR now, test later", "merge without checking".

## Calls made (from the builder check, correctable)

- **Worktrees.** One task at a time works in his project folder on a branch. Claude makes a worktree only when he starts a second task while a PR is still open. Those are the leftovers the cleanup targets.
- **Destructive actions.** The hook answers with Claude Code's "ask" decision, so he gets a real approval prompt, and Claude explains it in plain words just before. Claude cannot approve its own request.
- **Going live is out of scope.** The loop ends at the merge. If his host deploys main by itself, the PR body says "merging this puts it live".
- **Pinned tools.** Setup pins `@playwright/cli`, the skills and the plugin's own dependencies to known versions, since nobody maintains this after handover.

## Left to the builder

- Plugin file layout and names, exact hook patterns, whether setup is a command or a skill.
- The phone-app testing tool.
- The default `/code-review` level.
- Screenshot sizes for phone apps.
- One runnable self-check per script (guard patterns, screenshot upload guards).
- A plain-words README for him: the two install commands and "run setup".

## Answered by the owner

1. **His project is not settled yet.** Build all three testing paths (website, phone app, no screen). Setup asks him which applies, and can create a new project and its GitHub repo when there is none. Simulators (Xcode, Android Studio) install only if he picks a phone app.
2. **Mac, Claude Code in VS Code.** Hooks and scripts target macOS (bash, Homebrew). The README is written for the VS Code extension. Anything that needs him at the keyboard (Homebrew's password, `gh auth login`, the Xcode licence) is handed to him as one command to paste into VS Code's terminal, with what to expect on screen.
3. **The plugin repo lives on his GitHub account.** Handover is the builder's call. Suggested path: he installs the plugin from a local folder, and setup creates `elros` on his GitHub, pushes it, and re-points his install at that repo.
