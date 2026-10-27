//go:build linux

package main

import "os/exec"

// notificationSoundName is the freedesktop sound a notification asks its
// server for when the app couldn't play its own.
const notificationSoundName = "message-new-instant"

// playFile plays a sound file with the first player there is: libcanberra
// (GNOME and most desktops), PipeWire's, PulseAudio's, then ALSA's. Many
// notification servers play nothing on their own. True when one started.
func playFile(path string) bool {
	players := [][]string{
		{"canberra-gtk-play", "--file=" + path, "--description=GoMessages"},
		{"pw-play", path},
		{"paplay", path},
		{"aplay", "-q", path},
	}
	for _, p := range players {
		bin, err := exec.LookPath(p[0])
		if err != nil {
			continue
		}
		cmd := exec.Command(bin, p[1:]...)
		if cmd.Start() == nil {
			go func() { _ = cmd.Wait() }()
			return true
		}
	}
	return false
}
