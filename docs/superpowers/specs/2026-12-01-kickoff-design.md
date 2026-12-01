# elros kickoff design

Date 2026-12-01. Owner-approved scope, approach A.

## Why

elros today starts once a project exists. The owner wants it to be what they would need on day one of a new company. When they started IJE they had no design background. They built a taste library of sites they loved, turned it into design directions, generated many variations, picked one, and ended with a brand and a site. That process, plus what the first video below teaches, is what kickoff hands to the next founder.

Sources the process is drawn from:
- The owner's own IJE files. `~/Desktop/ije/Website inspiration/websites.txt` (references with one-line reactions, grouped), `~/Desktop/ije/inspiration-app/` (the variation web app: a Vite gallery of references and design systems with rendered variants), and `~/Desktop/ije/Website inspiration/design-prompts.md` (the prompt structure and the variant rules).
- "Turn Claude Into A Design GENIUS In 3 Simple Steps" (Chase AI, youtube 7FU98O0JLHs), known only through a third-party summary. Taste library, add tools, build in rounds (5 styles wide, then 3 within the winner, then hero imagery, then fine-tuning).
- "NO MORE AI SLOP, Claude Design Full Tutorial" (Sergei Chyrkov, youtube T96O8dTzi2Q). Not readable from here. Standalone Claude Design (claude.ai/design) closes on 14 December 2026 and now lives inside Claude as Design and Design System artifacts, so kickoff does not depend on the standalone product.

## Success

A founder with an idea and no company finishes kickoff with:
1. A company brief: who it's for, the problem, the promise, the name, the one-liner.
2. A name they checked: domain free, main social handles free, no obvious trademark clash.
3. A brand: logo mark, colours, type, voice, written down as `DESIGN.md` in their repo.
4. A landing page live on their own domain, built from the variant they picked, with a working waitlist.

## Who it's for

Founders starting a company, at any level. Some have never written code. The session rules already match tone to experience (setup asks).

## Goals

1. One entry point. A founder says "I'm starting a company" (or picks it in setup) and kickoff runs in order.
2. The founder's taste drives the look. Claude fills gaps; it never replaces their references with its own.
3. Every step resumes in a new chat where the last one stopped. Brand work runs over days.
4. Nothing is spent without a stated cost and a yes (fal.ai images, domain, plan usage for big variant runs).
5. The landing page goes through the normal elros loop, so it gets ACs, tests, a PR with proof, and a squash merge. Merging puts it live.
6. Anything done by hand outside the code is offered through Claude in Chrome (see Standing rule).

## Non-goals

