package main

import (
	"bytes"
	"embed"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"

	"github.com/wailsapp/wails/v3/pkg/services/notifications"
)

// soundFiles are the sounds people pick in Settings › Notifications: Android's
// notification set (AOSP, Apache 2.0) and two of our own. See
// assets/sounds/README.md.
//
//go:embed assets/sounds/*.wav
var soundFiles embed.FS

// An Android notification for messages that arrive, and none for sent ones:
// on a computer you're looking at the message as it goes.
const (
	defaultReceivedSound = "tethys"
	defaultSentSound     = ""
	// systemSound is the system's own notification sound, which the banner
	// plays: the system mutes it in Focus or Do Not Disturb. Messages that
	// arrive only; no system has a "sent" sound.
	systemSound = "system"
)

// The sound playing now, so a new one (or StopSound) cuts it off: one at a
// time, however fast someone runs through the menu.
var (
	playingMu sync.Mutex
	playing   *exec.Cmd
)

// startPlayer runs a command-line player in the background, stopping the
// one before. True when it started.
func startPlayer(bin string, args ...string) bool {
	cmd := exec.Command(bin, args...)
	playingMu.Lock()
	defer playingMu.Unlock()
	if playing != nil && playing.Process != nil {
		_ = playing.Process.Kill()
	}
	if err := cmd.Start(); err != nil {
		playing = nil
		return false
	}
	playing = cmd
	go func() {
		_ = cmd.Wait()
		playingMu.Lock()
		if playing == cmd {
			playing = nil
		}
		playingMu.Unlock()
	}()
	return true
}

// stopPlayer stops what startPlayer started.
func stopPlayer() {
	playingMu.Lock()
	defer playingMu.Unlock()
	if playing != nil && playing.Process != nil {
		_ = playing.Process.Kill()
	}
	playing = nil
}

// soundExists says whether name is one of the embedded sounds.
func soundExists(name string) bool {
	if name == "" || strings.ContainsAny(name, `/\.`) {
		return false
	}
	f, err := soundFiles.Open("assets/sounds/" + name + ".wav")
	if err != nil {
		return false
	}
	_ = f.Close()
	return true
}

// soundPath writes the named sound to dir/sounds, where the platform's player
// can open it, and returns its path. A copy from an older version with
// different contents is replaced.
func soundPath(dir, name string) (string, error) {
	if !soundExists(name) {
		return "", errors.New("no such sound: " + name)
	}
	data, err := soundFiles.ReadFile("assets/sounds/" + name + ".wav")
	if err != nil {
		return "", err
	}
	path := filepath.Join(dir, "sounds", name+".wav")
	if old, err := os.ReadFile(path); err == nil && bytes.Equal(old, data) {
		return path, nil
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return "", err
	}
	return path, os.WriteFile(path, data, 0o600)
}

// notificationSound is what the notification itself plays: nothing when
// the app played the sound (PlaySound) or it's off, else the platform's
// sound.
func notificationSound(sound bool) *notifications.NotificationSound {
	if !sound {
		return &notifications.NotificationSound{Silent: true}
	}
	if notificationSoundName != "" {
		return &notifications.NotificationSound{Name: notificationSoundName}
	}
	return nil // the default
}
