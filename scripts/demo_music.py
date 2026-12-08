# Self-generated light ambient music (no samples, no third-party material).
import numpy as np, wave, sys
sr = 44100; dur = float(sys.argv[1]); out = sys.argv[2]
t = np.arange(int(sr * dur)) / sr
def note(f, start, length, amp, kind='pad'):
    y = np.zeros_like(t); i0 = int(start * sr); i1 = min(len(t), int((start + length) * sr))
    if i0 >= len(t): return y
    tt = t[i0:i1] - start
    if kind == 'pad':
        env = np.minimum(1, tt / 1.2) * np.minimum(1, (length - tt) / 1.5)
        s = sum(np.sin(2*np.pi*f*h*tt + h) / h**1.6 for h in (1, 2, 3)) + 0.5*np.sin(2*np.pi*f*1.003*tt)
    else:  # soft bell
        env = np.exp(-tt * 2.2) * np.minimum(1, tt / 0.01)
        s = np.sin(2*np.pi*f*tt) + 0.3*np.sin(2*np.pi*f*2*tt) + 0.1*np.sin(2*np.pi*f*3.01*tt)
    y[i0:i1] = amp * env * s; return y
midi = lambda m: 440 * 2 ** ((m - 69) / 12)
chords = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 66]]  # Cmaj7 Am7 Fmaj7 G(add)
arps = [[72, 76, 79, 83], [72, 76, 79, 81], [69, 72, 76, 79], [71, 74, 79, 78]]
bar = 4.0; y = np.zeros_like(t); k = 0; s0 = 0.0
while s0 < dur:
    c = chords[k % 4]
    for m in c: y += note(midi(m), s0, bar + 0.8, 0.05)
    for j, m in enumerate(arps[k % 4]):
        y += note(midi(m), s0 + j * 1.0, 1.0 * 3, 0.045, 'bell')
    s0 += bar; k += 1
# gentle echo
d = int(0.375 * sr); e = np.zeros_like(y); e[d:] = y[:-d] * 0.25; y = y + e
fade = np.minimum(1, t / 2.0) * np.minimum(1, (dur - t) / 3.0)
y = y * fade; y = y / np.max(np.abs(y)) * 0.6
st = np.stack([y, np.roll(y, 300)], 1)
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((st * 32767).astype(np.int16).tobytes())
