# Step 6: make the logo, images and DESIGN.md

## Logo

Draw the mark yourself as SVG, from the brief and the picked direction: simple shapes, two or three colours from the palette, no lettering inside the mark (the name is set next to it in the direction's display face). AI image models garble letters and can't make clean vectors, so don't use them for the logo.

Make 2 or 3 options. Render each to PNG by opening it in playwright-cli at 1024 by 1024 and taking a screenshot, then check it at 16 and 32 pixels: it must still read as itself. They pick one. Save to `brand/logo/`: `logo.svg`, `icon-1024.png`, `favicon-32.png`, and `social-1200x630.png` (logo and name on the palette's background).

## Images

fal.ai fills the image slots in the picked variant, using each slot's prompt.
- `FAL_KEY` comes from their shell environment or a `.env` file that git ignores. Never in the repo, never in chat, never in a command you show them. If they don't have one, walk them through making a fal.ai account and key (offer to do it in Claude in Chrome); they paste it into `.env` themselves.
- Before every batch, state the estimated cost (the model's price per image times the count) and wait for their yes. After, say what it actually spent.
- Make 2 to 4 options per slot. Save them in `brand/images/`, put their pick into the variant, and show the whole page again.

## DESIGN.md

Write `brand/DESIGN.md` from the finished variant, not from intentions, using impeccable's document mode: colours (with hex values and where each is used), type (faces, sizes, weights, line heights), spacing, corners, shadows or their absence, components (buttons, inputs, cards, the waitlist form), motion, voice, and the never list from the Guardrails. Every later screen in this company follows it.

Optionally, if they use Claude on the web too, offer to publish it as a Claude Design System so designs made there match.

Show them `DESIGN.md` and get their yes.
