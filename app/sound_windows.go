//go:build windows

package main

// playSound leaves the sound to the notification: Windows plays its
// "Notification.Default" sound with the toast, and Focus assist can quiet it.
func playSound() bool { return false }

// notificationSoundName: the toast's default.
const notificationSoundName = ""
