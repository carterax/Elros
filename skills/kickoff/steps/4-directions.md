# Step 4: pick the design directions

From the taste library, propose 5 to 8 design directions. A direction is a whole look the company could have, drawn from the references they reacted to most. Make them genuinely different from each other, and tie each one to the brief.

Each direction in `brand/variation-app/data/directions.json` has:
- `id` (lowercase, dashes), `name`, `sub` (two or three words), `desc`
- `reasoning`: why this look fits the brief, naming the references it came from
- `inspirations`: those references, by name and what was taken from each
- `vocab`: 5 to 7 words for the look
- `palette`: 4 or 5 hex colours
- `details`: type choices (a display face and a text face, from Google Fonts), texture, motion
- `brief`: CONCEPT, TYPOGRAPHY, COLOR, TEXTURE, LAYOUT, ICONOGRAPHY, MOTION, VOICE
- `img`: an image prompt for the look
- `kept`: false until they keep it
- `variants`: empty for now

Run `node "<Plugin folder>/scripts/check-brand.mjs" brand/variation-app`, then open the Directions page and go through them together. They keep 3 to 5: set `kept: true` on those. Fewer is fine; more makes step 5 slow.
