---
name: setup
description: Use when he says "setup", "run setup", "get started", "install", or when the session status says setup is not finished. Installs and checks everything the by-the-book loop needs, once per computer, plus once per project.
---

# Setup

Get his computer and project ready for the loop. He has never written code, so:
- Check each item first and skip what's already done. Say in one line what you found.
- Anything that needs his Mac password or a login goes to him as ONE line to paste into VS Code's terminal (menu Terminal, then New Terminal), with what he'll see. Wait for him to say it's done, then check again.
- Plain words. One item at a time. Say what each one is for in a single line.

`<Plugin folder>` is the absolute path given as "Plugin folder:" in this session's context.

## Once per computer

1. **Apple's command line tools.** Check `xcode-select -p`. If missing, hand him `xcode-select --install` and say a window pops up; he clicks Install and waits a few minutes.
2. **Homebrew** (installs the other tools). Check `command -v brew`. If missing, hand him the install line from https://brew.sh. Warn him: it asks for his Mac password, and nothing shows on screen while he types it. That's normal.
3. **Base tools.** `brew install git node gh`. Check with `git --version`, `node --version` (20 or newer) and `gh --version`.
4. **GitHub login.** Check `gh auth status`. If logged out, hand him `gh auth login --web -h github.com -p https`. He copies the code it shows, presses Enter, and finishes in the browser.
5. **Playwright** (lets you test websites like a person would).
   - `npm i -g @playwright/cli@0.1.25`
   - `playwright-cli install-browser chromium`
   - `playwright-cli install --skills -g`
   - Check with `playwright-cli --version`.
6. **Plugins.**
   - `claude plugin marketplace list`. If `claude-plugins-official` is missing: `claude plugin marketplace add anthropics/claude-plugins-official`.
   - `claude plugin install superpowers@claude-plugins-official`
   - `claude plugin marketplace add DietrichGebert/ponytail && claude plugin install ponytail@ponytail`
   - `claude plugin marketplace add pbakaus/impeccable && claude plugin install impeccable@impeccable`
   - If the `claude` command isn't found, hand him these to type into the Claude chat instead, one at a time: `/plugin marketplace add DietrichGebert/ponytail`, `/plugin install ponytail@ponytail`, `/plugin marketplace add pbakaus/impeccable`, `/plugin install impeccable@impeccable`, `/plugin install superpowers@claude-plugins-official`.
   - Tell him the plugins switch on in the next session.
7. **Skills.**
   - `npx -y skills@1.9.1 add Leonxlnx/taste-skill -g -a claude-code -s design-taste-frontend -y`
   - `npx -y skills@1.9.1 add jakubkrehel/skills -g -a claude-code -s better-ui better-typography -y`
   - `npx -y skills@1.9.1 add ayghri/i-have-adhd -g -a claude-code -s i-have-adhd -y` (ADHD mode, on every session from the next one; "stop adhd mode" turns it off for a session)
8. **Mobbin** (examples of how top apps design screens). Ask whether he has a Mobbin account. Only if yes: `claude mcp add --transport http --scope user mobbin https://api.mobbin.com/mcp`, and tell him he'll sign in the first time it's used. If no, skip it and say it can be added later.
9. **Fewer approval prompts.** `node "<Plugin folder>/scripts/allowlist.mjs" "<Plugin folder>"`. Tell him in one line it lets the routine commands run without asking him; anything risky still asks or gets refused.

## Once per project

10. **What and where.** Ask in plain words: is it a website, a phone app, or something with no screen? Does it exist yet, and where?
    - **New project.** Agree a short name. Make the folder, then:
      - `git init -b main`
      - copy `<Plugin folder>/templates/gitignore` to `.gitignore`
      - for a website or a JavaScript phone app (Expo, React Native), copy `<Plugin folder>/templates/pr-checks.yml` to `.github/workflows/checks.yml`. For anything else, say plainly that GitHub won't run automatic checks yet.
      - if there's a `package.json` whose test script is npm's placeholder ("no test specified"), remove that script, so GitHub's check doesn't fail on it
      - make the first commit on main (the one time that's allowed: the repo has no commits yet)
      - `gh repo create <name> --private --source . --push`
    - **Existing project.** Add the `.gitignore` lines and the workflow through the normal loop: a branch called `setup/by-the-book`, `stage.mjs acs-agreed`, then `stage.mjs tested --no-preview "setup files"`, then a PR to main.
    - **Phone app.** Also offer:
      - Xcode, from the App Store. It's a large download, so suggest leaving it running.
      - Maestro, which taps through the app to test it. He pastes `curl -Ls "https://get.maestro.mobile.dev" | bash` himself.
      - Android Studio later, if he wants Android.
11. **Protect main** (so nothing reaches it without a PR, not even from the website). Run `gh api -X PUT repos/<owner>/<repo>/branches/main/protection --input -` with this body:

    ```json
    {
      "required_status_checks": { "strict": true, "contexts": ["check"] },
      "enforce_admins": true,
      "required_pull_request_reviews": { "required_approving_review_count": 0 },
      "restrictions": null,
      "allow_force_pushes": false,
      "allow_deletions": false
    }
    ```

    Without the checks workflow, send `"required_status_checks": null`. A 403 that mentions upgrading means a private repo on a free GitHub plan. Say plainly that GitHub can't protect main on that plan, so the plugin's guard is the only thing stopping a push to main. Offer to make the repo public, or to keep it as it is.

## Once, the first time

12. **Put the plugin on his GitHub**, so it's his and not on someone else's account.
    - Find the folder he installed from: `claude plugin marketplace list` shows the by-the-book source path, usually `~/Documents/by-the-book`. Use that folder, not the Plugin folder (Claude Code runs a copy).
    - `gh repo create by-the-book --public --source "<that folder>" --push`
    - `claude plugin marketplace remove by-the-book`
    - `claude plugin marketplace add <his GitHub login>/by-the-book`
    - `claude plugin install by-the-book@by-the-book`
    - Skip this if the plugin is already installed from GitHub (`claude plugin marketplace list` shows a GitHub source for by-the-book).

## Finish

13. Say: "you're set, tell me what you want to build". In one more line, mention that connectors, Apify and Claude in Chrome get added the first time a task needs them.
