//go:build linux

package main

import (
	"os"
	"os/exec"
)

// notificationSoundName is the freedesktop sound a notification asks its
// server for when the app couldn't play its own, and "System default".
const notificationSoundName = "message-new-instant"

const systemSoundFile = "/usr/share/sounds/freedesktop/stereo/message-new-instant.oga"

// playFile plays a sound file with the first player there is: libcanberra
// (GNOME and most desktops), PipeWire's, PulseAudio's, then ALSA's. Many
// notification servers play nothing on their own. True when one started.
func playFile(path string) bool {
	for _, p := range [][]string{
		{"canberra-gtk-play", "--file=" + path, "--description=GoMessages"},
		{"pw-play", path},
		{"paplay", path},
		{"aplay", "-q", path},
	} {
		if bin, err := exec.LookPath(p[0]); err == nil && startPlayer(bin, p[1:]...) {
			return true
		}
	}
	return false
}

// playSystem plays the desktop theme's new-message sound, for the preview
// of "System default" (the notification server plays it for messages).
func playSystem() bool {
	if bin, err := exec.LookPath("canberra-gtk-play"); err == nil &&
		startPlayer(bin, "--id="+notificationSoundName, "--description=GoMessages") {
		return true
	}
	if _, err := os.Stat(systemSoundFile); err == nil {
		return playFile(systemSoundFile)
	}
	return false
}

// stopSound stops a sound still playing.
func stopSound() { stopPlayer() }
