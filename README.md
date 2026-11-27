# by-the-book

This makes Claude Code build things for you the safe way, every time.

You say what you want. Claude agrees with you what "done" looks like, shows you a quick preview, builds it, tests it, and puts it up for review on GitHub with screenshots. It only goes live in your project when you say yes.

If you ask for a shortcut that could break things, Claude will say "i would never do such a thing" and show you the right way instead. That's on purpose.

## Install (once)

You need VS Code with the Claude Code extension, and a paid Claude plan.

1. Unzip the `by-the-book` folder you were sent into your **Documents** folder.
2. In the Claude Code chat in VS Code, type these two lines, one at a time:

   ```
   /plugin marketplace add ~/Documents/by-the-book
   /plugin install by-the-book@by-the-book
   ```

   If Claude says it doesn't know `/plugin`, open VS Code's terminal (menu **Terminal**, then **New Terminal**) and paste this instead:

   ```
   curl -fsSL https://claude.ai/install.sh | bash && "$HOME/.local/bin/claude" plugin marketplace add ~/Documents/by-the-book && "$HOME/.local/bin/claude" plugin install by-the-book@by-the-book
   ```

3. Close the Claude chat and open a new one.
4. Type: **run setup**

Setup installs everything else and walks you through the two or three things only you can do, like logging in to GitHub. It takes about 20 minutes.

## Using it

- Just say what you want, in your own words: "add a contact page", "the sign-up button is broken".
- Each time you open a new chat, Claude tells you where things stand and the one next step.
- When Claude asks "want a review loop?", it's offering an extra check for bugs. It uses some of your Claude plan. Say yes for anything big.
- Nothing is merged into your project until you say yes.

## Good to know

- **"i would never do such a thing"** means you asked for a shortcut. Claude will offer the right way. Say yes to that.
- **Approval prompts.** If Claude Code asks you to approve something that throws away work, only say yes if you asked for that.
- **ADHD mode** is on in every chat, so replies lead with what to do next. Type "stop adhd mode" to turn it off for that chat.
- **Passwords and card details** are never typed by Claude. You type those yourself.
