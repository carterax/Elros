# Step 7: build the landing page through the loop

This is a normal loop task (session rules, "The loop"), with these specifics.

## Start

- Fresh branch off `origin/main`, for example `site/landing`.
- Agree the ACs with them, for example: "on a phone, the page shows the one-liner and the waitlist form without scrolling", "entering an email and pressing Join shows the thank-you message", "the same email twice still says thanks and is stored once", "a bad email shows Enter a valid email".
- The waitlist question comes from the brief (for example "what would you use it for?"). Agree its wording.
- The picked variant with its images is the approved preview: `node "<Plugin folder>/scripts/stage.mjs" acs-agreed`, then `stage.mjs preview-approved`. Keep a screenshot of it for the PR.

## Build

1. Copy `<Plugin folder>/templates/site` to `site/`. In `site/wrangler.toml` set `name` to the company slug, lowercase with dashes (wrangler refuses anything else), in both places it appears.
2. The picked variant becomes `site/public/index.html`, with its images and logo files copied into `site/public/`. Paste in `site/waitlist-form.html` where the signup belongs, styled to `DESIGN.md`, and replace its three placeholders.
3. Copy `brand/DESIGN.md` to `DESIGN.md` at the repo root, and `brand/logo/` to `logo/`. These go in this PR; the rest of `brand/` stays out.
4. In `site/`: `npm install`, then `npm run db:generate` (writes `site/migrations/`), then `npx wrangler d1 migrations apply DB --local`. Commit `site/package-lock.json` too; the deploy runs `npm ci`, which needs it.
5. Wrangler needs Node 22.12 or newer. Check `node --version` first.
6. Copy `<Plugin folder>/templates/site-deploy.yml` to `.github/workflows/deploy.yml`.

## Test

Start `npx wrangler pages dev` in `site/` with Cloudflare's Turnstile test keys in `site/.dev.vars` (`TURNSTILE_SECRET=1x0000000000000000000000000000000AA`, site key `1x00000000000000000000AA` in the form while testing; `.dev.vars` is never committed). Test every AC with playwright-cli at 390px and at desktop width, including a real signup and a repeat. Keep the test site key until the Cloudflare section below makes the real one, then swap it in before the PR. Stop the server.

## Cloudflare, once

Offer to do all of this in Claude in Chrome, on their yes for each, with screenshots before and after:
- a Cloudflare account (they sign up and type their own password)
- a D1 database named `<name>-waitlist`; put its id in `site/wrangler.toml`
- a Pages project named after the company, with no Git connection (the deploy workflow publishes it)
- a Turnstile widget for their domain; the site key goes in the form, the secret goes in the Pages project as the secret `TURNSTILE_SECRET`
- an API token that can edit D1 and Pages; store it with `gh secret set CLOUDFLARE_API_TOKEN` and the account id with `gh secret set CLOUDFLARE_ACCOUNT_ID`, so it never appears in chat
- the domain, through Cloudflare Registrar: state the price first and get their yes; they type their card details. Then add it to the Pages project as a custom domain.

## PR and merge

The PR body follows the template, and says "merging this puts it live". Offer the review loop. After they say yes and it merges, the deploy workflow applies the migration to the live database and publishes the page. Watch that run (`gh run watch`), then open the live domain, make one real signup with them, and confirm the thank-you shows.

Kickoff is done. Tell them in two lines what they now have, and that the next step is building the product itself.
