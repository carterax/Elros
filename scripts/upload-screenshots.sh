#!/bin/bash
# Usage: bash upload-screenshots.sh <branch> <file.png>...
# Adds the files to the orphan branch pr-screenshots under <branch>/ without checking anything out,
# then prints one link per file for the PR body. Every guard here exists because an empty commit sha
# turns the push into a delete of the whole branch.
set -euo pipefail
if [ "$#" -lt 2 ]; then
  echo "usage: upload-screenshots.sh <branch> <file.png>..." >&2
  exit 2
fi
dir=$1; shift
repo=${BTB_REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}
git fetch origin +refs/heads/pr-screenshots:refs/remotes/origin/pr-screenshots 2>/dev/null || true
BASE=$(git rev-parse -q --verify refs/remotes/origin/pr-screenshots || true)
[ -z "$BASE" ] || git cat-file -e "${BASE}^{commit}"
GIT_INDEX_FILE=$(mktemp -u); export GIT_INDEX_FILE
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
if [ -n "$BASE" ]; then git read-tree "$BASE"; else git read-tree --empty; fi
for f in "$@"; do
  h=$(git hash-object -w "$f")
  git update-index --add --cacheinfo "100644,${h},${dir}/$(basename "$f")"
done
T=$(git write-tree)
if [ -n "$BASE" ]; then
  C=$(git commit-tree "$T" -p "$BASE" -m "screenshots: ${dir}")
else
  C=$(git commit-tree "$T" -m "screenshots: ${dir}")
fi
{ [ -n "$C" ] && git cat-file -e "${C}^{commit}"; } || { echo "no commit made, refusing to push" >&2; exit 1; }
git push -q origin "${C}:refs/heads/pr-screenshots"
for f in "$@"; do echo "https://github.com/${repo}/blob/pr-screenshots/${dir}/$(basename "$f")?raw=true"; done
