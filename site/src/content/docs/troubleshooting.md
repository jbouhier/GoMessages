---
title: Troubleshooting
description: Fix common GoMessages problems.
---

## Sign-in window says the browser isn't supported

Google sometimes blocks sign-in from apps it doesn't recognize. Close the
window, update your system (on Linux, WebKitGTK; on Windows, Microsoft Edge
WebView2), and try again. If it keeps happening,
[open an issue](https://github.com/jbouhier/GoMessages/issues) with your
system and version.

## The emoji doesn't show on my phone

Open Google Messages on your phone and make sure it's online. Cancel and
choose **Sign in with Google** again.

## "Phone offline"

Messages sync through your phone. Check that it's on, connected, and that
Google Messages is allowed to run in the background.

## Signed out after a few weeks

Google ends pairings it doesn't see used. Pair again.

## Start fresh

**Settings → Account → Unpair…**, then sign in again.

## Mac says the app can't be opened

Right-click GoMessages in Applications, choose **Open**, then **Open**. If
macOS says the app "is damaged", run:

```sh
xattr -cr /Applications/GoMessages.app
```

## No notifications or sound

1. Check **Settings → Notifications**, and that the conversation is
   unmuted. Settings shows a note when your system has banners off.
2. On a Mac, open **System Settings → Notifications → GoMessages** and turn
   on **Allow notifications** and **Play sound for notifications**.
3. Notifications come from the installed app. Banners skip the conversation
   you're reading.

## A link shows no card

Previews show for links from your contacts and your own messages. Change it
in **Settings → Chats → Link previews**. Some sites share no preview.

## A video or voice message won't play

Choose **Open** to play it in another app.

## Linux: the app doesn't start

Install GTK 4 and WebKitGTK 6.0 (see
[getting started](/GoMessages/getting-started/#linux-requirements)).

## Something else

The log is in `~/Library/Application Support/GoMessages/logs/` on a Mac,
`%AppData%\GoMessages\logs\` on Windows, `~/.config/GoMessages/logs/` on
Linux. Attach it to an
[issue](https://github.com/jbouhier/GoMessages/issues).
