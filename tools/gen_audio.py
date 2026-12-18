"""임시 효과음과 브금을 합성한다.

실행: python3 tools/gen_audio.py
결과: public/assets/audio/*.ogg, *.mp3
진짜 사운드가 생기면 같은 이름으로 덮어쓰면 된다.
"""
import os
import subprocess
import wave

import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'audio')
rng = np.random.default_rng(7)


def t(sec):
    return np.arange(int(sec * SR)) / SR


def env(n, attack=0.005, decay=0.2, curve=4.0):
    x = np.arange(n) / SR
    a = np.clip(x / max(attack, 1e-4), 0, 1)
    d = np.exp(-np.maximum(x - attack, 0) * curve / max(decay, 1e-4))
    return a * d


def lowpass(x, cutoff):
    # 1차 저역통과(반복 적용으로 기울기 강화)
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    prev = 0.0
    for i in range(len(x)):
        prev = (1 - a) * x[i] + a * prev
        y[i] = prev
    return y


def fft_filter(x, lo, hi):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    mask = ((f >= lo) & (f <= hi)).astype(float)
    return np.fft.irfft(X * mask, len(x))


def sweep_noise(sec, f0, f1, width=0.6):
    """주파수가 움직이는 대역 노이즈(휘두르는 소리)."""
    n = int(sec * SR)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    seg = 256
    for i in range(0, n, seg):
        p = i / n
        fc = f0 + (f1 - f0) * p
        lo, hi = fc * (1 - width / 2), fc * (1 + width / 2)
        chunk = noise[max(0, i - seg): i + seg * 2]
        filt = fft_filter(chunk, lo, hi)
        s = i - max(0, i - seg)
        out[i:i + seg] = filt[s:s + seg][: len(out[i:i + seg])]
    return out


def sine(freq, sec, phase=0.0):
    return np.sin(2 * np.pi * freq * t(sec) + phase)


def pitch_drop(f0, f1, sec, k=30.0):
    x = t(sec)
    f = f1 + (f0 - f1) * np.exp(-x * k)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def pad(x, sec):
    n = int(sec * SR)
    if len(x) >= n:
        return x[:n]
    return np.concatenate([x, np.zeros(n - len(x))])


def mix(*parts):
    n = max(len(p) for p in parts)
    return sum(pad(p, n / SR) for p in parts)


def reverb(x, sec=1.2, wet=0.25, circular=False):
    n = int(sec * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 5 / sec)
    ir = lowpass(ir, 5000)
    ir /= np.sqrt(np.sum(ir ** 2))
    L = len(x) + n
    y = np.fft.irfft(np.fft.rfft(x, L) * np.fft.rfft(ir, L), L)
    if circular:
        tail = y[len(x):]
        y = y[: len(x)].copy()
        y[: len(tail)] += tail
        return (1 - wet) * x + wet * y
    return (1 - wet) * np.concatenate([x, np.zeros(n)]) + wet * y


def write(name, x, peak=0.9):
    x = norm(x, peak)
    fade = int(0.004 * SR)
    x[-fade:] *= np.linspace(1, 0, fade)
    os.makedirs(OUT, exist_ok=True)
    wav = os.path.join(OUT, name + '.wav')
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    for ext, args in (('ogg', ['-c:a', 'libvorbis', '-q:a', '5']), ('mp3', ['-c:a', 'libmp3lame', '-b:a', '128k'])):
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, *args, os.path.join(OUT, f'{name}.{ext}')], check=True)
    os.remove(wav)
    print('wrote', name)


# ---------------- 효과음 ----------------

def sword_swing():
    s = sweep_noise(0.2, 2500, 900, 0.5) * env(int(0.2 * SR), 0.03, 0.15, 3)
    return reverb(s, 0.3, 0.15)


def sword_dash():
    s = sweep_noise(0.38, 3500, 700, 0.6) * env(int(0.38 * SR), 0.06, 0.3, 3)
    whistle = sine(2400, 0.38) * env(int(0.38 * SR), 0.05, 0.25, 4) * 0.15
    return reverb(s + whistle, 0.4, 0.2)


def metal(sec, base, partials=(1, 2.76, 4.12, 5.4)):
    x = sum(sine(base * p, sec, rng.random() * 6) / (i + 1) * env(int(sec * SR), 0.001, sec / (i + 1), 5)
            for i, p in enumerate(partials))
    return x


def sword_hit():
    click = rng.standard_normal(int(0.02 * SR)) * env(int(0.02 * SR), 0.0005, 0.01, 4)
    thud = pitch_drop(220, 90, 0.15) * env(int(0.15 * SR), 0.001, 0.1, 4)
    return reverb(mix(click * 0.7, metal(0.35, 1150) * 0.6, thud), 0.5, 0.2)


