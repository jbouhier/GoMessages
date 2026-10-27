# Codebase

Two top-level folders: `app/` (the Go + Svelte desktop app) and `site/` (the website and user guide). Paths below are under `app/` unless they say otherwise.

## Go (`app/`, `package main`)

| File | What it holds |
|---|---|
| `main.go` | App and main window options, the menu bar with every shortcut (window key bindings on Windows and Linux), `/media/` serving |
| `service.go` | `Messages`, the Wails service: `Call`, sign-in, files, notifications and sounds, appearance, zoom. Data folder setup |
| `bridge.go` | The `backend` interface and the `out` event sink |
| `daemon.go` | The libgm client: session, connection, protocol commands, media |
| `demo.go` | Sample backend for `--demo` |
| `model.go` | JSON shapes for the UI, from libgm's protobufs |
| `settings.go` | `settings.json`, window place and zoom, the sound choices |
| `settings_migrate.go` | Converts settings from earlier versions |
| `linkpreview.go` | Link previews: fetches a page's title, picture and icon from public addresses only, and caches them |
| `server.go` | `--serve`: the service over HTTP and server-sent events |
| `window.go` | Minimum size, on-screen check for a saved place, which platforms draw their own title bar, files dropped on the window |
| `webviewauth.go` | Which Google cookies sign-in needs |
| `webviewauth_darwin.go`, `_windows.go`, `_linux.go` | URL and cookies of the sign-in window, per platform |
| `webviewauth_native.go` | Reaches the web view inside Wails' window (Windows, Linux) |
| `appearance_*.go`, `zoom_*.go` | Window light/dark, behind-window blur, page zoom |
| `sound.go`, `sound_*.go` | The notification sounds (`assets/sounds/`, embedded): `PlaySound` plays one with each platform's own player |
| `*_test.go` | Go tests |

## UI (`app/frontend/`)

| Path | What it holds |
|---|---|
| `src/App.svelte`, `src/main.ts` | Layout, window title, keys that aren't in the menu |
| `src/lib/` | Core: `app.svelte.ts` (all state, and everything that talks to the backend), `go.ts` (the one door to Go: Wails bindings in the app, `fetch` and SSE with `?http`), `types.ts` (the backend's shapes, media kinds), `popup.ts` (keyboard and placement for menus), `platform.ts` (`⌘` vs `Ctrl`, who draws the title bar), `sounds.ts` (the sounds Settings offers), `time.ts`, `match.ts` |
| `src/ui/` | Shared pieces: `Icon` and `icons.ts`, `Avatar`, `ConfirmDialog`, `EmojiPicker`, `ListButtons`, `WindowControls` |
| `src/sidebar/` | Conversation list, `Switcher` (⌘K), `NewChat` |
| `src/thread/` | `Thread`, `Bubble`, `Composer`; `messages.ts` (matching sends to the phone's echo, new reactions), `attachments.ts` (files waiting in the message box) |
| `src/media/` | `Viewer` (photos and videos), `VideoThumb` and `poster.ts` (a video's picture: its thumbnail or first frame), `VoiceNote` (player and waveform), `audio.ts` |
| `src/links/` | `LinkChip`, `LinkCard` (hover), `LinkPreview` (card in the bubble), `links.ts` (finding links, whose links get a preview) |
| `src/info/` | The info panel, `vcard.ts` (contact cards) |
| `src/settings/` | `SettingsPage`, `Shortcuts`, `SoundSelect` (sound menus that play what you rest on) |
| `src/theme/` | `themes.ts`, `backdrop.ts`, `Backdrop`, `ThemeButton`; the themes themselves are `src/themes/*.json` |
| `src/pairing/` | Sign-in and emoji pairing |
| `bindings/` | Generated: run `just bindings` after changing `Messages` |
| `test/` | UI unit tests (plain TS, run by Bun) |
| `e2e/` | UI tests and the screenshot tour, in headless Chrome against `--demo --serve` |

## Elsewhere

| Path | What it holds |
|---|---|
| `app/build/` | Wails build config (`config.yml`), icons, Info.plist, Windows and Linux packaging |
| `app/assets/` | Embedded files: `demo/` (sample photos, video, voice message), `sounds/` (notification sounds, see its README) |
| `app/scripts/` | `install.sh` (macOS install), `release.sh` (`just release`: checks, tests, bumps, tags, pushes), `changelog-draft.sh` (`just changelog`), `next-version.sh`, `bump.sh` (version), `release-notes.sh` (changelog section), `make-sounds.py` |
| `site/` | The user guide (Starlight) |
| `.github/workflows/` | CI, Release, Docs |

## Conventions

- Comments say why, in plain sentences. Match the file you're in.
- Protocol commands go through `Call(cmd, args)`. A new service method needs
  `just bindings` and a case in `server.go`'s `rpc`.
- Anything platform-specific gets a `_darwin.go`, `_windows.go`, or
  `_linux.go` file, with the same function signature on every platform.
- UI colors come from the theme tokens.
- UI code lives with its feature (`src/thread/`, `src/media/`…): components
  and the plain TS they use. `src/lib/` is for what every feature needs,
  `src/ui/` for components several features share.
