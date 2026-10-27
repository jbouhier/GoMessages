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
	sndFilename  = 0x00020000
)

// playFile plays a WAV file with Windows' own player, in the background.
// True when it started.
func playFile(path string) bool {
	p, err := syscall.UTF16PtrFromString(path)
	if err != nil || playSoundW.Find() != nil {
		return false
	}
	r, _, _ := playSoundW.Call(uintptr(unsafe.Pointer(p)), 0, sndFilename|sndAsync|sndNoDefault)
	return r != 0
}

// notificationSoundName: the toast's default, when the app couldn't play
// its own.
const notificationSoundName = ""