def sword_hit_heavy():
    click = rng.standard_normal(int(0.03 * SR)) * env(int(0.03 * SR), 0.0005, 0.02, 4)
    thud = pitch_drop(160, 55, 0.35) * env(int(0.35 * SR), 0.001, 0.25, 4)
    return reverb(mix(click, metal(0.5, 820) * 0.6, thud * 1.2), 0.8, 0.25)


def punch_swing():
    s = sweep_noise(0.11, 900, 400, 0.7) * env(int(0.11 * SR), 0.015, 0.08, 3)
    return s


def punch_hit():
    thud = pitch_drop(180, 70, 0.16, 40) * env(int(0.16 * SR), 0.001, 0.1, 5)
    slap = lowpass(rng.standard_normal(int(0.05 * SR)), 2500) * env(int(0.05 * SR), 0.0005, 0.03, 4)
    return mix(thud, slap * 1.5)


def punch_hit_heavy():
    thud = pitch_drop(140, 42, 0.45, 18) * env(int(0.45 * SR), 0.001, 0.35, 4)
    slap = lowpass(rng.standard_normal(int(0.08 * SR)), 1800) * env(int(0.08 * SR), 0.0005, 0.05, 4)
    x = np.tanh(mix(thud * 1.6, slap * 1.4) * 2.2)
    return reverb(x, 0.6, 0.2)


def punch_charge():
    n = int(0.26 * SR)
    rise = sweep_noise(0.26, 300, 1400, 0.5) * np.linspace(0.2, 1, n) ** 2
    tone = np.sin(2 * np.pi * np.cumsum(np.linspace(110, 330, n)) / SR) * np.linspace(0, 0.4, n)
    return rise + tone


PENTA = [293.66, 349.23, 392.0, 440.0, 523.25]  # D F G A C


def tao_cast():
    sec = 0.45
    chime = sum(sine(f * 2, sec) * env(int(sec * SR), 0.01 + i * 0.03, 0.3, 4) for i, f in enumerate([PENTA[0], PENTA[2], PENTA[4]]))
    air = sweep_noise(sec, 1800, 3800, 0.5) * env(int(sec * SR), 0.05, 0.3, 3) * 0.6
    return reverb(chime * 0.5 + air, 0.9, 0.35)


def tao_talisman():
    sec = 0.35
    flutter = sweep_noise(sec, 1200, 2200, 0.8) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 28 * t(sec)))) * env(int(sec * SR), 0.01, 0.25, 3)
    ping = sine(1760, sec) * env(int(sec * SR), 0.002, 0.2, 5) * 0.4
    return reverb(flutter + ping, 0.6, 0.3)


def tao_hit():
    sec = 0.5
    bell = metal(sec, 1320, (1, 2.0, 3.01, 4.2)) * 0.5
    burst = sweep_noise(0.12, 4000, 1500, 0.6) * env(int(0.12 * SR), 0.001, 0.08, 4)
    thud = pitch_drop(200, 90, 0.12) * env(int(0.12 * SR), 0.001, 0.08, 4) * 0.6
    return reverb(mix(bell, burst, thud), 0.8, 0.3)


def swap():
    sec = 0.09
    wood = (sine(820, sec) + 0.5 * sine(1640 * 1.02, sec)) * env(int(sec * SR), 0.0005, 0.04, 5)
    return wood


def perfect():
    sec = 0.6
    bell = (sine(2093, sec) + 0.4 * sine(3140, sec) + 0.2 * sine(4186, sec)) * env(int(sec * SR), 0.001, 0.4, 4)
    return reverb(bell, 0.7, 0.3)


def early():
    sec = 0.1
    return (sine(180, sec) + 0.3 * sine(270, sec)) * env(int(sec * SR), 0.001, 0.05, 5)


# ---------------- 브금 ----------------

def karplus(freq, sec, decay=0.996, bright=0.5):
    n = int(sec * SR)
    N = int(SR / freq)
    buf = rng.uniform(-1, 1, N)
    buf = lowpass(buf, 2000 + 6000 * bright)
    out = np.zeros(n)
    out[:N] = buf
    i = N
    while i < n:
        j = min(i + N, n)
        prev = out[i - N: j - N]
        prev1 = out[i - N - 1: j - N - 1] if i - N - 1 >= 0 else np.concatenate([[0], out[i - N: j - N - 1]])
        out[i:j] = decay * 0.5 * (prev + prev1[: len(prev)])
        i = j
    return out


