#!/usr/bin/env bash
# Adds a CHANGELOG.md section for the next release, listing the commits
# since the last published one, for you to rewrite in plain words.
#   changelog-draft.sh patch|minor|major|X.Y.Z
set -euo pipefail
cd "$(dirname "$0")/.."
read -r last next < <(scripts/next-version.sh "${1:?usage: just changelog patch|minor|major|X.Y.Z}")
changelog="$(git rev-parse --show-toplevel)/CHANGELOG.md"
if grep -q "^## \[$next\]" "$changelog"; then
  echo "CHANGELOG.md already has a section for $next."
  exit 0
fi
since="$(git ls-remote --tags --refs origin "v$last" | cut -f1)"
range="${since:+$since..}HEAD"
items="$(git log --no-merges --format='- %s' "$range" | grep -v '^- release: ' || true)"
section="## [$next] - $(date +%Y-%m-%d)

### Added

### Changed

### Fixed

<!-- Commits since v$last, to sort into the lists above and rewrite for
     people, then delete this:
${items:-- (none)}
-->
"
# Above the newest release section, below the intro.
awk -v s="$section" '!done && /^## \[/ { printf "%s\n", s; done = 1 } { print }' "$changelog" >"$changelog.tmp"
mv "$changelog.tmp" "$changelog"
echo "Added a $next section to CHANGELOG.md. Edit it, commit, then: just release $next"
