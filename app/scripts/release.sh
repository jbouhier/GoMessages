#!/usr/bin/env bash
# Releases GoMessages: checks everything, bumps the version, commits, tags,
# and pushes main and the tag in one go. The Release workflow builds and
# publishes from the tag.
#   release.sh minor | patch | major | X.Y.Z
# SKIP_TESTS=1 skips `just test` (CI runs lint and tests again before it
# publishes). YES=1 skips the question before pushing.
set -euo pipefail
cd "$(dirname "$0")/.."
die() {
  echo "release: $*" >&2
  exit 1
}

# Where we are: main, nothing uncommitted, not behind origin.
[[ "$(git branch --show-current)" == main ]] || die "not on main"
[[ -z "$(git status --porcelain)" ]] || die "uncommitted changes: commit or stash them first"
git fetch --quiet origin main
[[ "$(git rev-list --count main..origin/main)" == 0 ]] || die "origin/main has commits you don't: pull first"

read -r last next < <(scripts/next-version.sh "${1:?usage: just release patch|minor|major|X.Y.Z}")
tag="v$next"
scripts/release-notes.sh "$next" >/dev/null 2>&1 ||
  die "CHANGELOG.md has no section for $next. Start one with: just changelog $next"

[[ "${SKIP_TESTS:-}" == 1 ]] || just test

scripts/bump.sh "$next"
git add build "$(git rev-parse --show-toplevel)/CHANGELOG.md"
if ! git diff --cached --quiet; then
  git commit --quiet -m "release: $tag"
fi
# A tag from an earlier try that never got pushed moves to this commit.
if git rev-parse --quiet --verify "refs/tags/$tag" >/dev/null; then
  echo "Moving the unpublished local $tag to $(git rev-parse --short HEAD)."
fi
git tag -f "$tag" >/dev/null

since="$(git ls-remote --tags --refs origin "v$last" | cut -f1)"
echo
echo "  v$last -> $tag  ($(git rev-list --count "${since:+$since..}HEAD") commits)"
git log --oneline -5 | sed 's/^/  /'
echo
scripts/release-notes.sh "$next" | sed -n '1,12p' | sed 's/^/  │ /'
echo
if [[ "${YES:-}" != 1 ]]; then
  read -r -p "Push main and $tag to origin? [y/N] " answer
  if [[ "$answer" != [yY]* ]]; then
    echo "Nothing pushed. The release commit and $tag stay local; run this again when ready."
    exit 1
  fi
fi
# Both or neither: no tag on origin without its commit.
git push --atomic origin main "refs/tags/$tag"
echo "Pushed $tag. Follow the build: just release-status"
