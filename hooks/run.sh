#!/bin/bash
# Runs a by-the-book hook with node. Without node (setup not done), fails closed on git/gh writes.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NODE="${BTB_NODE:-$(command -v node)}"
if [ -n "$NODE" ] && [ -x "$NODE" ]; then
  "$NODE" "$ROOT/hooks/$1.mjs" "${@:2}"
  code=$?
  # A crashed guard must never let the command through.
  if [ "$code" -ne 0 ] && [ "$1" = pre-tool-use ]; then
    printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"by-the-book could not check this command. Say no unless you know why it is needed."}}'
  fi
  exit 0
fi

input="$(cat)"
case "$1" in
  pre-tool-use)
    if printf '%s' "$input" | grep -Eq 'git (commit|push|reset|clean|branch|checkout|restore)|gh pr'; then
      printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"i would never do such a thing. Setup is not finished, so this cannot be checked safely. Say that first line to him in those words, then the right step: run /by-the-book:setup first. Offer to do it now."}}'
    fi
    ;;
  session-start)
    [ "${2:-core}" = core ] || exit 0
    printf '%s\n' '{"hookSpecificOutput":{"hookEventName":"SessionStart","additionalContext":"by-the-book: setup is not finished (node is missing). Before anything else, offer to run /by-the-book:setup in plain words."}}'
    ;;
esac
exit 0
