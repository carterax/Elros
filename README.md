# elros

<img src=".claude-plugin/icon.png" alt="" width="96" height="96">

**Ship like a senior engineering team, without ever having been on one.**

elros is a Claude Code plugin for founders building their own product. It gives Claude the process strong engineering teams ship with, and makes it the only way changes get made.

Every change goes the same way. You and Claude agree what done means. You see a preview and approve it. Claude builds it, tests every case itself, and opens a pull request with screenshots as proof. It offers a review, and nothing is merged into your project until you say yes.

Ask for a shortcut like "just push it" or "skip the tests", and Claude answers "i would never do such a thing" and shows you the right way instead. Hooks enforce that, so it isn't advice Claude can be talked out of.

You don't need to know git, GitHub or the terminal. Setup asks how much you've built before, installs everything, and explains as much as you need. If you already code, Claude talks to you like an engineer on the team.

## What you need

- A Mac. The hooks and setup steps are written for macOS.
- VS Code with the Claude Code extension.
- A paid Claude plan.
- A GitHub account. A free one works.

## Install

1. In the Claude Code chat in VS Code, type these two lines, one at a time.

   ```
   /plugin marketplace add carterax/elros
   /plugin install elros@elros
   ```

   If Claude says it doesn't know `/plugin`, open VS Code's terminal (menu **Terminal**, then **New Terminal**) and paste this instead.

   ```
   curl -fsSL https://claude.ai/install.sh | bash && "$HOME/.local/bin/claude" plugin marketplace add carterax/elros && "$HOME/.local/bin/claude" plugin install elros@elros
   ```

2. Close the Claude chat and open a new one.
3. Type **run setup**.

