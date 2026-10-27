//go:build darwin

package main

import "os/exec"

// playSound plays the new-message sound here instead of leaving it to
// Notification Center, which stays silent when the app's "Play sound for
// notifications" is off, as a permission carried over from the old app can
// leave it. True when it played, so the notification itself stays quiet.
func playSound() bool {
	cmd := exec.Command("/usr/bin/afplay", "/System/Library/Sounds/Glass.aiff")
	if err := cmd.Start(); err != nil {
		return false
	}
	go func() { _ = cmd.Wait() }()
	return true
}

// notificationSoundName is the sound a notification asks for when playSound
// couldn't play: none, the default.
const notificationSoundName = ""