- Counsel (reading prod and feedback to advise the founder and suggest what to build). Project 2, designed separately.
- Launch marketing (first posts, ads, referral loop, app store listing, the company's own marketing skills). Project 3, designed separately.
- Building the product itself. Kickoff ends at the landing page; the product starts in the normal loop.
- Legal advice. The trademark check is a quick search, said as such.

## Anti-goals

- Generic AI-looking output. The whole point of the taste library and the variant rounds is to avoid it.
- A founder handed manual steps for something Claude could do in their browser.
- Money or plan usage spent without asking.
- Steps that can't be redone. "Redo the naming" must work without starting over.

## Approaches considered

- **A. One `kickoff` skill with step files (picked by the owner).** `skills/kickoff/SKILL.md` is the entry and the order; each step is its own file the skill reads only when it gets there. One entry keeps the order; step files keep context small; any step can be rerun by name.
- **B. Six small skills chained by the session rules.** Each step standalone and listable alone, but the order lives in `rules/core.md`, which is near Claude Code's 10,000-character limit per hook, and six skills compete for auto-invocation, so steps get skipped.
- **C. A separate kickoff plugin.** Two installs and a duplicated guard and stage store. Dropped.

## The steps (decided)

Kickoff lives in one company repo. Setup's "new project" path makes the folder and repo as today, then offers kickoff. All kickoff files go in `brand/` in that repo.

### 1. Brief
- Grill the idea with the `grilling` skill, a round of numbered questions at a time with Claude's recommended answer on each. The design tree covers at least: who it's for, the problem in their words, what they use today, why now, the promise, how it makes money, the first 100 customers.
- Output `brand/brief.md`. The founder approves it.

### 2. Name
- If they have a name, check it. If not, propose 10 that fit the brief, the founder keeps 3 to 5, then check those.
- Checks per name: domain availability for the .com and the country's domain (RDAP or the registrar), Instagram, X and TikTok handles (public profile pages), and a quick trademark search (USPTO and WIPO Global Brand Database). Said plainly as a search, not legal advice.
- Output `brand/name.md` with the pick and the check results. One-line positioning goes into the brief.

### 3. Taste library
- The founder brings references: links with a one-line reaction each (the `websites.txt` habit) and screenshots into `brand/references/`. "Love", "steal this section", "wtf" are all valid notes.
- Claude fills gaps from Awwwards, Dribbble and Pinterest (public pages through playwright-cli, or Claude in Chrome when it needs their login), and Mobbin through `mobbin-research` if they have an account. The founder reacts to each suggestion; only kept ones go in.
- Claude groups references into categories, each with a description and vocabulary, and writes for each reference a description, tags, a brief (CONCEPT, LAYOUT, TYPOGRAPHY, COLOR, IMAGERY, MOTION, SECTIONS) and an image prompt. This is the shape of the IJE app's `data.js`.

### 4. The variation app
- elros ships the IJE inspiration app as a clean template at `templates/variation-app/`, with every IJE reference, system and copy removed. Kickoff copies it to `brand/variation-app/` and fills its data from step 3 and 5.
- Two pages, as in IJE. References (the taste library as a browsable gallery, by category) and Directions (each design direction with palette swatches, vocabulary, its brief, its image prompt, and its rendered variants side by side).
- It runs locally (`npm run dev`). Claude opens it for the founder and stops the server when done. Publishing it is optional.

### 5. Directions
- From the library Claude proposes 5 to 8 design directions. Each has a name, palette hexes, vocabulary, reasoning that names which references it came from, type choices, a brief and an image prompt (the IJE `SYSTEMS` shape). The founder keeps 3 to 5.

### 6. Variants, in rounds
Every prompt has four parts, the IJE structure: Aesthetic, Reference (match feel, not content), Intent (why it should feel that way, tied to the brief), Guardrails (always and never lists, including the model's own tells, like purple gradients and Inter).
- **Round 1, wide.** One landing page per kept direction, so 3 to 5 pages, built with `design-taste-frontend` and `impeccable`. The founder picks one direction.
- **Round 2, narrow.** 10 variants of the picked direction, 5 with the taste skill and 5 with impeccable. Each varies one axis: hero composition, section order, type hierarchy, image slot density, one wildcard. No two share a hero layout. The founder picks one, or parts of several to remix.
- **Image slots.** No faked imagery in variants. Each slot is labelled with its aspect ratio and carries a ready-to-run fal.ai prompt in an HTML comment.
- Before each round Claude says roughly how long it takes and that it uses some of their plan, and waits for a yes.

### 7. Brand
- **Logo.** Claude draws the mark as SVG from the brief and the picked direction, renders PNGs (icon, favicon, social preview), and checks it reads at 16 and 32 px. Two or three options; the founder picks.
- **Imagery.** fal.ai fills the picked variant's image slots, 2 to 4 options per slot. Before every batch Claude states the estimated cost and waits for a yes, then says what it spent. `FAL_KEY` lives in the shell environment or `.env`, never in the repo.
- **DESIGN.md.** Written from the finished variant, not from intentions (impeccable's document mode): colours, type, spacing, corners, components, motion, voice, the never list. From here on every preview and screen change in the loop follows it. Optionally also published as a Claude Design System artifact so it works in claude.ai.

### 8. Landing page, live
- Runs as a normal loop task on a fresh branch: ACs agreed, the picked variant with its filled images is the approved preview (`preview-approved`), build, test every AC at 390px and desktop, PR with proof, review offer, squash merge.
- **Stack.** Static HTML and CSS from the variant in `site/`, hosted on Cloudflare Pages and deployed by the GitHub Action below, so merging to main deploys it (the PR says "merging this puts it live"). Cloudflare's free plan allows commercial use.
- **Waitlist.** A Cloudflare Pages Function saves signups to Cloudflare D1. Fields: email (unique), one optional question from the brief (for example "what would you use it for?"), source (utm), created time. Server-side validation, Turnstile against bots, a plain thank-you state, no confirmation email in this version. Schema and migrations through drizzle-kit (sqlite dialect), applied with `wrangler d1 migrations apply`, under the same generated-migrations rule as everything else.
- **Domain.** Bought through Cloudflare Registrar, done in Chrome on the founder's yes; the founder types card details. DNS pointed at Pages.
- Accounts the founder needs: GitHub (free), Cloudflare (free), fal.ai (pay per image, roughly $2 to $5 for a full kickoff), a domain (roughly $10 to $15 a year).

## Repo layout and what's committed (builder check, Claude's call)

- **`brand/` is never committed.** The setup `.gitignore` template lists it. It holds the brief (business model, first customers), screenshots of other people's sites and dozens of throwaway variants, none of which belong in a repo that may be made public for free branch protection. Being ignored also keeps the SessionStart "unsaved work" check quiet during days of brand work. It lives on the founder's disk only; the README and kickoff say so in one line.
- **What reaches the repo** goes in through the landing page PR: `DESIGN.md` at the root, the logo files, the filled images actually used, and the site.
- **The site lives in `site/`**, with its Function in `site/functions/`. The product is built later in the same repo (root or `app/`), so one repo, one CI check, one main. Cloudflare only ever publishes `site/`, so nothing else in the repo can be served.

## Naming and the repo (builder check, Claude's call)

Setup's new-project path makes the folder and GitHub repo with a working name. After step 2, kickoff renames the GitHub repo to the company name (`gh repo rename`) and leaves the local folder alone, because Claude Code keys project memory and chat history by folder path.

## Deploy and the live database (builder check, Claude's call)

- **One pipeline, in order.** A GitHub Action on push to main runs `wrangler d1 migrations apply --remote`, then `wrangler pages deploy site/`. Pages' own Git integration stays off, so a deploy never races ahead of its migration. This keeps the existing rule: migrations are applied the same way everywhere, at deploy, never by hand.
- **The token.** The Action needs a Cloudflare API token as a GitHub repo secret. Creating it is a Cloudflare dashboard step, so Claude offers to do it in Chrome (standing rule), then stores it with `gh secret set`. The founder never pastes it into chat.
- **The guard.** It blocks, from Claude's shell, `wrangler d1 migrations apply --remote`, `wrangler pages deploy`, `wrangler d1 migrations create` (a hand-written migration) and `wrangler d1 execute` with any write (`--remote` or `--local`). Local applies (`wrangler d1 migrations apply --local`) and read-only `SELECT`s stay allowed. The checks template gets a second job for this Action.

## Progress and resume (decided)

Kickoff state is read from the files in `brand/`, not a separate store: `brief.md`, `name.md`, references, directions in the app's data, the picked variant, `DESIGN.md`, and whether the landing page PR merged. The SessionStart status names the next kickoff step when `brand/` exists and the landing page isn't live yet.

## Standing rule (decided, applies to all of elros)

Whenever a task needs something done by hand outside the code (hosting and DNS settings, dashboards, online forms, App Store or Play Store submission), Claude offers to do it in the founder's browser with Claude in Chrome instead of handing over steps. If Chrome isn't set up, Claude says it can do it once they connect it and walks them through that. Existing rules still apply: confirm the browser profile first, show the change and get a yes before saving, screenshots before and after, never type passwords, card details or 2FA. This goes in `rules/more.md` (Online tools) and the README.

## Other changes (decided)

- Higgsfield is not used anywhere; imagery is fal.ai.
- README: a Kickoff section, the new accounts and costs, the variation app.
- The guard blocks raw SQL writes through `wrangler d1 execute` the same way it blocks psql writes.

## Left to the builder

- Exact step file names and how SKILL.md points to them.
- How the variation app's data is stored (one `data.js` as in IJE, or JSON files) and how the founder's notes are parsed.
- Which fal.ai model and endpoint, and the per-image cost shown, as long as the cost is stated before each batch.
- The RDAP and handle-check mechanics.
- Whether Cloudflare's wrangler and Turnstile skills get installed by setup or only when kickoff reaches the landing page.
- The SessionStart status wording for kickoff, within the 10,000-character budget per hook.
- Tests: one runnable check per new script or guard rule, as elros does today.
