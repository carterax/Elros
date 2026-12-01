---
name: mobbin-research
description: Use when the user wants Mobbin research on how top apps design a page or flow, with a visual HTML report of the top examples and patterns.
argument-hint: "[page or flow]"
---

# Mobbin research

Two prompts with blanks. Ask the user questions to fill the blanks, then run the prompts as written.

## 1. Ask first

Ask before any research, every time, even when the answers seem obvious from the conversation or the project. Take a quick look at the project (README, CLAUDE.md, the page itself if it exists) so your suggestions fit it, then ask with AskUserQuestion, your best suggestion first on each.

1. Which page or flow is this for? (profile and account pages, checkout, onboarding)
2. What kind of apps is this product among? (dating and event apps, fintech, food delivery)
3. Which competitors and top apps should it compare? Suggest about ten by name, the whole list in one option.
4. What should the report answer? Suggest five or six "how they..." points that fit this product, the whole list in one option.

Whatever the user typed after the command counts as an answer, so skip that question. Ask a follow-up only when an answer leaves a blank you can't fill.

## 2. Run prompt 1

> Using Mobbin MCP, research how top apps design their [page or flow] across [kinds of apps] ([apps]).

## 3. Run prompt 2

> Find the most relevant screens and user flows, compare patterns across products, and identify what the best apps do differently.
>
> Create a visual HTML report (embed the images directly) showing the top examples, the common patterns, and the best practices top companies converge on, including [the "how they..." points].

To embed the images, write each one as `<img src="...">` with the `image_url` Mobbin returns, then run this and publish `report.html` as an artifact.

```bash
python3 "<Plugin folder>/skills/mobbin-research/embed.py" report.src.html report.html
```

Say in the report which apps Mobbin did not have.

`<Plugin folder>` is the absolute path given as "Plugin folder:" in this session's context. If you can't publish an artifact, run `open report.html` so it opens in their browser.