Setup installs everything else and walks you through the few things only you can do, like logging in to GitHub. It takes about 20 minutes. See [What setup installs](#what-setup-installs) for the full list.

## Using it

- Say what you want in plain words, like "add a contact page" or "the sign-up button is broken".
- Each new chat opens with where things stand and the one next step.
- When Claude asks "want a review loop?", it's offering an extra check for bugs. It uses some of your Claude plan, so say yes for anything big.
- Nothing is merged into your project until you say yes.

### Good to know

- **"i would never do such a thing"** means you asked for a shortcut. Claude offers the right way next. Say yes to that.
- **Approval prompts.** If Claude Code asks you to approve something that throws away work, only say yes if you asked for that.
- **ADHD mode** is on in every chat, so replies lead with what to do next. Type "stop adhd mode" to turn it off for that chat.
- **Passwords and card details** are never typed by Claude. You type those yourself.
- **Clicking around websites.** Anything done by hand outside the code (Cloudflare or DNS settings, dashboards, online forms, App Store or Play Store submission), Claude offers to do for you in your browser with Claude in Chrome. If you haven't connected it yet, Claude walks you through it once.

## Kickoff

Starting a new company? Say so (or say yes when setup asks), and Claude runs kickoff before anything else. It ends with four things: a company brief, a name you checked, a brand written down as `DESIGN.md`, and a landing page live on your own domain with a working waitlist.

1. **Brief.** Claude grills the idea, a round of questions at a time, until who it's for, the problem, the promise and how it makes money are clear.
2. **Name.** Proposals, then checks on each: is the domain free, are the Instagram, X and TikTok handles free, and a quick trademark search (not legal advice).
3. **Taste library.** You bring sites you love with a one-line reaction each. Claude adds suggestions from Awwwards, Dribbble, Pinterest and Mobbin, and keeps only the ones you like. They go into a small gallery app on your computer.
4. **Directions.** Claude turns your library into 5 to 8 distinct looks, each with colours, type and a brief. You keep 3 to 5.
5. **Variants.** One landing page per look, you pick a look, then ten variations of it. You pick one, or mix parts of several.
6. **Brand.** A logo Claude draws, images from fal.ai, and `DESIGN.md`, which every later screen follows.
7. **Landing page.** Built through the normal loop, hosted on Cloudflare, with a waitlist that stops bots. Merging puts it live.

**Accounts and costs.** GitHub (free), Cloudflare (free plan, commercial use allowed), fal.ai (pay per image, roughly $2 to $5 for a whole kickoff) and a domain (roughly $10 to $15 a year). Claude states the cost and waits for your yes before anything is spent.

**Your brand folder stays private.** Kickoff works in a `brand/` folder that is never committed, because it holds your business plan and screenshots of other people's sites. It lives only on your computer, so keep a backup. The gallery app shows reference screenshots through thum.io when you didn't add your own.

## How every change is made

Every change goes through the same eight steps. Claude records which step each branch is on, and the plugin's hooks refuse to skip ahead.

1. **Agree what done means.** For anything new, Claude first grills you on the idea, a round of questions at a time, each with its recommended answer, until you both know what to build and why. Then it writes 2 to 5 plain checks with you, like "on the sign-up page, entering an email shows the welcome screen". Then it starts a fresh branch off `main`.
2. **Suggest skills.** Claude may suggest up to two well-known skills from [skills.sh](https://skills.sh) for the task. It installs them only on your yes.
3. **Preview.** You see a clickable mockup (or a worked example for something with no screen) and change it until you're happy. Only your yes starts the build.
4. **Build.** Claude builds all of the approved preview.
5. **Test.** Claude tests every check itself, in a real browser, the iOS Simulator or by running the code. It never says "done" or "works" until every check passes.
6. **Open a pull request.** The change goes up on GitHub with what changed, the preview, each check ticked, steps to try it, and screenshots.
7. **Review loop.** Claude offers extra bug-hunting passes and runs them only on your yes.
8. **Merge.** Only on your yes, only when GitHub's checks are green, as a squash merge into `main`.

If something breaks after a merge, Claude undoes that merge through the same loop, then starts the real fix as a new task.

## What the guard blocks

A hook checks every shell command Claude runs before it runs.

**Refused outright**

- committing on `main` or pushing to `main`
- force pushing, and deleting branches on GitHub
- skipping checks with `--no-verify`
- committing or pushing anything that looks like a secret (`.env` files, key files, API keys and tokens)
- a pull request that doesn't target `main`, or whose description is missing the preview, the ticked checks, the steps or the screenshots
- a pull request opened before testing is done
- a merge that isn't a squash, bypasses checks, has failing or pending checks, or comes before the review loop was offered
- deleting the project on GitHub, removing the protection on `main`, or merging and moving branches through GitHub's API
- a database schema change without its generated migration, `drizzle-kit push`, and hand-run SQL that changes a database
- changing the live Cloudflare database or publishing the site by hand (`wrangler d1 migrations apply --remote`, `wrangler pages deploy`, `wrangler d1 execute` with a write). Both happen only through the deploy that runs when a PR merges

**Asks you first**

- anything that throws away unsaved work (`git reset --hard`, `git clean -f`, `git checkout -- .`, `git restore`, `git stash drop`)
- deleting a branch on your computer

If the guard can't check a command (it crashed, timed out, or setup isn't finished), it refuses or asks. It never lets the command through unchecked.

## Skills

### Required

Setup installs all of these. The loop calls on them at fixed steps, so leaving one out breaks a step.

| Skill or plugin | What it does for you | From |
| --- | --- | --- |
| superpowers (plugin) | agrees the checks with you, shows the preview, plans and builds test-first, and verifies before anything is called done | [anthropics/claude-plugins-official](https://github.com/anthropics/claude-plugins-official) |
| impeccable (plugin) | designs and reviews every preview and every screen change | [pbakaus/impeccable](https://github.com/pbakaus/impeccable) |
| design-taste-frontend | keeps previews, new pages and redesigns from looking like a template | [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) |
| better-ui | polishes corners, shadows, icons and alignment on every screen change | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) |
| better-typography | sets text sizes, spacing and line breaks on every screen change | [jakubkrehel/skills](https://github.com/jakubkrehel/skills) |
| ponytail (plugin) | keeps each change as small as it can be, so there's less to break | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) |
| i-have-adhd | makes every reply lead with the next thing to do ("stop adhd mode" turns it off for a chat) | [ayghri/i-have-adhd](https://github.com/ayghri/i-have-adhd) |
| grilling and grill-me | question every new idea before it's built, a round at a time, with a recommended answer on each. Say "grill me" whenever you want an idea pushed on | [mattpocock/skills](https://github.com/mattpocock/skills) |
| playwright-cli | lets Claude click through your website in a real browser to test it | [@playwright/cli](https://www.npmjs.com/package/@playwright/cli) |

If superpowers, impeccable, ponytail, i-have-adhd or playwright-cli is missing, every new chat says setup isn't finished. The three design skills aren't checked that way, but every preview and screen change uses them.

### Not required

Nothing breaks without these. They're offered when a task can use them.

| Skill or tool | When it comes up |
| --- | --- |
| mobbin-research | ships with elros. Before a new page or flow, Claude offers research on how top apps design it. It needs a [Mobbin](https://mobbin.com) account, so setup adds the Mobbin connector only if you have one. |
| skills from [skills.sh](https://skills.sh) | at the start of a task Claude may suggest up to two that fit it. Only skills with 1,000+ installs from known makers, and only installed on your yes. |
| connectors (Apify, Linear and others) and Claude in Chrome | added the first time a task needs one, like pulling data from websites or changing something in an online tool. Claude says why first and walks you through it. |

## What setup installs

**Once per computer**

- Apple's command line tools, Homebrew, then `git`, `node` and `gh` through Homebrew
- a GitHub login through `gh auth login`
- the [required skills and plugins](#required), including playwright-cli and its browser
- the Mobbin connector, only if you have a Mobbin account
- an allowlist in `~/.claude/settings.json` so routine commands don't ask for approval each time (see below)

**Once per project**

- a `.gitignore` that keeps `.env` files and keys out of git
- a GitHub Actions check that builds and tests every pull request (websites and JavaScript phone apps)
- branch protection on `main`, so nothing reaches it without a pull request, not even from GitHub's website

### About the allowlist

Setup adds `Bash(git *)`, `Bash(gh *)`, `Bash(npm *)`, `Bash(npx *)`, `Bash(node *)`, `Bash(playwright-cli *)` and the plugin's own scripts to your Claude Code allowlist. That means Claude runs those commands without asking you. The guard above still checks every one of them. Your old settings are backed up once to `~/.claude/settings.json.bak-elros`.

## Limits

- **It only sees Claude.** The hooks check commands Claude runs. Clicks on GitHub's website are stopped only by branch protection.
- **Private repos on a free GitHub plan** can't turn on branch protection. Setup says so plainly, and then the hook is the only guard. A public repo or a paid plan fixes that.
- **It isn't tamper-proof.** You can turn the plugin off at any time. It's there to keep the safe way the easy way, not to lock you in.
- **macOS only** for now.

## Uninstall

In the Claude Code chat, type these, one at a time.

```
/plugin uninstall elros@elros
/plugin marketplace remove elros
```

To undo the allowlist, copy `~/.claude/settings.json.bak-elros` back over `~/.claude/settings.json`.

## For developers

The plugin is plain Node (20 or newer) with no dependencies.

```
npm test
```

| Path | What it is |
| --- | --- |
| `.claude-plugin/` | plugin and marketplace manifests |
| `hooks/` | the SessionStart hook (rules, ADHD mode, status of open work) and the PreToolUse guard on Bash |
| `lib/` | the guard's rule table, shell parser, per-branch stages, secret, PR body and migration checks |
| `rules/` | the session rules Claude follows, loaded at every session start |
| `skills/` | `setup`, `kickoff` (one file per step in `skills/kickoff/steps/`), and `mobbin-research` for researching how top apps design a screen |
| `scripts/` | the stage command, the screenshot uploader, worktree listing, the allowlist writer and the brand data check |
| `templates/` | the `.gitignore`, the GitHub check and the pull request body setup and the loop use |
| `templates/variation-app/` | the kickoff gallery: references and design directions with their variants side by side (Vite) |
| `templates/site/`, `templates/site-deploy.yml` | the landing page starter: waitlist on Cloudflare D1 with Turnstile, generated migrations, and the deploy that runs on merge |
| `test/` | one test file per piece, run with `node --test` |

The design and the reasons behind each rule are in [docs/design.md](docs/design.md).
