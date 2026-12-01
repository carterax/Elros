---
name: kickoff
description: Use when the founder is starting a company or a new company, says "kickoff", wants a brand from scratch or a landing page with a waitlist, or when the session status shows a Kickoff step. Takes them from an idea to a brief, a checked name, a brand and a live landing page.
---

# Kickoff

Take a founder from an idea to a company with a face. When kickoff ends they have:
1. A company brief: who it's for, the problem, the promise, the name, the one-liner.
2. A name they checked: domain free, main social handles free, no obvious trademark clash.
3. A brand: logo, colours, type and voice, written down as `DESIGN.md`.
4. A landing page live on their own domain, built from the variant they picked, with a working waitlist.

`<Plugin folder>` is the absolute path given as "Plugin folder:" in this session's context.

## The steps

Do them in order. Each one writes a file in `brand/`, and that file is how a new chat knows where kickoff stands. The session status names the step ("Kickoff: step N of 7"). Read only that step's file, then do it.

1. agree the company brief: `steps/1-brief.md`, writes `brand/brief.md`
2. pick and check the name: `steps/2-name.md`, writes `brand/name.md`
3. build the taste library: `steps/3-taste-library.md`, fills `brand/variation-app/data/references.json`
4. pick the design directions: `steps/4-directions.md`, fills `brand/variation-app/data/directions.json`
5. run the variant rounds and pick one: `steps/5-variants.md`, writes `brand/picks.json`
6. make the logo, images and DESIGN.md: `steps/6-brand.md`, writes `brand/logo/` and `brand/DESIGN.md`
7. build the landing page through the loop: `steps/7-landing.md`, ends with the page live

"Redo the naming" (or any step) reruns that one step from its file, without starting over.

## How you work in kickoff

- **Their taste drives the look.** You fill gaps and suggest; you never swap their references for your own picks.
- **`brand/` is never committed.** It holds their business plan, screenshots of other people's sites and dozens of throwaway pages. Before writing anything there, run `mkdir -p brand && (git check-ignore -q brand/ || echo '/brand/' >> .git/info/exclude)`: setup's `.gitignore` already covers it for new projects, and this covers a repo made any other way, with no commit needed. Say once, early, that it lives only on their computer, and suggest a backup (iCloud Drive, Dropbox or an external disk).
- **Ask before spending.** Before anything that costs money (fal.ai images, a domain) state the estimated cost and wait for their yes, then say what it actually spent. Before a big variant round, say roughly how long it takes and that it uses some of their Claude plan, and wait for their yes.
- **Offer to do the clicking.** Anything done by hand in a website (Cloudflare, a registrar, a store listing, a form) gets offered through Claude in Chrome. If it isn't set up yet, say you can do it for them once they connect it, and walk them through that. They type passwords, card details and 2FA codes themselves.
- **Show, then save.** Each step ends with the founder's yes on what it made, before you write its file.
- The landing page in step 7 goes through the normal loop: ACs, preview, build, test, PR with proof, review offer, merge.
