# Contributing

1. Fork, branch, and open a pull request against `main`. Commands are in
   [README](README.md), the file map in [CODEBASE](CODEBASE.md).
2. Keep CI green: `just lint` and `just test` on macOS, plus builds and Go
   tests on Windows and Linux.
3. Changing something people see? In the same pull request, update its page
   in `site/src/content/docs/` and add a line to the newest section of
   `CHANGELOG.md` (`just changelog minor` starts one).
4. Changing a screen? Attach before and after shots from `just tour`.

## Tests

`just test` runs them all:

- **Go tests** (`*_test.go`): settings, model conversion, link previews,
  sounds. Decisions live in plain functions so they test without a window or
  a phone.
- **UI unit tests** (`app/frontend/test/`): plain TypeScript, run by Bun.
- **UI tests** (`app/frontend/e2e/ui.test.mjs`): the real Go backend on demo
  data, served over HTTP and driven in headless Chrome. They cover layout at
  every size and zoom, the keyboard, notifications and sounds, and WCAG AA
  contrast for every theme. `?titlebar` shows the Windows and Linux title
  bar on any platform.

Sign-in needs a Google account and a phone, so test it by hand: after
changing `service.go`'s sign-in or a `webviewauth_*.go` file, pair a real
phone on each platform you touched, and list them in the pull request.

New behavior: cover the normal case, the first failure people will hit,
and known edge cases.
