# Makes GoMessages' own sounds, chime.wav and pop.wav, into the current
# folder: run from app/assets/sounds. Needs numpy and scipy.
# 48 kHz, 16-bit stereo, like the AOSP set they sit next to.
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000

def env(n, attack, decay):
    t = np.arange(n) / SR
    a = np.clip(t / attack, 0, 1)
    a = 0.5 - 0.5 * np.cos(np.pi * a)          # raised-cosine attack: no click
    return a * np.exp(-t / decay)

def bell(freq, dur, decay):
    """A soft glassy tone: a few gently inharmonic partials, the high ones
    dying first, so it rings without buzzing."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for ratio, amp, dk in [(1.0, 1.0, 1.0), (2.0, 0.28, 0.55), (3.0, 0.10, 0.35), (4.16, 0.05, 0.22)]:
        f = freq * ratio
        if f > SR / 2.4:
            continue
        out += amp * np.sin(2 * np.pi * f * t) * env(n, 0.004, decay * dk)
    tail = int(0.06 * SR)  # every note ends at silence: no click where it stops
    out[-tail:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, tail))
    return out

def place(total, sig, at):
    out = np.zeros(total)
    i = int(at * SR)
    out[i:i + len(sig)] += sig[: total - i]
    return out

def finish(x, peak_db, width=0.0):
    # Gentle low cut (no rumble), soft high shelf down: warm, not harsh.
    x = sosfilt(butter(2, 120, "hp", fs=SR, output="sos"), x)
    x = x / np.max(np.abs(x)) * 10 ** (peak_db / 20)
    fade = int(0.01 * SR)
    x[-fade:] *= np.linspace(1, 0, fade)
    # A hair of width: the right channel 0.25 ms late.
    d = int(width * SR)
    l, r = x, np.concatenate([np.zeros(d), x[: len(x) - d]]) if d else x
    return (np.stack([l, r], 1) * 32767).astype(np.int16)

# Chime: E6 then B5, the second 85 ms later, both short.
total = int(0.62 * SR)
chime = place(total, bell(1318.5, 0.5, 0.16), 0.0) + place(total, bell(987.8, 0.53, 0.2), 0.085) * 0.9
wavfile.write("chime.wav", SR, finish(chime, -7, 0.00025))

# Pop: a bubble, a sine sweeping up fast with a very short body.
n = int(0.14 * SR)
t = np.arange(n) / SR
f = 380 + (1150 - 380) * (1 - np.exp(-t / 0.018))
phase = 2 * np.pi * np.cumsum(f) / SR
pop = (np.sin(phase) + 0.18 * np.sin(2 * phase)) * env(n, 0.0015, 0.032)
pop = sosfilt(butter(2, 5000, "lp", fs=SR, output="sos"), pop)
wavfile.write("pop.wav", SR, finish(pop, -8, 0.00025))
