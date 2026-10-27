# Changelog

What changed in each GoMessages release. The section for a version is also
its release notes on GitHub.

## [0.9.0] - 2026-10-27

### Added

- Videos show in the conversation as their picture, with a play button and
  their size. Click to play full size; the video downloads then.
- Voice messages play in the conversation: a waveform to click or drag
  through, the length, and 1×, 1.5× or 2× speed. One plays at a time.
- Links show a card with the page's picture, title and site.
- Settings → Notifications: pick the incoming message sound (Android's
  sounds, or System default) and a sent message sound. Rest on a sound in
  the menu to hear it.
- Reactions to your messages notify you.
- Settings says when your system has banners turned off.
- The info panel lists videos with the photos.

### Changed

- The app plays notification sounds itself, so they play even when the
  system's notification sound is off. One sound per burst of messages.
- Replying to a video or voice message says so, instead of "Photo".
- Link previews ask the way link-preview crawlers do, so more sites share
  one.

### Fixed

- Videos and voice messages sent over RCS showed only a generated file name.
- A video without a thumbnail showed a blank picture.
- Notifications waited on the permission prompt and could stay silent.
- The photo viewer's loading spinner sat at the left edge on macOS.

## [0.8.0] - 2026-10-26

### Added

- Drag files from your desktop onto a conversation to attach them. They
  wait in the message box with whatever you type; each goes out as its own
  message when you send. Up to 10 at a time.
- Photos and videos waiting in the message box show a preview, other files
  their name.
- On Windows and Linux, `Ctrl+Q` quits and `F11` goes full screen.

### Changed

- On Windows and Linux, the title bar takes the theme's colors, like the
  rest of the window, with its own minimize, maximize and close buttons.
  Double-click it to maximize. Linux no longer shows a menu bar: every
  shortcut still works, and `Ctrl+/` lists them.
- `Cmd+O` adds to the files already in the message box instead of
  replacing them.

### Fixed

- `Ctrl` shortcuts work on Windows. The window had no menu to catch them.
- Signing in again after Google signs you out no longer replays old
  messages.

## [0.7.0] - 2026-10-22

### Added

- Click a conversation's photo or name to open its info: number, call and
  copy, mute and archive, and the photos and links already in the chat. A
  number that isn't in your contacts says so. In a group, the members are
  listed, and clicking one opens your chat with them. Esc closes it.
- Share a contact card (.vcf) from the info panel. On macOS it opens the
  share menu (AirDrop, Messages, Mail…) plus Save as File and Add to
  Contacts; elsewhere it saves the file. A group shares all its members.

## [0.6.0] - 2026-10-22

### Added

- A theme button at the top right of the conversation: pick light, dark or
  system, and a theme, without going to Settings. Hovering a theme shows it
  on the chats behind before you choose.
- ⌘⇧L switches between light and dark.

### Changed

- The card for a link with no preview still shows its full address, readable
  and wrapped.
- More space between the sections of the keyboard shortcuts list.

## [0.5.1] - 2026-10-22

### Fixed

- The app no longer gets stuck on launch with an empty conversation list
  and a "phone isn't responding" warning while the phone is fine. It
  happened when a message arrived before the app had loaded your
  conversations.
- Conversations load as soon as the app connects, instead of only after
  the phone had dropped and come back.

### Changed

- GoMessages keeps a detailed log of each run in
  ~/Library/Logs/GoMessages on macOS (the previous run is kept too), to
  help track down connection problems.

## [0.5.0] - 2026-10-21

### Added

- Links in messages show the page's title and site icon in one line.
  Hover or focus a link for a card with its picture, description, and the
  full address, including where a redirect really lands.
- Settings > Chats > Link previews: previews for links from your contacts
  (the default), from everyone, or off. Links from numbers not in your
  contacts stay plain, since fetching a preview tells the site you got it.

## [0.4.3] - 2026-10-21

### Fixed

- New chat opens with your contacts right away instead of a loading
  spinner, and shows a Retry link if the phone doesn't answer.
- After sending a message, a spinner no longer sticks at the top of the
  conversation when the phone is slow to respond.

## [0.4.2] - 2026-10-20

### Fixed

- When you send or receive a message, the conversation now scrolls all the
  way down, so the time and delivery checkmarks under it stay in view.

## [0.4.1] - 2026-10-20

### Fixed

- Letters no longer shift or jump while you type a message, for example
  after an apostrophe in "I'm".

## [0.4.0] - 2026-10-19

A new GoMessages. Instead of showing the Google Messages web page in a
window, GoMessages is now a full desktop app with its own interface. It
connects to your phone directly.

**You need to pair once more after updating.** Open the app, choose
**Sign in with Google**, and tap the matching emoji on your phone.

### New

- **A desktop interface.** Conversation list, archive, search, photos and
  files, reactions, replies, deleting messages, typing indicators, dual SIM,
  and starting new chats from your contacts.
- **Quick switcher.** Press `Cmd+K` and type a name to jump to any
  conversation.
- **Keyboard first.** A full menu bar shows every shortcut, and
  `Cmd+/` lists them. Every menu and confirmation works from the keyboard.
- **Message actions.** Hover a message to react, reply, copy, or delete.
  React with six quick emoji or any other one.
- **Conversation actions.** Archive, mute, mark as unread, block and report
  spam, or delete a conversation.
- **Themes.** Eight themes, each with a light and a dark side: Default,
  Graphite, Sky, Mauve, Aurora, Peach, Amber, and Sage. Choose System,
  Light, or Dark mode, a gradient or solid background, and how see-through
  the window is.
- **Notifications** with an optional message preview and sound, and
  per-conversation mute.
- **Chat settings.** Choose whether Enter sends, and whether to send
  typing indicators.
- **Sign-in on every platform.** Mac, Windows, and Linux all pair inside
  the app.

### Changed

- The unread count shows in the window title.
- Closing the window quits the app.
- Text size (`Cmd+=`, `Cmd+-`, `Cmd+0`) is one setting for all monitors.
- Unpair is in **Settings → Account**.
- Linux needs GTK 4 and WebKitGTK 6.0 (Ubuntu 24.04, Fedora 39, or newer).
- GoMessages is now licensed under the AGPL-3.0, because it uses
  [libgm](https://github.com/mautrix/gmessages) from mautrix-gmessages.

### Removed

These are not in this version yet:

- The menu bar and tray icon.
- Keeping the app running when the window is closed.
- The unread badge on the Dock icon, and the option to hide the Dock icon.

## [0.3.0] - 2026-10-05

- Last version that shows the Google Messages web page in a native window.
