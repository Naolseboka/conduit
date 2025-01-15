#!/usr/bin/env bash
# Pre-upload sanity check for Conduit repo.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

fail() { echo "FAIL: $*" >&2; exit 1; }
ok() { echo "OK: $*"; }

test -f package-lock.json || fail "package-lock.json missing — run npm install"
test -f Dockerfile || fail "Dockerfile missing"
test -f TASKS.md || fail "TASKS.md missing"
test -d .git || fail ".git directory missing"
grep -q '\.git' .dockerignore 2>/dev/null && fail ".dockerignore must not exclude .git"

if command -v npm >/dev/null 2>&1; then
  npm run build
  npm test || echo "WARN: some tests failed (review before upload)"
else
  echo "WARN: npm not in PATH — skipping build/test"
fi

ok "repository ready for upload check"
