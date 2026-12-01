---
name: setup
description: Use when they say "setup", "run setup", "get started", "install", or when the session status says setup is not finished. Installs and checks everything the elros loop needs, once per computer, plus once per project.
---

# Setup

Get their computer and project ready for the loop.

First, ask once: "have you built software before, or is this your first time?" Save the answer with Claude Code's memory as "elros: new to code" or "elros: has built software before", and match it from here on, as the session rules' Tone section says. If they've built software before, keep the steps below short and skip the explanations.

- Check each item first and skip what's already done. Say in one line what you found.
- Anything that needs their Mac password or a login goes to them as ONE line to paste into VS Code's terminal (menu Terminal, then New Terminal), with what they'll see. Wait for them to say it's done, then check again.
- One item at a time. Say what each one is for in a single line.

`<Plugin folder>` is the absolute path given as "Plugin folder:" in this session's context.

## Once per computer

1. **Apple's command line tools.** Check `xcode-select -p`. If missing, hand them `xcode-select --install` and say a window pops up; they click Install and wait a few minutes.
2. **Homebrew** (installs the other tools). Check `command -v brew`. If missing, hand them the install line from https://brew.sh. Warn them: it asks for their Mac password, and nothing shows on screen while they type it. That's normal.
3. **Base tools.** `brew install git node gh`. Check with `git --version`, `node --version` (22.12 or newer, which Cloudflare's tools need; `brew upgrade node` if older) and `gh --version`.
4. **GitHub login.** Check `gh auth status`. If logged out, hand them `gh auth login --web -h github.com -p https`. They copy the code it shows, press Enter, and finish in the browser.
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
   - If the `claude` command isn't found, hand them these to type into the Claude chat instead, one at a time: `/plugin marketplace add DietrichGebert/ponytail`, `/plugin install ponytail@ponytail`, `/plugin marketplace add pbakaus/impeccable`, `/plugin install impeccable@impeccable`, `/plugin install superpowers@claude-plugins-official`.
   - Tell them the plugins switch on in the next session.
7. **Skills.**
   - `npx -y skills@1.9.1 add Leonxlnx/taste-skill -g -a claude-code -s design-taste-frontend -y`
   - `npx -y skills@1.9.1 add jakubkrehel/skills -g -a claude-code -s better-ui better-typography -y`
   - `npx -y skills@1.9.1 add ayghri/i-have-adhd -g -a claude-code -s i-have-adhd -y` (ADHD mode, on every session from the next one; "stop adhd mode" turns it off for a session)
   - `npx -y skills@1.9.1 add mattpocock/skills -g -a claude-code -s grilling grill-me -y` (questions every new idea before it's built; "grill me" runs it any time)
8. **Mobbin** (examples of how top apps design screens). Ask whether they have a Mobbin account. Only if yes: `claude mcp add --transport http --scope user mobbin https://api.mobbin.com/mcp`, and tell them they'll sign in the first time it's used. If no, skip it and say it can be added later.
9. **Fewer approval prompts.** `node "<Plugin folder>/scripts/allowlist.mjs" "<Plugin folder>"`. Tell them in one line it lets the routine commands run without asking them; anything risky still asks or gets refused.

## Once per project

10. **What and where.** Ask in plain words: is it a website, a phone app, or something with no screen? Does it exist yet, and where?
    - First ask whether this is a new company. If yes, a working name is fine for now; kickoff picks the real one and renames the GitHub repo.
    - **New project.** Agree a short name. Make the folder, then:
      - `git init -b main`
      - copy `<Plugin folder>/templates/gitignore` to `.gitignore`
      - for a website or a JavaScript phone app (Expo, React Native), copy `<Plugin folder>/templates/pr-checks.yml` to `.github/workflows/checks.yml`. For anything else, say plainly that GitHub won't run automatic checks yet.
      - if there's a `package.json` whose test script is npm's placeholder ("no test specified"), remove that script, so GitHub's check doesn't fail on it
      - make the first commit on main (the one time that's allowed: the repo has no commits yet)
      - `gh repo create <name> --private --source . --push`
      - if it's a new company, offer kickoff next: "next is kickoff: we turn your idea into a brief, a name, a brand and a live landing page". It runs from the `kickoff` skill.
    - **Existing project.** Add the `.gitignore` lines and the workflow through the normal loop: a branch called `setup/elros`, `stage.mjs acs-agreed`, then `stage.mjs tested --no-preview "setup files"`, then a PR to main.
    - **Phone app.** Also offer:
      - Xcode, from the App Store. It's a large download, so suggest leaving it running.
      - Maestro, which taps through the app to test it. They paste `curl -Ls "https://get.maestro.mobile.dev" | bash` themselves.
      - Android Studio later, if they want Android.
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

## Finish

12. Say: "you're set, tell me what you want to build". In one more line, mention that connectors, Apify and Claude in Chrome get added the first time a task needs them.