def flute(freq, sec):
    x = t(sec)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5 * x) * np.clip(x / 0.4, 0, 1)
    tone = np.sin(2 * np.pi * np.cumsum(freq * vib) / SR) + 0.15 * np.sin(2 * np.pi * np.cumsum(2 * freq * vib) / SR)
    breath = fft_filter(rng.standard_normal(len(x)), freq * 0.8, freq * 3) * 0.25
    e = np.clip(x / 0.25, 0, 1) * np.clip((sec - x) / 0.5, 0, 1)
    return (tone + breath) * e


def drum(sec=0.6, f0=110, f1=48):
    body = pitch_drop(f0, f1, sec, 14) * env(int(sec * SR), 0.002, sec * 0.7, 4)
    skin = lowpass(rng.standard_normal(int(0.04 * SR)), 1200) * env(int(0.04 * SR), 0.001, 0.02, 4) * 0.5
    return mix(body, skin)


def bgm():
    bpm = 92
    beat = 60 / bpm
    bars = 16
    total = bars * 4 * beat
    n = int(total * SR)
    out = np.zeros(n)

    def place(sig, when, gain=1.0):
        i = int(when * SR) % n
        end = i + len(sig)
        if end <= n:
            out[i:end] += sig * gain
        else:
            k = n - i
            out[i:] += sig[:k] * gain
            out[: end - n] += sig[k:] * gain

    # 저음 드론(D, A)
    x = np.arange(n) / SR
    lfo = 0.6 + 0.4 * np.sin(2 * np.pi * x / total * 2)
    out += (np.sin(2 * np.pi * 73.42 * x) + 0.5 * np.sin(2 * np.pi * 110.0 * x) + 0.2 * np.sin(2 * np.pi * 146.83 * x)) * 0.10 * lfo

    # 북
    pattern = [0, 2, 2.75, 3.5]
    for b in range(bars):
        for k, p in enumerate(pattern):
            if b % 4 == 3 and k == 3:
                continue
            g = 0.55 if k == 0 else 0.35
            place(drum(0.6, 105 if k == 0 else 125, 50), (b * 4 + p) * beat, g)
        if b % 2 == 1:
            place(drum(0.2, 300, 180) * 0.4, (b * 4 + 3.75) * beat, 0.5)

    # 가야금 느낌 뜯는 소리: 마디마다 짧은 선율
    scale = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0]
    phrases = [
        [(0, 5, 1), (1, 4, 0.5), (1.5, 3, 0.5), (2, 2, 1.5)],
        [(0, 3, 0.5), (0.5, 4, 0.5), (1, 5, 1), (2.5, 7, 0.5), (3, 5, 1)],
        [(0, 6, 1.5), (1.5, 5, 0.5), (2, 4, 1), (3, 3, 1)],
        [(0, 2, 1), (1, 3, 1), (2, 0, 2)],
    ]
    for b in range(bars):
        if b < 2:
            continue
        ph = phrases[(b + (b // 8)) % len(phrases)]
        for (pos, deg, dur) in ph:
            f = scale[deg]
            note = karplus(f, max(1.2, dur * beat + 0.8), 0.9965, 0.35)
            place(note, (b * 4 + pos) * beat, 0.32)
            if dur >= 1 and b % 2 == 0:  # 농현 느낌으로 살짝 위 음을 겹침
                place(karplus(f * 1.0595, 0.6, 0.993, 0.2), (b * 4 + pos + 0.5) * beat, 0.08)

    # 대금 느낌 긴 음(후반 8마디)
    flute_line = [(8, 8, 293.66), (10, 6, 349.23), (12, 4, 392.0), (13, 6, 440.0)]
    for (bar, beats, f) in flute_line:
        place(flute(f, beats * beat), bar * 4 * beat, 0.12)

    # 바람 같은 노이즈
    wind = fft_filter(rng.standard_normal(n), 300, 1800) * (0.5 + 0.5 * np.sin(2 * np.pi * x / total * 3)) * 0.04
    out += wind

    out = reverb(out, 2.5, 0.3, circular=True)
    return out


if __name__ == '__main__':
    sfx = {
        'sword_swing': sword_swing, 'sword_dash': sword_dash, 'sword_hit': sword_hit, 'sword_hit_heavy': sword_hit_heavy,
        'punch_swing': punch_swing, 'punch_hit': punch_hit, 'punch_hit_heavy': punch_hit_heavy, 'punch_charge': punch_charge,
        'tao_cast': tao_cast, 'tao_talisman': tao_talisman, 'tao_hit': tao_hit,
        'swap': swap, 'perfect': perfect, 'early': early,
    }
    for name, fn in sfx.items():
        write(name, fn())
    write('bgm_training', bgm(), 0.8)
