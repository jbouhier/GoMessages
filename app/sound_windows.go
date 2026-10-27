//go:build windows

package main

import (
	"syscall"
	"unsafe"
)

var playSoundW = syscall.NewLazyDLL("winmm.dll").NewProc("PlaySoundW")

const (
	sndAsync     = 0x0001
	sndNoDefault = 0x0002 // silence, not the system beep, when the file won't play
	sndAlias     = 0x00010000
	sndFilename  = 0x00020000
)

// play hands Windows' own player a file or a sound alias, in the
// background. A new sound replaces the one playing. True when it started.
func play(name string, kind uintptr) bool {
	p, err := syscall.UTF16PtrFromString(name)
	if err != nil || playSoundW.Find() != nil {
		return false
	}
	r, _, _ := playSoundW.Call(uintptr(unsafe.Pointer(p)), 0, kind|sndAsync|sndNoDefault)
	return r != 0
}

// playFile plays a WAV file.
func playFile(path string) bool { return play(path, sndFilename) }

// playSystem plays Windows' notification sound (Settings › Sound), for the
// preview of "System default" (the toast plays it for messages).
func playSystem() bool { return play("Notification.Default", sndAlias) }

// stopSound stops a sound still playing.
func stopSound() {
	if playSoundW.Find() == nil {
		_, _, _ = playSoundW.Call(0, 0, 0)
	}
}

// notificationSoundName: the toast's default, when the app couldn't play
// its own.
const notificationSoundName = ""
