//go:build darwin

package main

import "os/exec"

// playFile plays a sound file with macOS's own player. The app plays its
// sounds itself rather than through Notification Center, which stays
// silent when the app's "Play sound for notifications" is off. True when it
// started.
func playFile(path string) bool {
	cmd := exec.Command("/usr/bin/afplay", path)
	if err := cmd.Start(); err != nil {
		return false
	}
	go func() { _ = cmd.Wait() }()
	return true
}

// notificationSoundName is the sound a notification asks for when the app
// couldn't play its own: none, the default.
const notificationSoundName = ""
