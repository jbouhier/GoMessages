# Releasing

The version lives in `app/build/config.yml` and the platform files made from
it. The release notes are the version's section in `CHANGELOG.md`.

1. Start the section: `just changelog minor` (or `patch`, `major`,
   `X.Y.Z`). It lists the commits since the last release. Rewrite them for
   people using the app, under Added, Changed and Fixed, then commit.
2. Sign-in needs a real phone: pair one with a build from `main` on macOS,
   Windows, and Linux.
3. Release: `just release minor`. It:
   - checks you're on `main`, everything is committed, and you have
     `origin/main`;
   - picks the version after the newest tag on GitHub, and checks the
     changelog has its section;
   - runs `just test` (`SKIP_TESTS=1` skips it);
   - bumps the version, commits `release: vX.Y.Z`, and tags it (an earlier
     local tag of that version moves here);
   - shows the summary and asks, then pushes `main` and the tag together
     (`YES=1` answers for you).
4. The tag starts `.github/workflows/release.yml`: `just lint` and
   `just test` on macOS, then each platform builds and uploads its file to
   the GitHub release. Follow it with `just release-status`.

| Platform | File |
|---|---|
| Mac (Apple Silicon) | `GoMessages-macos-aarch64.dmg` |
| Windows (x64) | `GoMessages-windows-x86_64.zip` |
| Linux (x64) | `GoMessages-linux-x86_64.tar.gz` |

## macOS signing

To sign with a Developer ID and notarize, set these repository secrets:
`APPLE_CERTIFICATE` (base64 .p12), `APPLE_CERTIFICATE_PASSWORD`,
`APPLE_API_KEY` (base64 .p8), `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER`.
Without them the app is ad-hoc signed, and people open it the first time
with right-click, Open, Open.
