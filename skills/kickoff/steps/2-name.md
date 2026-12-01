# Step 2: pick and check the name

If they already have a name, check it. If not, propose 10 names that fit the brief (short, easy to say and spell, no meaning that works against the promise). They keep 3 to 5, then check those.

For each name, check and show the results in one small table:
- **Domain.** The .com and their country's domain: `curl -sL -o /dev/null -w '%{http_code}' https://rdap.org/domain/<name>.<tld>`. A 200 means taken. A 404 means likely free, but only for endings listed in IANA's RDAP list (`curl -s https://data.iana.org/rdap/dns.json`); many country endings aren't, and for those a 404 means nothing, so check with `whois <name>.<tld>` instead. Say "likely" until the registrar confirms.
- **Handles.** Instagram, X and TikTok: open each public profile page (`https://www.instagram.com/<name>/` and the like) with playwright-cli. A "page not found" means likely free.
- **Trademark.** A quick search on the USPTO trademark search and the WIPO Global Brand Database for the exact name in their category. Say plainly this is a quick search, not legal advice, and that a lawyer should check before they spend real money on the brand.

They pick one. Then:
1. Write `brand/name.md`: the pick, the check results for every name you checked, the date.
2. Write the one-liner with them (who it's for plus the promise, in under 12 words) and fill **Name** and **One-liner** in `brand/brief.md`.
3. Rename the GitHub repo to the name as a slug (lowercase, dashes): `gh repo rename --yes <slug>`. Leave the folder on their computer as it is, because Claude Code keeps its memory of this project by folder path. Say so in one line.

Buying the domain happens in step 7, not now.
