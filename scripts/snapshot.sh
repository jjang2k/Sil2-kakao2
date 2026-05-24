#!/usr/bin/env bash
# Project snapshot — one command instead of the 6+ Claude usually runs
# at session start (ls / find / cat package.json / cat CLAUDE.md / git status / git log).
#
# Usage: ./scripts/snapshot.sh
set -u

ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)
cd "$ROOT" || exit 1

hr() { printf '\n=== %s ===\n' "$1"; }

hr "TREE (excl. node_modules, .next, .git)"
find . -maxdepth 4 \
  -not -path './node_modules*' \
  -not -path './.next*' \
  -not -path './.git*' \
  -not -path './node_modules' \
  -print | sort

hr "package.json — name / scripts / deps"
if [ -f package.json ]; then
  node -e '
    const p = require("./package.json");
    const pick = (o={}) => Object.keys(o).sort();
    console.log("name:    ", p.name);
    console.log("scripts: ", pick(p.scripts).join(", ") || "(none)");
    console.log("deps:    ", pick(p.dependencies).join(", ") || "(none)");
    console.log("devDeps: ", pick(p.devDependencies).join(", ") || "(none)");
  ' 2>/dev/null || cat package.json
fi

hr "Env files"
ls -la .env* 2>/dev/null || echo "(none)"

hr "CLAUDE.md (root)"
[ -f CLAUDE.md ] && cat CLAUDE.md || echo "(missing)"

hr "Nested CLAUDE.md files"
find . -name CLAUDE.md -not -path './node_modules*' -not -path './.next*' | grep -v '^./CLAUDE.md$' || echo "(none)"

hr "architecture.md"
[ -f architecture.md ] && cat architecture.md || echo "(missing)"

hr "git status"
git status --short --branch 2>/dev/null || echo "(not a git repo)"

hr "git log (last 5)"
git log --oneline -5 2>/dev/null || echo "(no commits)"

hr "Hooks"
if [ -f .claude/settings.json ]; then
  echo ".claude/settings.json:"
  cat .claude/settings.json
fi
[ -d .claude/hooks ] && ls -la .claude/hooks/ || echo "(no .claude/hooks)"
