package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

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

// Every sound Settings lists is in the binary, and nothing else gets out.
func TestSoundsEmbedded(t *testing.T) {
	names := []string{"tethys", "ariel", "carme", "ceres", "elara", "europa", "iapetus", "io", "rhea", "salacia", "titan", "chime", "pop"}
	dir := t.TempDir()
	for _, n := range names {
		p, err := soundPath(dir, n)
		if err != nil {
			t.Fatalf("%s: %v", n, err)
		}
		if fi, err := os.Stat(p); err != nil || fi.Size() < 1000 {
			t.Errorf("%s: not written (%v)", n, err)
		}
		if filepath.Dir(p) != filepath.Join(dir, "sounds") {
			t.Errorf("%s: written to %s", n, p)
		}
	}
	for _, bad := range []string{"", "../settings", "tethys.wav", "nope", "a/b"} {
		if _, err := soundPath(dir, bad); err == nil {
			t.Errorf("%q: accepted", bad)
		}
	}
	if !soundExists(defaultReceivedSound) {
		t.Error("the default incoming sound is missing")
	}
	if defaultSentSound != "" && !soundExists(defaultSentSound) {
		t.Error("the default sent sound is missing")
	}
}

// A copy left by an older version is replaced, not played.
func TestSoundPathReplacesStaleCopy(t *testing.T) {
	dir := t.TempDir()
	stale := filepath.Join(dir, "sounds", "pop.wav")
	if err := os.MkdirAll(filepath.Dir(stale), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(stale, []byte("old"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := soundPath(dir, "pop"); err != nil {
		t.Fatal(err)
	}
	if data, _ := os.ReadFile(stale); string(data) == "old" {
		t.Error("stale copy kept")
	}
}

// One sound at a time: a new one stops the one before, and stopPlayer stops
// the last.
func TestOneSoundAtATime(t *testing.T) {
	bin, err := exec.LookPath("sleep")
	if err != nil {
		t.Skip("no sleep command")
	}
	if !startPlayer(bin, "5") {
		t.Fatal("first didn't start")
	}
	playingMu.Lock()
	first := playing
	playingMu.Unlock()
	if !startPlayer(bin, "5") {
		t.Fatal("second didn't start")
	}
	done := make(chan struct{})
	go func() {
		for first.ProcessState == nil {
			time.Sleep(10 * time.Millisecond)
		}
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("the first sound kept playing")
	}
	stopPlayer()
	playingMu.Lock()
	defer playingMu.Unlock()
	if playing != nil {
		t.Error("still playing after stop")
	}
}
