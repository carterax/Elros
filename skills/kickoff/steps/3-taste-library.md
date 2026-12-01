# Step 3: build the taste library

AI design looks generic because it starts from nothing. This step gives it the founder's taste to start from.

## Their references

Ask for sites they love, any industry, with a one-line reaction each: "love the paper background", "steal this pricing section", "the scroll on this is wild". Screenshots go in `brand/references/` (from Pinterest boards, Instagram, anything). Aim for 10 to 20. A reaction matters more than the link.

## Filling gaps

Suggest more from Awwwards, Dribbble and Pinterest that fit what they said, using playwright-cli for public pages, or Claude in Chrome when a site needs their login. If they have a Mobbin account, offer the `mobbin-research` skill for screens from apps like theirs. Show each suggestion with a screenshot and one line on why; only the ones they keep go in.

## The variation app

1. Copy `<Plugin folder>/templates/variation-app` to `brand/variation-app`.
2. Fill `brand/variation-app/data/references.json`:
   - `company`: the name from step 2.
   - `categories`: keep the six it ships with, rename or add one if their references need it.
   - one entry per kept reference: `name`, `url`, `cat`, `sub` (two or three words), `note` (their reaction, in their words), `shot` (the file name in `public/shots/`, when they gave a screenshot; copy it there), `desc`, `tags`, `brief` and `img`.
   - `brief` has these sections, each one or two lines: CONCEPT, LAYOUT, TYPOGRAPHY, COLOR, IMAGERY, MOTION, SECTIONS.
   - `img` is an image prompt in the reference's style, starting with `[SUBJECT: ...]`.
3. Run `node "<Plugin folder>/scripts/check-brand.mjs" brand/variation-app` and fix anything it names.
4. `npm install` and `npm run dev` inside `brand/variation-app`, open the References page for them, and walk through it together. Stop the server when you're done.

Cards without a screenshot load a capture of the site from thum.io; say so if they ask where the pictures come from.
