#!/usr/bin/env bash
# v6.29 P2 — copy our git hooks into .git/hooks/ (idempotent).
# Run: npm run hooks:install
#
# Why copy vs symlink: WSL / cross-FS setups sometimes break symlinks
# silently. A copy + size-check is the safest cross-platform pattern.
set -e

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$REPO_ROOT/scripts/git-hooks"
# Ask git where hooks live instead of assuming $REPO_ROOT/.git/hooks: in a
# `git worktree` checkout `.git` is a file, and all worktrees share the main
# checkout's hooks directory.
if ! DST="$(git -C "$REPO_ROOT" rev-parse --git-path hooks 2>/dev/null)"; then
  echo "✗ not inside a git checkout"
  exit 1
fi
case "$DST" in /*) ;; *) DST="$REPO_ROOT/$DST" ;; esac
mkdir -p "$DST"

for hook in "$SRC"/*; do
  name="$(basename "$hook")"
  cp -f "$hook" "$DST/$name"
  chmod +x "$DST/$name"
  echo "✓ installed $name → $DST/$name"
done

echo ""
echo "Hooks active. The secret scan always runs; silence only the CHANGELOG nudge with OFFICE_ZOO_SKIP_CHANGELOG_NUDGE=1 git push"
