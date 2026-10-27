package main

import "testing"

// Regression: messages came in without a sound.
func TestNotificationSound(t *testing.T) {
	if s := notificationSound(false); s == nil || !s.Silent {
		t.Errorf("sound off: %+v, want silent", s)
	}
	s := notificationSound(true)
	if notificationSoundName == "" {
		if s != nil {
			t.Errorf("sound on: %+v, want nil (the platform's default)", s)
		}
	} else if s == nil || s.Silent || s.Name != notificationSoundName {
		t.Errorf("sound on: %+v, want %q", s, notificationSoundName)
	}
}
