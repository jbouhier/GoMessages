//go:build darwin

package main

import (
	"os"
	"os/exec"
	"strings"
)

// playFile plays a sound file with macOS's own player. The app plays its
// sounds itself rather than through Notification Center, which stays
// silent when the app's "Play sound for notifications" is off. True when it
// started.
func playFile(path string) bool {
	return startPlayer("/usr/bin/afplay", path)
}

// playSystem plays the sound macOS uses for alerts and notifications, the
// one chosen in System Settings › Sound, for the preview of "System
// default" (the banner itself plays it for messages).
func playSystem() bool {
	sound := "/System/Library/Sounds/Tink.aiff"
	if out, err := exec.Command("/usr/bin/defaults", "read", "-g", "com.apple.sound.beep.sound").Output(); err == nil {
		if p := strings.TrimSpace(string(out)); p != "" {
			if _, err := os.Stat(p); err == nil {
				sound = p
			}
		}
	}
	return playFile(sound)
}

// stopSound stops a sound still playing.
func stopSound() { stopPlayer() }

// notificationSoundName is the sound a notification asks for when the app
// couldn't play its own: none, the default.
const notificationSoundName = ""
