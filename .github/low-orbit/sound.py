# Turns the picked ElevenLabs takes into low-orbit/sound/*.mp3. The takes themselves aren't in the repo.
#   python -I sound.py <folder of takes> <out folder>      needs ffmpeg, numpy and scipy
# A loop is folded onto itself so the join can't be heard, then runs on for half a second: sound.js loops from .25 s, clear of the silence MP3 adds.
import subprocess, sys
import numpy as np
from scipy.signal import butter, sosfiltfilt
R = 44100
src, out = sys.argv[1:3]
def read(name): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{src}/{name}.mp3', '-f', 'f32le', '-ac', '2', '-ar', str(R), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).astype(float)
def write(name, a, rate, mono=True):
    if mono: a = a.mean(1, keepdims=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(a.shape[1]), '-ar', str(R), '-i', '-', '-map_metadata', '-1', '-b:a', rate, f'{out}/{name}.mp3'], input=a.astype(np.float32).tobytes(), check=True)
def level(a, db): return a * 10 ** (db / 20) / np.sqrt((a ** 2).mean())
def loop(a, secs, fade=1.):
    a = a[int(.05 * R):]; n, f = int(secs * R), int(fade * R); t = np.linspace(0, np.pi / 2, f)[:, None]
    b = a[:n].copy(); b[:f] = a[:f] * np.sin(t) + a[n:n + f] * np.cos(t); return b
def run_on(b): return np.vstack([b, b[:R // 2]])
write('room-us', run_on(level(loop(read('us1'), 18), -27)), '64k')
write('room-ru', run_on(level(loop(read('ru1'), 18), -27)), '64k')
write('orbit', run_on(level(loop(read('orbit1'), 28), -27)), '96k', mono=False)
# The suit take is an even hiss with no breaths in it, so the hiss itself is shaped into breathing: in, a pause, out, a rest
s = loop(read('suit1'), 12.6); t = np.arange(len(s)) / R % 4.2
hump = lambda a, b, p: np.where((t > a) & (t < b), np.sin(np.clip((t - a) / (b - a), 0, 1) * np.pi) ** p, 0)[:, None]
band = lambda lo, hi: sosfiltfilt(butter(2, [lo, hi], 'band', fs=R, output='sos'), np.vstack([s, s, s]), axis=0)[len(s):2 * len(s)]
air = lambda x: x / np.sqrt((x ** 2).mean())
b = air(s) * .22 + air(band(900, 4200)) * hump(.1, 1.5, 1.2) * .8 + air(band(300, 1500)) * hump(1.9, 3.7, 1.4) * 1.
write('suit', run_on(level(b, -27)), '64k')
def once(name, take, db, a=0., z=None):
    x = read(take); loud = np.abs(x).max(1); i = max(0, int(np.argmax(loud > loud.max() * .03)) - int(.01 * R)); x = x[i:]
    if z: x = x[:int(z * R)]
    f = int(.25 * R); x[-f:] *= np.linspace(1, 0, f)[:, None]; x[:200] *= np.linspace(0, 1, 200)[:, None]
    write(name, x * 10 ** (db / 20) / np.abs(x).max(), '80k')
once('dock', 'dock2', -3); once('thrust', 'thrust2', -5); once('float', 'float2', -8)
