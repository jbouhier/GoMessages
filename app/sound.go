package main

import (
	"bytes"
	"embed"
	"errors"
	"os"
	"path/filepath"
	"strings"

	"github.com/wailsapp/wails/v3/pkg/services/notifications"
)

// soundFiles are the sounds people pick in Settings › Notifications: Android's
// notification set (AOSP, Apache 2.0) and two of our own. See
// assets/sounds/README.md.
//
//go:embed assets/sounds/*.wav
var soundFiles embed.FS

// An Android notification for messages that arrive, a short swoosh for
// sent ones, like the phone.
const (
	defaultReceivedSound = "tethys"
	defaultSentSound     = "swoosh"
)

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
