package main

import "github.com/wailsapp/wails/v3/pkg/services/notifications"

// notificationSound is what the notification itself plays: nothing when
// the app played the sound (playSound, per platform) or it's off, else the
// platform's sound.
func notificationSound(sound bool) *notifications.NotificationSound {
	if !sound {
		return &notifications.NotificationSound{Silent: true}
	}
	if notificationSoundName != "" {
		return &notifications.NotificationSound{Name: notificationSoundName}
	}
	return nil // the default
}
