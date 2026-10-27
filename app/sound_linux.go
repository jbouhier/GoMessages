//go:build linux

package main

import (
	"os"
	"os/exec"
)

// The freedesktop sound theme's new-message sound, on most desktops.
const (
	notificationSoundName = "message-new-instant"
	soundFile             = "/usr/share/sounds/freedesktop/stereo/message-new-instant.oga"
)

// playSound plays the new-message sound with the first player there is:
// libcanberra (GNOME and most desktops, follows the sound theme), then
// PipeWire's and PulseAudio's players on the theme's file. Many
// notification servers play nothing on their own. False when none could
// start: the notification then asks its server for the sound by name.
func playSound() bool {
	players := [][]string{{"canberra-gtk-play", "--id=" + notificationSoundName, "--description=GoMessages"}}
	if _, err := os.Stat(soundFile); err == nil {
		players = append(players, []string{"pw-play", soundFile}, []string{"paplay", soundFile})
	}
	for _, p := range players {
		path, err := exec.LookPath(p[0])
		if err != nil {
			continue
		}
		cmd := exec.Command(path, p[1:]...)
		if cmd.Start() == nil {
			go func() { _ = cmd.Wait() }()
			return true
		}
	}
	return false
}
