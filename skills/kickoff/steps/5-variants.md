# Step 5: run the variant rounds and pick one

Build landing pages for the kept directions, in rounds, wide first and then narrow. Each page is a real landing page for this company: real wording from the brief, a place for the waitlist form, phone and desktop layouts.

## Every prompt has four parts

- **Aesthetic.** The direction's look in a line (its vocab, palette and type).
- **Reference.** The references it came from. Match the feel, not the content.
- **Intent.** Why it should feel this way, tied to the brief: what the visitor should feel, and what we want them to do (join the waitlist).
- **Guardrails.** Always and never lists. Include the tells that make AI design look generic: no purple gradients, no Inter or Roboto by default, no glassy cards, no emoji icons, no centered hero with two buttons unless the direction calls for it. Add the direction's own nevers.

## Image slots

Never fake imagery in a variant. Wherever an image belongs, leave a slot with its aspect ratio and a visible label ("IMAGE SLOT: hero, 16:9"), plus an HTML comment holding a ready-to-run fal.ai prompt for it. Step 6 fills them.

## Round 1, wide

One page per kept direction, so 3 to 5 pages, built with `design-taste-frontend` and `impeccable` in the direction's own palette. Before starting, say roughly how long it takes and that it uses some of their Claude plan, and wait for their yes.

Save each to `brand/variation-app/public/variants/<direction id>/round1.html`, add it to that direction's `variants`, run `check-brand.mjs`, and open the Directions page so they can compare side by side. They pick one direction.

## Round 2, narrow

Ten variants of the picked direction: 5 with the taste skill and 5 with impeccable, each in the direction's own palette. Within each skill the five differ on one axis each:
1. hero composition (split, centered, full-bleed, offset, stacked)
2. section structure and order
3. type scale and hierarchy
4. image slot placement and density
5. one wildcard: the boldest take that still fits the direction

No two variants share a hero layout. Ask for their yes first, as in round 1. Save them as `variants/<id>/taste-1.html` to `taste-5.html` and `impeccable-1.html` to `impeccable-5.html`, add them to `variants`, check, and open the page.

They pick one, or parts of several ("the hero from taste-2 with the sections of impeccable-4"). For a remix, build it as `variants/<id>/remix-1.html` and show it.

## Save the pick

Write `brand/picks.json`:

```json
{ "direction": "<id>", "variant": "variants/<id>/<file>.html" }
```
