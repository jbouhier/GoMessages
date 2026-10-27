#!/usr/bin/env bash
# Prints "LAST NEXT": the newest version published on origin (a v* tag
# there; local-only tags don't count) and the one after it.
#   next-version.sh patch|minor|major   0.8.0 -> 0.8.1 | 0.9.0 | 1.0.0
#   next-version.sh 0.9.0               exactly that
set -euo pipefail
want="${1:?usage: next-version.sh patch|minor|major|X.Y.Z}"
last="$(git ls-remote --tags --refs origin 'v*' | sed 's#.*refs/tags/v##' |
  grep -E '^[0-9]+\.[0-9]+\.[0-9]+$' | sort -t. -k1,1n -k2,2n -k3,3n | tail -1)"
last="${last:-0.0.0}"
IFS=. read -r major minor patch <<<"$last"
case "$want" in
  major) next="$((major + 1)).0.0" ;;
  minor) next="$major.$((minor + 1)).0" ;;
  patch) next="$major.$minor.$((patch + 1))" ;;
  *)
    [[ "$want" =~ ^v?[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "next-version: '$want' is not patch, minor, major or X.Y.Z" >&2; exit 1; }
    next="${want#v}"
    ;;
esac
# Never go back, or reuse a published version.
newest="$(printf '%s\n%s\n' "$last" "$next" | sort -t. -k1,1n -k2,2n -k3,3n | tail -1)"
if [[ "$next" == "$last" || "$newest" != "$next" ]]; then
  echo "next-version: $next isn't after the published $last" >&2
  exit 1
fi
echo "$last $next"
