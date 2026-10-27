# Sounds

The notification sounds people pick in Settings › Notifications. WAV,
16-bit, 48 kHz stereo, the AOSP originals' rate: every platform's built-in
player takes it (afplay, PlaySound, paplay/pw-play/canberra).

- `ariel`, `carme`, `ceres`, `elara`, `europa`, `iapetus`, `io`, `rhea`,
  `salacia`, `tethys`, `titan`: Android's notification sounds, from the
  Android Open Source Project (`frameworks/base/data/sounds/notifications/material`),
  Apache License 2.0. Decoded from the `_48k` Ogg files.
- `chime` (two short descending notes, for sent messages) and `pop` (a
  bubble): made for GoMessages by `scripts/make-sounds.py`. Same license as
  the app.

Google's Pixel and Google Messages sounds are proprietary; these are the
open alternatives.
