#!/usr/bin/env python3
"""Make the human voices of the game: spoken lines, stop announcements, the babble of a crowd, laughter and coughs.

  W=<a work folder outside the repository>;  P="$W/venv/bin/python -I scripts/pack-voices.py --work $W"
  python3 -m venv $W/venv && $W/venv/bin/pip install numpy scipy soundfile onnxruntime piper-tts faster-whisper praat-parselmouth
  $P fetch          # models and recordings listed in scripts/voices/sources.json (about 2.5 GB, one at a time, checksums)
  $P speak [ids]    # speak the lines and the stops            -> $W/takes/*.wav + *.json
  $P check [ids]    # transcribe them and compare with the text -> $W/check.json; a take nobody can understand is not packed
  $P crowd [ids]    # beds and one-shots from the recordings    -> $W/beds/*.wav + *.json
  $P pack [ids]     # level, encode, write public/data/sounds/voices/ and public/data/spb/voices/ with their index.json
  $P index          # only who may say a line, where and when, from the lists into the index.json that are there

The texts are scripts/voices/lines-*.txt, stops-spb.tsv, the persons cast.json, the recordings sources.json; licences and
how they were checked: docs/sounds.md. Everything is seeded by the id of a line, so a second run gives the same files (Piper alone draws anew: the lines of Виктор).
Index format: src/audio/samples.js; the fields it does not know (who may say a line, where, when) are described in the
`about` of each index.
"""
import argparse, hashlib, json, math, os, re, subprocess, sys, time, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
LIST = os.path.join(HERE, 'voices')
OUT = {'general': os.path.join(HERE, '../public/data/sounds/voices'), 'spb': os.path.join(HERE, '../public/data/spb/voices')}
SR = 48000          # working rate
OUT_SR = 24000      # rate of the files: speech needs no more, and MP3 at 24 kHz holds up at 36 kbit/s
VOWELS = 'аеёиоуыэюя'
TARGET = -20.0      # loudness of a line in its file, K-weighted dB of the parts that sound
PEAK = -2.5         # dBFS, limiter

np = sf = sg = None


def need():
    """The heavy imports, only for the steps that use them."""
    global np, sf, sg
    import numpy, soundfile, scipy.signal
    np, sf, sg = numpy, soundfile, scipy.signal


def seed(s):
    return zlib.crc32(s.encode('utf-8'))


# ------------------------------------------------------------------ the lists

DEFAULT = {'season': 'any', 'hours': '8-22', 'weather': 'any', 'mood': 'neutral', 'loud': 'talk', 'role': 'passer', 'fx': 'none', 'near': '', 'join': '', 'days': '', 'pair': ''}


def read_lines():
    """Both lists: [{id, pack, where, ..., turns: [(who, text, cuts_in)]}]"""
    out = []
    for pack in ('general', 'spb'):
        cur = None
        for n, raw in enumerate(open(f'{LIST}/lines-{pack}.txt', encoding='utf-8'), 1):
            s = raw.strip()
            if not s or s.startswith('#'):
                continue
            if s.startswith('@'):
                f = [x.strip() for x in s[1:].split('|')]
                cur = dict(DEFAULT, id='say-' + f[0], pack=pack, where=[x.strip() for x in f[1].split(',')], turns=[], at=f'lines-{pack}.txt:{n}')
                for kv in (f[2].split() if len(f) > 2 else []):
                    k, v = kv.split('=', 1)
                    cur[k] = v
                out.append(cur)
            else:
                who, text = s.split(':', 1)
                text = text.strip()
                cur['turns'].append((who.strip(), text.lstrip('&').strip(), text.startswith('&')))
    for l in out:
        if 'kind' not in l:
            l['kind'] = 'talk' if len(l['turns']) > 1 else 'phone' if l['id'].startswith('say-phone') else 'solo'
    seen = [l['id'] for l in out]
    assert len(seen) == len(set(seen)), 'two lines of one id'
    return out


def read_stops():
    out = []
    for s in open(f'{LIST}/stops-spb.tsv', encoding='utf-8'):
        if s.strip() and not s.startswith('#'):
            names, text = s.rstrip('\n').split('\t')
            names = [x.strip(' ') for x in names.split(' | ')]
            out.append(dict(DEFAULT, id='stop-%08x' % seed(text.replace('+', '')), pack='spb', where=['transit'], role='announcer', kind='stop', fx='pa', hours='5-1', names=names, turns=[('Диктор', text, False)], at=names[0]))
    return out


def plain(text):
    """The text for people (and for the recogniser): without marks."""
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]*>', ' ', text)).replace('+', '').replace('^', '').replace('~', '').replace('_', '').strip()


# ------------------------------------------------------------------ downloads

ZENODO = 'https://zenodo.org/records/4060432/files/FSD50K.'
VOLUMES = {'dev': 5 * [3221225472] + [2306663327], 'eval': [3221225472, 3037675767]}


def get(url, span=None):
    for k in range(5):
        p = subprocess.run(['curl', '-sLf', '-m', '1800', '-A', 'sound-collector/1.0', *(['-r', f'{span[0]}-{span[1]}'] if span else []), url], capture_output=True)
        if p.returncode == 0 and (not span or len(p.stdout) == span[1] - span[0] + 1):
            return p.stdout
        time.sleep(10 * (k + 1))
    raise SystemExit(f'{url} does not come')


def fetch(W):
    """Models and recordings, one at a time. They are data: nothing of them is executed."""
    src = json.load(open(f'{LIST}/sources.json', encoding='utf-8'))
    for url, to, sha in src['downloads']:
        f = f'{W}/{to}'
        if not os.path.exists(f):
            os.makedirs(os.path.dirname(f), exist_ok=True)
            b = get(url)
            assert hashlib.sha256(b).hexdigest() == sha, f'{url} has changed'
            open(f, 'wb').write(b)
            print(to, len(b), flush=True)
            time.sleep(1)
    os.makedirs(f'{W}/dl/fsd', exist_ok=True)
    for i, c in src['fsd50k'].items():
        f = f'{W}/dl/fsd/{i}.wav'
        if os.path.exists(f):
            continue
        part, vol, off, packed, full, method = c['at']
        need_, buf = 230 + packed, b''
        while len(buf) < need_ and vol < len(VOLUMES[part]):
            last = vol == len(VOLUMES[part]) - 1
            end = min(VOLUMES[part][vol] - 1, off + need_ - len(buf) - 1)
            buf += get(f'{ZENODO}{part}_audio.{"zip" if last else "z%02d" % (vol + 1)}', (off, end))
            vol, off = vol + 1, 0
        assert buf[:4] == b'PK\x03\x04', i
        s = 30 + int.from_bytes(buf[26:28], 'little') + int.from_bytes(buf[28:30], 'little')
        b = zlib.decompress(buf[s:s + packed], -15) if method == 8 else buf[s:s + packed]
        assert len(b) == full, i
        open(f, 'wb').write(b)
        print(f'fsd50k {i}', full, flush=True)
        time.sleep(0.5)


# ------------------------------------------------------------------ speech

CLITIC = set('а и но да же ли бы б ж на не ни в во с со к ко у о об от до по за из для при под над без про или что как то'.split())


def stress(text):
    """'+' before the only vowel of the short words that carry weight, and before every ё; `_` leaves a word alone."""
    def word(m):
        w = m.group(0)
        if '+' in w or '^' in w or '_' in w:
            return w
        low = w.lower()
        v = [i for i, c in enumerate(low) if c in VOWELS]
        if 'ё' in low:
            i = low.index('ё')
            return w[:i] + '+' + w[i:]
        if len(v) == 1 and low.replace('~', '') not in CLITIC:
            return w[:v[0]] + '+' + w[v[0]:]
        return w
    return re.sub(r'[А-Яа-яёЁ+^~_]+', word, text).replace('_', '')


class Silero:
    """Silero v5 CIS base (MIT) as three ONNX graphs; our own runner, no code of the model is executed."""

    def __init__(self, folder):
        import onnxruntime as ort
        o = ort.SessionOptions()
        o.intra_op_num_threads = 2
        o.add_session_config_entry('session.intra_op.allow_spinning', '0')
        s = lambda f: ort.InferenceSession(f'{folder}/{f}.opt.onnx', o, providers=['CPUExecutionProvider'])
        self.acoustic, self.vocoder, self.istft = s('acoustic'), s('vocoder'), s('istft')
        j = json.load(open(f'{folder}/frontend.json', encoding='utf-8'))
        self.sym, self.spk = j['symbol_to_id'], j['speaker_to_id']

    def say(self, text, speaker, rate, pitch):
        t = '|' + text + '~'
        seq = np.array([[self.sym[c] for c in t]], np.int64)
        pad = lambda v: np.concatenate([v[:1], v, v[-1:]]).astype(np.float32)[None]
        mel, dur = self.acoustic.run(None, {'sequence': seq, 'speaker_ids': np.array([self.spk[speaker]], np.int64), 'durs_rate': pad(rate), 'pitch_coefs': pad(pitch)})
        m, x, y = self.vocoder.run(None, {'mel': mel})
        a = self.istft.run(None, {'mag': m, 'x': x, 'y': y})[0][0]
        return a.astype(np.float64), np.cumsum(dur[0]) * 0.0125


# how a voice changes with effort: factors on pitch (woman or child, man) and speed, treble shelf in dB, squeeze 0..1
EFFORT = {
    'quiet': (0.95, 0.94, 0.94, -4, 0.0),
    'talk': (1.03, 1.05, 1.0, 1, 0.15),
    'raised': (1.12, 1.18, 0.97, 4, 0.35),
    'shout': (1.26, 1.42, 0.86, 7, 0.7),
}


def f0_track(a):
    import parselmouth
    return parselmouth.Sound(a, SR).to_pitch(0.01, 65, 700)


def say_silero(tts, text, p, loud, rng):
    """One phrase without pauses. Melody: the model's own, made livelier by the person's k, with our jumps and lengths."""
    marked = stress(text).lower()
    chars, jump, long = [], [], []
    for c in marked:
        if c == '^':
            jump.append(len(chars))
        elif c == '~':
            long.append(len(chars) - 1)
        elif c in tts.sym:
            chars.append(c)
        elif c in '«»"()':
            pass
        else:
            raise ValueError(f'the model does not know "{c}" in {text}')
    t = ''.join(chars)
    n = len(t)
    pf, pm, r, _, _ = EFFORT[loud]
    base = p.get('pitch', 1) * (pm if p['sex'] == 'm' else pf)
    rate = np.full(n, p.get('rate', 1) * r * (1 + 0.04 * rng.uniform(-1, 1)))
    pitch = np.ones(n)
    shake = p.get('shake', 0)
    if shake:
        pitch *= 1 + shake * rng.uniform(-1, 1, n)
        rate *= 1 + 2 * shake * rng.uniform(-1, 1, n)
    for i in long:
        rate[i] *= 0.42
    k = p.get('k', 1.22) - 1
    if k > 0:
        a, ends = tts.say(t, p['spk'], rate, pitch * base)
        tr = f0_track(a)
        f = np.array([tr.get_value_at_time((ends[i] + ends[i + 1]) / 2) for i in range(n)])
        ok = np.isfinite(f)
        if ok.sum() > 3:
            med = np.median(f[ok])
            f = np.interp(np.arange(n), np.flatnonzero(ok), f[ok])
            pitch *= np.clip(np.convolve(np.pad(f / med, 1, 'edge'), [.25, .5, .25], 'valid') ** k, 0.84, 1.2)
    for i in jump:                       # the Russian yes-or-no question: up on one syllable, down after it
        pitch[max(0, i - 1):i + 3] *= 1.3
        e = i + 3
        while e < n and t[e] not in ',.?!':
            pitch[e] *= 0.87
            e += 1
    a, _ = tts.say(t, p['spk'], rate, pitch * base)
    return a


RECIPE = 4        # raise it when the code below changes the sound of a take: then all are spoken again
PIPER = {}


def say_piper(folder, text, p, loud, rng):
    from piper_tts import PiperVoice, SynthesisConfig
    v = p['spk']
    if v not in PIPER:
        PIPER[v] = PiperVoice.load(f'{folder}/ru_RU-{v}-medium.onnx')
    # the marks of the lists -> acute accents, which its phonemiser understands
    t = re.sub(r'\^?\+(.)', lambda m: m.group(1) + '\u0301', stress(text).replace('ё', '\u0000')).replace('\u0301\u0000', '\u0000').replace('+\u0000', 'ё').replace('\u0000', 'ё').replace('^', '').replace('~', '')
    r = p.get('rate', 1) * EFFORT[loud][2] * (1 + 0.04 * rng.uniform(-1, 1))
    x = np.concatenate([c.audio_float_array for c in PIPER[v].synthesize(t, SynthesisConfig(length_scale=1 / r, noise_scale=0.5, noise_w_scale=0.6))]).astype(np.float64)
    return sg.resample_poly(x, 320, 147)


RAW = {}


def read_audio(W, src):
    """A recording as mono at the working rate, by its name in sources.json (`fsd50k-1`, `aporee-1_2`), or `own-whistle`."""
    if src not in RAW:
        RAW[src] = whistles() if src == 'own-whistle' else read_stereo(W, src, None).mean(1)
    return RAW[src]


def whistles():
    """Somebody calls a friend by whistling through his fingers: four calls, one a second and a half. Drawn, not recorded:
    a whistle is one tone that wavers a little, a trace of its overtones, and breath round it."""
    calls = [                                              # (seconds, Hz) of the bends; None: a breath between two notes
        [(0, 2150), (0.05, 2380), (0.15, 2420), None, (0.27, 2180), (0.32, 2420), (0.5, 2440), (0.56, 2300)],
        [(0, 2050), (0.07, 2500), (0.5, 2540), (0.62, 2420), (0.72, 1980)],
        [(0, 1650), (0.12, 1750), (0.34, 2500), (0.5, 2580)],
        [(0, 2450), (0.05, 2640), (0.24, 2620), None, (0.33, 1900), (0.38, 2020), (0.68, 1990), (0.76, 1840)],
    ]
    rng = np.random.default_rng(seed('own-whistle'))
    slow = lambda n, hz: np.interp(np.arange(n) * hz / SR, np.arange(int(n * hz / SR) + 2), rng.standard_normal(int(n * hz / SR) + 2))
    out = np.zeros(int(1.5 * len(calls) * SR))
    for k, call in enumerate(calls):
        notes, cur = [], []
        for p in call + [None]:
            if p:
                cur.append(p)
            elif cur:
                notes, cur = notes + [cur], []
        for note in notes:
            t0, t1 = note[0][0], note[-1][0]
            n = int((t1 - t0) * SR)
            t = t0 + np.arange(n) / SR
            f = np.interp(t, *zip(*note))
            f = np.convolve(np.pad(f, 720, 'edge'), np.hanning(1441) / np.hanning(1441).sum(), 'valid')
            f = f * (1 + 0.003 * np.sin(2 * np.pi * 5.6 * t) + 0.0035 * slow(n, 45))
            ph = 2 * np.pi * np.cumsum(f) / SR
            y = np.sin(ph) + 0.03 * np.sin(2 * ph + 1) + 0.012 * np.sin(3 * ph + 2)
            env = np.minimum(1, np.minimum(np.arange(n) / (0.022 * SR), np.arange(n)[::-1] / (0.05 * SR))) ** 1.3
            y *= env * (1 + 0.09 * slow(n, 28))
            c = float(np.mean(f))
            air = band(rng.standard_normal(n), 0.72 * c, 1.5 * c) * 0.11 + band(rng.standard_normal(n), 900, 9000) * 0.012
            y += air * np.minimum(1, env * 1.5)
            i = int((1.5 * k + 0.05 + t0) * SR)
            out[i:i + n] += 0.25 * y
    return out


def shift(a, s):
    """Everything up by s: pitch and formants (the speaker was asked to talk slower before, so the tempo stays)."""
    if abs(s - 1) < 1e-3:
        return a
    from fractions import Fraction
    f = Fraction(1 / s).limit_denominator(60)
    return sg.resample_poly(a, f.numerator, f.denominator)


def biquad(kind, f, gain=0.0, q=0.707, sr=SR):
    A = 10 ** (gain / 40)
    w = 2 * math.pi * f / sr
    c, al = math.cos(w), math.sin(w) / (2 * q)
    if kind == 'peak':
        b, a = [1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A]
    else:
        r = 2 * math.sqrt(A) * al
        s = 1 if kind == 'high' else -1
        b = [A * ((A + 1) + s * (A - 1) * c + r), -2 * s * A * ((A - 1) + s * (A + 1) * c), A * ((A + 1) + s * (A - 1) * c - r)]
        a = [(A + 1) - s * (A - 1) * c + r, 2 * s * ((A - 1) - s * (A + 1) * c), (A + 1) - s * (A - 1) * c - r]
    b, a = np.array(b) / a[0], np.array(a) / a[0]
    return np.concatenate([b, a])[None]


def eq(x, *bands):
    return sg.sosfilt(np.concatenate([biquad(*b) for b in bands]), x, axis=0)


def band(x, lo, hi, n=2, sr=SR):
    if lo:
        x = sg.sosfilt(sg.butter(n, lo, 'high', fs=sr, output='sos'), x, axis=0)
    if hi and hi < sr / 2:
        x = sg.sosfilt(sg.butter(n, hi, 'low', fs=sr, output='sos'), x, axis=0)
    return x


def squeeze(x, amount, sr=SR):
    """A gentle compressor: a raised voice is even."""
    if amount <= 0:
        return x
    e = np.sqrt(sg.sosfiltfilt(sg.butter(1, 12, fs=sr, output='sos'), x * x).clip(1e-9))
    ref = np.percentile(e, 90)
    return x * (np.maximum(e, ref * 0.02) / ref) ** (-0.5 * amount)


def loudness(x, sr=SR):
    """K-weighted level of the parts that sound (blocks no more than 12 dB under the mean of those above -60), dB."""
    if x.ndim > 1:
        return 10 * math.log10(sum(10 ** (loudness(x[:, c], sr) / 10) for c in range(x.shape[1])) / x.shape[1])
    y = sg.sosfilt(np.concatenate([biquad('high', 1681, 4, 0.707, sr), sg.butter(2, 38, 'high', fs=sr, output='sos')]), x)
    b = max(1, int(sr * 0.1))
    p = np.array([np.mean(y[i:i + b] ** 2) for i in range(0, max(1, len(y) - b // 2), b // 2)]) + 1e-12
    p = p[p > 1e-6] if (p > 1e-6).any() else p
    g = p[p > p.mean() * 10 ** -1.2]
    return 10 * math.log10(g.mean())


def level(x, target, peak=PEAK, sr=SR):
    """Bring to the loudness, then hold the peaks with a smooth limiter."""
    x = x * 10 ** ((target - loudness(x, sr)) / 20)
    lim = 10 ** (peak / 20)
    e = np.abs(x) if x.ndim == 1 else np.abs(x).max(1)
    if e.max() > lim:
        n = int(sr * 0.004) | 1
        g = np.minimum(1, lim / np.maximum(e, 1e-9))
        from scipy.ndimage import minimum_filter1d, uniform_filter1d
        g = uniform_filter1d(minimum_filter1d(g, 2 * n), n)
        x = x * (g if x.ndim == 1 else g[:, None])
    return np.clip(x, -lim, lim)


def trim(a, thr=-42, pad=0.03):
    b = int(SR * 0.01)
    e = np.array([np.sqrt(np.mean(a[i:i + b] ** 2)) for i in range(0, len(a) - b, b)])
    on = np.flatnonzero(e > e.max() * 10 ** (thr / 20))
    if not len(on):
        return a
    i, j = max(0, on[0] * b - int(pad * SR)), min(len(a), (on[-1] + 1) * b + int(2 * pad * SR))
    a = a[i:j].copy()
    n = int(0.012 * SR)
    a[:n] *= np.linspace(0, 1, n)
    a[-n:] *= np.linspace(1, 0, n)
    return a


def hall(x, seconds, wet, rng):
    n = int(seconds * SR)
    ir = rng.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n)
    ir = band(ir, 200, 4500)
    ir[:int(0.02 * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2))
    y = np.zeros(len(x) + n)
    y[:len(x)] = x
    return y + wet * sg.fftconvolve(x, ir)[:len(y)] if len(x) + n - 1 >= len(y) else y + wet * np.pad(sg.fftconvolve(x, ir), (0, 1))[:len(y)]


def loudspeaker(x, fx, rng):
    if fx == 'megaphone':                 # a horn: a narrow band, a hard middle, a driven membrane
        x = band(squeeze(x, 1.0), 480, 3600, 3)
        x = eq(x, ('peak', 1700, 7, 1.2), ('peak', 2900, 4, 2.0))
        x = x / np.percentile(np.abs(x), 99.5)
        return band(np.tanh(2.6 * x + 0.25) - math.tanh(0.25), 400, 4200)
    if fx == 'amp':                       # the box on a boat
        x = eq(band(squeeze(x, 0.8), 190, 6500), ('peak', 2200, 3, 1.0), ('peak', 420, 2, 1.0))
        x = x / np.percentile(np.abs(x), 99.5)
        return np.tanh(1.3 * x)
    if fx == 'pa':                        # the ceiling speakers of a tram
        x = eq(band(squeeze(x, 0.7), 230, 6000), ('peak', 1500, 2.5, 0.9))
        x = x / np.percentile(np.abs(x), 99.5)
        return np.tanh(1.1 * x)
    if fx == 'hall':                      # the vestibule of the metro
        x = eq(band(squeeze(x, 0.7), 230, 5500), ('peak', 1500, 2.5, 0.9))
        return hall(x, 1.6, 0.35, rng)
    return x


def breath_in(W, sex, rng):
    """A soft intake of breath (recordings, CC0), about 30 dB under the voice."""
    ids = json.load(open(f'{LIST}/sources.json', encoding='utf-8'))['breaths']
    c = ids[rng.integers(len(ids))]
    a = read_audio(W, c['src'])[int(c['cut'][0] * SR):int(c['cut'][1] * SR)]
    n = len(a)
    a = band(a, 350, 7000) * np.sin(np.pi * np.linspace(0.02, 0.98, n)) ** 0.6
    a = shift(a, {'m': 1.0, 'f': 1.12, 'c': 1.3}[sex] * rng.uniform(0.95, 1.1))
    return a / np.sqrt(np.mean(a ** 2))


def speak(W, ids):
    need()
    cast = json.load(open(f'{LIST}/cast.json', encoding='utf-8'))['persons']
    tts = Silero(f'{W}/dl/silero_onnx')
    os.makedirs(f'{W}/takes', exist_ok=True)
    total = 0
    for l in read_lines() + read_stops():
        if ids and l['id'] not in ids and l['id'].replace('say-', '', 1) not in ids and l['kind'] not in ids:
            continue
        # what is heard, not when and where it may be said
        what = [l[k] for k in ('id', 'kind', 'turns', 'loud', 'fx', 'role')]
        key = hashlib.sha1(json.dumps([RECIPE, what, [cast[w] for w, _, _ in l['turns']]], ensure_ascii=False).encode()).hexdigest()[:12]
        f = f'{W}/takes/{l["id"]}'
        if os.path.exists(f + '.json') and json.load(open(f + '.json', encoding='utf-8')).get('key') == key:
            continue
        rng = np.random.default_rng(seed(l['id']))
        mix, turns, t = np.zeros(0), [], 0.0
        for who, text, cuts in l['turns']:
            p = cast[who]
            s = p.get('shift', 1)
            loud = l['loud']
            parts = []
            pieces = re.split(r'<([\d.]+)>', text)
            for i in range(0, len(pieces), 2):
                phrase = pieces[i].strip()
                if not phrase:
                    continue
                q = dict(p, pitch=p.get('pitch', 1) / s, rate=p.get('rate', 1) / s)
                a = say_piper(f'{W}/dl/piper', phrase, q, loud, rng) if p.get('engine') == 'piper' else say_silero(tts, phrase, q, loud, rng)
                a = trim(shift(a, s))
                a /= 10 ** (loudness(a) / 20)
                gap = float(pieces[i + 1]) * rng.uniform(0.9, 1.15) if i + 1 < len(pieces) else 0.0
                parts.append((a, gap))
            v = np.concatenate([np.concatenate([a, np.zeros(int(g * SR))]) for a, g in parts])
            _, _, _, tilt, sq = EFFORT[loud]
            v = eq(band(v, 85 if p['sex'] == 'm' else 130, 0), ('peak', 260, -2.5, 0.9), ('high', 1700, tilt, 0.6))
            v = squeeze(v, sq)
            v /= 10 ** (loudness(v) / 20)
            v *= 10 ** (rng.uniform(-1.2, 1.2) / 20) * (0.8 if p['sex'] == 'c' else 1)
            # air before a long phrase and in its longer pauses
            lead = 0
            if l['role'] != 'announcer' and l['kind'] != 'stop':
                air, at = np.zeros(len(v)), 0
                for i, (a, g) in enumerate(parts):
                    at += len(a)
                    if g >= 0.28 and i + 1 < len(parts) and (g < 0.55 or rng.random() < 0.5):
                        b = breath_in(W, p['sex'], rng) * 10 ** (-27 / 20)
                        e = at + int(g * SR) - int(0.02 * SR)
                        b = b[-min(len(b), int(g * SR * 0.85)):]
                        air[e - len(b):e] += b
                    at += int(g * SR)
                v = v + air
                if len(v) > 2.2 * SR and rng.random() < 0.7:
                    b = breath_in(W, p['sex'], rng) * 10 ** (-27 / 20)
                    lead = len(b) + int(0.03 * SR)
                    v = np.concatenate([b, np.zeros(lead - len(b)), v])
            gap = -0.12 if cuts else rng.uniform(0.1, 0.42)
            if l['kind'] == 'child' and not cuts:
                gap *= 0.7
            start = max(0, int((t + gap) * SR) - lead) if turns else 0        # one breathes in while the other still talks
            end = start + len(v)
            if end > len(mix):
                mix = np.pad(mix, (0, end - len(mix)))
            mix[start:end] += v
            turns.append({'who': who, 'sex': p['sex'], 'age': p['age'], 't': [round((start + lead) / SR, 2), round(end / SR, 2)], 'text': plain(text)})
            t = end / SR
        mix = level(loudspeaker(mix, l['fx'], rng), TARGET)
        sf.write(f'{W}/takes/{l["id"]}.wav', mix, SR, subtype='PCM_16')
        with open(f + '.json', 'w', encoding='utf-8') as h:
            json.dump({'key': key, 'turns': turns, 'dur': len(mix) / SR}, h, ensure_ascii=False)
        total += len(mix) / SR
        print(f'{l["id"]:28s} {len(mix) / SR:5.1f} s', flush=True)
    print(f'{total:.0f} s')


# ------------------------------------------------------------------ can it be understood?

def words(t):
    t = t.lower().replace('ё', 'е')
    t = re.sub(r'[^а-яa-z0-9 ]+', ' ', t.replace('-', ' '))
    return t.split()


def distance(a, b):
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1]


def digits(t):
    """Numbers the recogniser writes in figures -> words, only those the lists use."""
    N = {'2': 'две', '3': 'три', '4': 'четыре', '5': 'пять', '7': 'семь', '8': 'восьмая', '9': 'девятая', '10': 'десять', '15': 'пятнадцать', '20': 'двадцать', '22': 'двадцать второй',
         '23': 'двадцать три', '30': 'тридцать', '40': 'сорок', '47': 'сорок семь', '101': 'сто один', '122': 'сто двадцать два', '96': 'девяносто шесть', '100': 'сто', '7000': 'семи тысяч', '7 тысяч': 'семи тысяч', '47,5': 'сорок семь с половиной', '101,5': 'сто один с половиной', '122,5': 'сто двадцать два с половиной'}
    t = re.sub(r'\bII\b', 'второй', t)
    O = {'1': 'первая', '2': 'вторая', '3': 'третья', '4': 'четвертая', '5': 'пятая', '6': 'шестая', '7': 'седьмая', '8': 'восьмая', '9': 'девятая', '10': 'десятая', '11': 'одиннадцатая', '12': 'двенадцатая', '13': 'тринадцатая', '14': 'четырнадцатая', '15': 'пятнадцатая', '16': 'шестнадцатая', '17': 'семнадцатая', '18': 'восемнадцатая', '19': 'девятнадцатая'}
    t = re.sub(r'(\d+)(-я|(?= и \d+ лини)|(?= лини))', lambda m: O.get(m.group(1), m.group(0)), t)
    for k in sorted(N, key=len, reverse=True):
        t = re.sub(r'(?<![\d,])' + re.escape(k) + r'(?![\d,]\d|\d)', N[k], t)
    return t


def recogniser(W, name):
    from faster_whisper import WhisperModel
    return WhisperModel(f'{W}/dl/{name}', device='cpu', compute_type='int8', cpu_threads=3)


def transcribe(m, x, sr, beam=2, vad=False):
    g = math.gcd(16000, sr)
    y = sg.resample_poly(x.mean(1) if x.ndim > 1 else x, 16000 // g, sr // g).astype(np.float32)
    s = list(m.transcribe(y, language='ru', beam_size=beam, condition_on_previous_text=False, vad_filter=vad)[0])
    n = sum(q.end - q.start for q in s) or 1
    return ' '.join(q.text.strip() for q in s), sum(q.avg_logprob * (q.end - q.start) for q in s) / n


def check(W, ids, model):
    need()
    path = f'{W}/check.json'
    done = json.load(open(path)) if os.path.exists(path) else {}
    m = recogniser(W, model)
    t0 = time.time()
    for l in read_lines() + read_stops():
        i = l['id']
        if ids and i not in ids and i.replace('say-', '', 1) not in ids and l['kind'] not in ids and not (ids == ['bad'] and done.get(i, {}).get('cer', 1) > 0.08):
            continue
        f = f'{W}/takes/{i}.wav'
        if not os.path.exists(f):
            continue
        h = hashlib.sha1(open(f, 'rb').read()).hexdigest()[:12]
        if done.get(i, {}).get('sha') == h and (done[i]['model'] == model or done[i]['cer'] <= 0.08):
            continue
        x, sr = sf.read(f)
        heard, lp = transcribe(m, x, sr)
        want = ' '.join(plain(t) for _, t, _ in l['turns'])
        a, b = words(want), words(digits(heard))
        if l['kind'] == 'stop' and distance(''.join(a), ''.join(b)) > 0.08 * len(''.join(a)):
            # one word alone is hard for a recogniser: listen to it as the passenger does, after "Следующая остановка"
            y, _ = sf.read(f'{W}/takes/say-pa-next.wav')
            heard, lp = transcribe(m, np.concatenate([y, np.zeros(int(0.1 * sr)), x]), sr)
            b = words(digits(re.sub(r'^\W*следующая остановка\W*', '', heard, flags=re.I)))
        old = done.get(i, {})
        r = {'sha': h, 'model': model, 'wer': round(distance(a, b) / max(1, len(a)), 3), 'cer': round(distance(''.join(a), ''.join(b)) / max(1, len(''.join(a))), 3), 'lp': round(lp, 2), 'want': want, 'heard': heard}
        done[i] = r
        print(f'{"  " if r["cer"] <= 0.08 else "! "}{i:28s} cer {r["cer"]:.2f} wer {r["wer"]:.2f} {time.time() - t0:5.0f} s  {heard if r["cer"] > 0.03 else ""}', flush=True)
        json.dump(done, open(path, 'w'), ensure_ascii=False, indent=0)


# ------------------------------------------------------------------ the crowd

def place(x, az, d, rng):
    """One mono voice at an azimuth (-1 left .. 1 right) and distance: two ears, air, 1/d. -> (n, 2) and its send to the reverb."""
    x = band(x, 160, max(2600, 9000 - 260 * d))
    x = x * (2 / max(2.0, d))
    lag = int(abs(az) * 0.00055 * SR)
    far = band(x, 0, 2600 if abs(az) > 0.3 else 6000, 1) * 10 ** (-7 * abs(az) / 20)
    out = np.zeros((len(x) + lag, 2))
    near = 0 if az < 0 else 1
    out[:len(x), near] = x
    out[lag:, 1 - near] = far
    return out


def add_ring(ring, x, at):
    """Add with wrap-around: what runs over the end of a loop goes on at its beginning, so there is no seam."""
    i = np.arange(at, at + len(x)) % len(ring)
    np.add.at(ring, i, x)


def ring_reverb(ring, seconds, rng, lo, hi):
    n = len(ring)
    out = np.zeros_like(ring)
    for c in range(ring.shape[1]):
        m = min(n, int(seconds * SR * 1.2))
        ir = rng.standard_normal(m) * np.exp(-6.9 * np.arange(m) / (seconds * SR))
        ir[:int(0.012 * SR)] = 0
        ir = band(ir, lo, hi)
        ir /= np.sqrt(np.sum(ir ** 2))
        out[:, c] = np.fft.irfft(np.fft.rfft(ring[:, c]) * np.fft.rfft(ir, n), n)
    return out


class Talkers:
    """Read sentences of Common Voice (ru, CC0), chopped into bits of half a second to two seconds."""

    def __init__(self, W, rng):
        import csv, io, tarfile
        rows = list(csv.DictReader(open(f'{W}/dl/cv/dev.tsv', encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE))
        by = {}
        for r in rows:
            if int(r['up_votes']) >= 2 and int(r['down_votes']) == 0:
                by.setdefault(r['client_id'], []).append(r)
        who = [k for k in sorted(by) if len(by[k]) >= 3]
        women = [k for k in who if by[k][0]['gender'].startswith('female')]
        rest = [k for k in who if k not in women]
        rng.shuffle(rest)
        who = women + rest[:max(0, 130 - len(women))]
        want = {}
        for k in who:
            for r in by[k][:6]:
                want['ru_dev_0/' + r['path']] = k
        self.bits = {}
        cache = f'{W}/work/bits.npz'
        if os.path.exists(cache):
            z = np.load(cache)
            for key in z.files:
                self.bits.setdefault(key.split('/')[0], []).append(z[key].astype(np.float64) / 32767)
        else:
            keep, num = {}, {k: str(i) for i, k in enumerate(who)}
            with tarfile.open(f'{W}/dl/cv/ru_dev_0.tar') as t:
                for m in t:
                    if m.name not in want:
                        continue
                    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', 'pipe:0', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], input=t.extractfile(m).read(), capture_output=True).stdout
                    x = band(np.frombuffer(raw, np.float32).astype(np.float64), 140, 8000)
                    for b in self.chop(x):
                        k = num[want[m.name]]
                        keep[f'{k}/{len(keep)}'] = np.clip(b * 32767, -32767, 32767).astype(np.int16)
            np.savez_compressed(cache, **keep)
            for key, v in keep.items():
                self.bits.setdefault(key.split('/')[0], []).append(v.astype(np.float64) / 32767)
        self.ids = [k for k in sorted(self.bits, key=int) if len(self.bits[k]) >= 4]
        # voice height, to have as many women as men: the clips say it for a part of the speakers only
        import parselmouth
        self.f0 = {}
        for k in self.ids:
            f = parselmouth.Sound(np.concatenate(self.bits[k][:3]), SR).to_pitch(0.02, 65, 500).selected_array['frequency']
            self.f0[k] = float(np.median(f[f > 0])) if (f > 0).any() else 120.0
        self.high = [k for k in self.ids if self.f0[k] > 165]
        self.low = [k for k in self.ids if self.f0[k] <= 165]

    @staticmethod
    def chop(x):
        b = int(SR * 0.02)
        e = np.array([np.sqrt(np.mean(x[i:i + b] ** 2)) for i in range(0, len(x) - b, b)]) + 1e-7
        top, floor = np.percentile(e, 92), np.percentile(e, 8)
        if 20 * math.log10(top / floor) < 32:            # a noisy room adds up when fifty of them are mixed
            return
        g = np.clip((20 * np.log10(e / top) + 34) / 10, 0, 1)
        g = np.convolve(np.pad(g, 2, 'edge'), np.ones(5) / 5, 'valid')
        x = x[:len(e) * b] * np.interp(np.arange(len(e) * b) / b, np.arange(len(e)) + 0.5, g)
        i = int(np.argmax(e > top * 0.1))
        rng = np.random.default_rng(len(x))
        while i < len(e) - 25:
            want = int(rng.uniform(0.5, 2.0) / 0.02)
            lo, hi = i + max(20, want - 12), min(len(e), i + want + 12)
            if lo >= hi:
                break
            j = lo + int(np.argmin(e[lo:hi]))
            y = x[i * b:j * b].copy()
            r = np.sqrt(np.mean(y ** 2))
            if r > top * 0.25:
                n = int(0.008 * SR)
                y[:n] *= np.linspace(0, 1, n)
                y[-n:] *= np.linspace(1, 0, n)
                yield y / r * 0.08
            i = j


def crowd_layer(T, L, spec, rng):
    """Groups of two to four who take turns. -> dry ring, ring sent to the reverb."""
    dry, send = np.zeros((L, 2)), np.zeros((L, 2))
    used = set()
    for g in range(spec['groups']):
        d = math.exp(rng.uniform(math.log(spec['near']), math.log(spec['far'])))
        az = rng.uniform(-1, 1)
        size = int(rng.integers(2, 5))
        people = []
        for _ in range(size):
            pool = T.high if rng.random() < 0.55 else T.low
            free = [k for k in pool if k not in used] or pool
            k = free[rng.integers(len(free))]
            used.add(k)
            # a lively voice is a little higher and quicker than a reading one; high voices of children among them
            people.append((k, rng.uniform(1.02, 1.12) * spec.get('up', 1), az + rng.uniform(-0.15, 0.15)))
        t, end, prev = rng.uniform(0, L / SR), 0.0, -1
        end = t + L / SR
        while t < end - 0.8:
            if rng.random() > spec['busy']:
                t += rng.uniform(1.0, 4.0)
                continue
            i = int(rng.integers(size))
            if i == prev:
                i = (i + 1) % size
            prev = i
            k, up, a = people[i]
            loud = rng.uniform(-4, 3)
            for _ in range(int(rng.integers(1, 4))):
                x = shift(T.bits[k][rng.integers(len(T.bits[k]))], up) * 10 ** (loud / 20)
                y = place(x, float(np.clip(a, -1, 1)), d, rng)
                at = int(t * SR)
                add_ring(dry, y, at)
                add_ring(send, y * (max(2.0, d) / 2) ** 0.5, at)     # far voices reach the ear by the walls
                t += len(x) / SR + rng.uniform(-0.02, 0.12)
            t += rng.uniform(-0.2, 0.7)
    return dry, send


def read_stereo(W, src, cut):
    kind, i = src.split('-', 1)
    folder = {'fsd50k': 'fsd', 'aporee': 'ia'}[kind]
    import glob
    f = [g for g in glob.glob(f'{W}/dl/{folder}/{"aporee_" if kind == "aporee" else ""}{i}.*') if g.endswith(('.wav', '.mp3'))]
    f = sorted(f, key=lambda g: not g.endswith('.wav'))[0]
    a = ['-ss', str(cut[0]), '-t', str(cut[1] - cut[0])] if cut else []
    raw = subprocess.run(['ffmpeg', '-v', 'error', *a, '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)


def loop_of(x, L):
    """A recording as a ring of L samples: its end melts into its beginning."""
    n = len(x) - L
    assert n > SR // 2, 'the cut is too short for the crossfade'
    y = x[:L].copy()
    w = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
    y[:n] = x[:n] * w + x[L:L + n] * w[::-1]
    return y


def even(x, seconds=0.4, ratio=0.5):
    """Take down what sticks out of a bed (a bang, one near voice): slow levels above the median go down by `ratio`."""
    n = int(seconds * SR)
    w = np.hanning(n)
    e = sg.fftconvolve(np.pad((x ** 2).mean(1), n, 'wrap'), w / w.sum(), 'same')[n:-n]
    e = np.sqrt(np.maximum(e, 1e-12))
    m = np.median(e)
    return x * (np.maximum(1, e / m) ** -ratio)[:, None]


def crowd(W, ids):
    need()
    src = json.load(open(f'{LIST}/sources.json', encoding='utf-8'))
    os.makedirs(f'{W}/beds', exist_ok=True)
    T = None
    for b in src['beds']:
        if ids and b['id'] not in ids:
            continue
        rng = np.random.default_rng(seed(b['id']))
        L = int(b['seconds'] * SR)
        mix = np.zeros((L, 2))
        for l in b['layers']:
            if 'groups' in l:
                T = T or Talkers(W, np.random.default_rng(1))
                dry, send = crowd_layer(T, L, l, rng)
                y = dry + l['wet'] * ring_reverb(send, l['room'], rng, 180, 4200)
            elif 'every' in l:                           # single recordings strewn over the loop
                y = np.zeros((L, 2))
                t, k = rng.uniform(0, l['every']), 0
                while t < b['seconds'] - 0.2:
                    c = l['cuts'][k % len(l['cuts'])]
                    x = read_audio(W, c[0])[int(c[1] * SR):int(c[2] * SR)].copy()
                    n = int(0.03 * SR)
                    x[:n] *= np.linspace(0, 1, n)
                    x[-n:] *= np.linspace(1, 0, n)
                    x = x / 10 ** (loudness(x) / 20) * 0.08
                    add_ring(y, place(x, rng.uniform(-1, 1), rng.uniform(*l['far']), rng), int(t * SR))
                    t += l['every'] * rng.uniform(0.6, 1.4)
                    k += 1
                if l.get('wet'):
                    y = y + l['wet'] * ring_reverb(y, l['room'], rng, 180, 4200)
            else:
                y = loop_of(band(read_stereo(W, l['src'], l['cut']), l.get('low', 120), 0), L)
                if l.get('even'):
                    y = even(y, ratio=l['even'])
            mix += y / 10 ** (loudness(y) / 20) * 10 ** (l.get('db', 0) / 20)
        # a bed goes quiet and loud only a little; the peaks are held on the ring, so the limiter has no seam either
        three = level(np.concatenate([mix, mix, mix]), TARGET, -3.0)
        mix = three[L:2 * L]
        ext = int(0.25 * SR)
        out = np.concatenate([mix[-ext:], mix, mix[:ext]])
        sf.write(f'{W}/beds/{b["id"]}.wav', out, SR, subtype='PCM_16')
        json.dump({'id': b['id'], 'loop': 1, 'cuts': [[0.25, b['seconds']]], **{k: v for k, v in b.items() if k not in ('id', 'seconds', 'layers')},
                   'src': sorted({c for l in b['layers'] for c in (['common-voice-ru'] if 'groups' in l else [x[0] for x in l['cuts']] if 'every' in l else [l['src']])})}, open(f'{W}/beds/{b["id"]}.json', 'w'), ensure_ascii=False)
        print(f'{b["id"]:20s} {b["seconds"]:5.1f} s', flush=True)
    for o in src['shots']:
        if ids and o['id'] not in ids:
            continue
        rng = np.random.default_rng(seed(o['id']))
        out, cuts = [np.zeros(int(0.1 * SR))], []
        t = 0.1
        for s, a, b, *up in o['cuts']:
            x = read_audio(W, s)[int(a * SR):int(b * SR)].copy()
            x = band(x, o.get('low', 90), 0)
            if up:
                x = shift(x, up[0])
            n, m = int(0.01 * SR), int(min(0.35, 0.25 * (b - a)) * SR) if o.get('fade') else int(0.05 * SR)
            x[:n] *= np.linspace(0, 1, n)
            x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
            x = level(x, TARGET)
            out += [x, np.zeros(int(0.25 * SR))]
            cuts.append([round(t, 3), round(len(x) / SR, 3)])
            t += len(x) / SR + 0.25
        sf.write(f'{W}/beds/{o["id"]}.wav', np.concatenate(out), SR, subtype='PCM_16')
        json.dump({'id': o['id'], 'cuts': cuts, **{k: v for k, v in o.items() if k not in ('id', 'cuts', 'low', 'fade')}, 'src': sorted({c[0] for c in o['cuts']})}, open(f'{W}/beds/{o["id"]}.json', 'w'), ensure_ascii=False)
        print(f'{o["id"]:20s} {len(cuts)} cuts {t:5.1f} s', flush=True)
    for o in src.get('chorus', []):
        if ids and o['id'] not in ids:
            continue
        x = chorus(W, o)
        cast = json.load(open(f'{LIST}/cast.json', encoding='utf-8'))['persons']
        sf.write(f'{W}/beds/{o["id"]}.wav', x, SR, subtype='PCM_16')
        json.dump({'id': o['id'], 'cuts': [[0.02, round(len(x) / SR - 0.05, 2)]], **{k: v for k, v in o.items() if k in ('at', 'level', 'ref')},
                   'src': sorted({*(('piper-' if cast[w].get('engine') == 'piper' else 'silero-') + cast[w]['spk'] for w in o['voices']), *(c[0] for c in o['with'])})}, open(f'{W}/beds/{o["id"]}.json', 'w'), ensure_ascii=False)
        print(f'{o["id"]:20s} {len(x) / SR:5.1f} s', flush=True)


def chorus(W, o):
    """A crowd of our own voices calling words together, one every `every` seconds, some late, some near, some far;
    the last words freely, over the recorded cheer (`with`: recording, from, to, second it starts, dB)."""
    rng = np.random.default_rng(seed(o['id']))
    cast = json.load(open(f'{LIST}/cast.json', encoding='utf-8'))['persons']
    tts = Silero(f'{W}/dl/silero_onnx')
    dry, far = np.zeros(int(o['seconds'] * SR)), np.zeros(int(o['seconds'] * SR))

    def put(x, t, d):
        i = int(t * SR)
        x = band(x, 120, 14000 / (1 + d / 12))[:max(0, len(dry) - i)]
        dry[i:i + len(x)] += x * 2.0 / max(2.0, d)
        far[i:i + len(x)] += x * (2.0 / max(2.0, d)) ** 0.5
    for who in o['voices']:
        p = cast[who]
        s = p.get('shift', 1)
        late, d = abs(rng.normal(0, 0.05)), rng.uniform(2, 14)
        for k, text in enumerate(o['words'] + [o['free'][int(rng.integers(len(o['free'])))]]):
            last = k == len(o['words'])
            for echo in range(1 if last else 2):                 # each voice stands for two people of the crowd
                q = dict(p, pitch=p.get('pitch', 1) / s * rng.uniform(1.0, 1.1), rate=p.get('rate', 1) / s * rng.uniform(1.0, 1.12))
                a = say_piper(f'{W}/dl/piper', text, q, 'shout', rng) if p.get('engine') == 'piper' else say_silero(tts, text, q, 'shout', rng)
                a = trim(shift(a, s))
                a = eq(a / 10 ** (loudness(a) / 20), ('high', 1700, 4, 0.6))
                put(a, k * o['every'] + late + (rng.uniform(0, 0.9) if last else rng.uniform(0, 0.09) + 0.05 * echo), d + 8 * echo)
    x = dry + 0.35 * far + 0.5 * hall(far, 1.2, 1.0, rng)[:len(far)]
    x /= 10 ** (loudness(x) / 20)
    for name, a, b, t, db in o['with']:
        y = band(read_audio(W, name)[int(a * SR):int(b * SR)], 120, 0)
        n = int(0.3 * SR)
        y[:n] *= np.linspace(0, 1, n)
        y[-n:] *= np.linspace(1, 0, n)
        i = int(t * SR)
        y = y[:max(0, len(x) - i)] / 10 ** (loudness(y) / 20) * 10 ** (db / 20)
        x[i:i + len(y)] += y
    m = int(0.8 * SR)
    x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return level(x, TARGET)


# ------------------------------------------------------------------ pack

ABOUT = (
    'Made by scripts/pack-voices.py; licences in docs/sounds.md. Read by src/audio/samples.js (f, cuts, gain, loop). '
    'gain is the same for all: with it `level` is the real level of the voice, LAeq in dB(A), at `ref` metres (engine.js: 75 dB(A) = gain 1). '
    'kind: talk (turns of two or three persons), phone (one half of a call), solo, child; stop, bed, shot. '
    'where: street, square, embankment, bridge, canal, park, yard, stop, queue, cafe, crossing, pier, boat, transit, metro, platform, fair, rink, tree, moroz, salute, any. '
    'fair: among the chalets of a Christmas market; tree: beside the great tree; moroz: beside Father Frost; salute: while a firework is in the sky. '
    'hours: from-to on the clock, may pass midnight. season, weather: any or a list. near: say it only at one of these: a landmark of landmarks-info.json, a place of `places` ([lat, lon, metres] circles), or pier (a landing of the boats), canals (aboard a canal boat), bridge-ahead, neva-ahead (aboard, just before a bridge or the open river), metro (at an entrance; `platform`: down in the station, not heard in the street). '
    'days: [[from, to], ...] of the year. pair: strangers, people who do not know each other. role: who says it (default a passer-by). '
    'turns: who, sex (m f c), age, t [start, end] in the file, text. fx: the loudspeaker is already in the sound.')
# level of a voice at `ref` metres: (dB(A), m)
LEVEL = {'quiet': (55, 1), 'talk': (62, 1), 'raised': (69, 1), 'shout': (79, 1), 'megaphone': (72, 20), 'amp': (72, 4), 'pa': (66, 2), 'hall': (66, 6)}
KBPS = {'megaphone': (16000, 24), 'pa': (16000, 24), 'hall': (16000, 24), 'stop': (16000, 20)}


def describe(e, l):
    """Who may say a line, where and when: the fields of the list in the entry of the index."""
    e['where'] = l['where']
    for k in ('season', 'hours', 'weather', 'mood', 'loud', 'role', 'near', 'fx', 'join', 'days', 'pair'):
        e.pop(k, None)
        if l[k] not in ('', 'none', 'any'):
            e[k] = l[k].split(',') if k in ('season', 'weather', 'near') else l[k]
    e['hours'] = [int(h) if h.isdigit() else float(h) for h in l['hours'].split('-')]        # 17.3: twenty past five
    if l['days']:
        e['days'] = [[int(d) for d in s.split('-')] for s in l['days'].split(',')]


def write_index(d, index):
    with open(f'{d}/index.json', 'w', encoding='utf-8') as f:
        head = {a: b for a, b in index.items() if a != 'files'}
        f.write('{\n' + ',\n'.join(f' {json.dumps(a)}: {json.dumps(b, ensure_ascii=False)}' for a, b in head.items()) + ',\n "files": {\n' + ',\n'.join(f'  {json.dumps(i)}: {json.dumps(e, ensure_ascii=False)}' for i, e in index['files'].items()) + '\n }\n}\n')


def reindex():
    lines = {l['id']: l for l in read_lines()}
    for d in OUT.values():
        index = json.load(open(f'{d}/index.json', encoding='utf-8'))
        index['about'] = ABOUT
        if 'places' in index:
            index['places'] = json.load(open(f'{LIST}/places-spb.json', encoding='utf-8'))
        for i, e in index['files'].items():
            if i in lines:
                turns, src = e.pop('turns'), e.pop('src')
                describe(e, lines[i])
                e.update(turns=turns, src=src)
        write_index(d, index)


def encode(x, sr, kbps, path):
    """MP3 through ffmpeg: read by decodeAudioData of every browser (Ogg Opus is not, in older Safari)."""
    if sr != SR:
        g = math.gcd(SR, sr)
        x = sg.resample_poly(x, sr // g, SR // g, axis=0)
    ch = 1 if x.ndim == 1 else x.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', str(ch), '-i', 'pipe:0', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
                    '-c:a', 'libmp3lame', *(['-abr', '1'] if ch == 1 else ['-joint_stereo', '1']), '-b:a', f'{kbps}k', '-compression_level', '0', path], input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)
    return os.path.getsize(path)


def pack(W, limit, ids=()):
    """All files and both indexes; with `ids` only those files, the others stay as they are."""
    need()
    heard = json.load(open(f'{W}/check.json'))
    cast = json.load(open(f'{LIST}/cast.json', encoding='utf-8'))['persons']
    src = json.load(open(f'{LIST}/sources.json', encoding='utf-8'))
    index = {k: {'version': 1, 'about': ABOUT, 'files': {}} for k in OUT}
    if ids:
        index = {k: json.load(open(f'{d}/index.json', encoding='utf-8')) for k, d in OUT.items()}
    left = []
    for k, d in OUT.items():
        os.makedirs(d, exist_ok=True)
        for f in os.listdir(d):
            if f.endswith('.mp3') and not ids:
                os.remove(f'{d}/{f}')
    stops = {}
    for l in read_lines() + read_stops():
        i = l['id']
        if ids and i not in ids:
            continue
        c = heard.get(i)
        if not c or c['cer'] > limit:
            left.append(f'{i} {c and c["cer"]} {c and c["heard"]}')
            continue
        x, _ = sf.read(f'{W}/takes/{i}.wav')
        t = json.load(open(f'{W}/takes/{i}.json', encoding='utf-8'))
        pad = 0.1
        x = np.concatenate([np.zeros(int(pad * SR)), x, np.zeros(int(pad * SR))])
        sr, kbps = KBPS.get('stop' if l['kind'] == 'stop' else l['fx'], (OUT_SR, 28))
        out = OUT[l['pack']]
        n = encode(x, sr, kbps, f'{out}/{i}.mp3')
        dur = len(x) / SR
        level_, ref = LEVEL[l['fx'] if l['fx'] in LEVEL else l['loud']]
        e = {'f': f'{i}.mp3', 'bytes': n, 'sr': sr, 'ch': 1, 'dur': round(dur, 2), 'gain': 7, 'cuts': [[0.05, round(dur - 0.1, 2)]], 'kind': l['kind'], 'level': level_, 'ref': ref}
        if l['kind'] == 'stop':
            stops.update({n: i for n in l['names']})
            e['text'] = t['turns'][0]['text']
        else:
            describe(e, l)
            e['turns'] = [{**u, 't': [round(u['t'][0] + pad, 2), round(u['t'][1] + pad, 2)]} for u in t['turns']]
        e['src'] = sorted({('piper-' if cast[w].get('engine') == 'piper' else 'silero-') + cast[w]['spk'] for w, _, _ in l['turns']})
        index[l['pack']]['files'][i] = e
    for b in src['beds'] + src['shots'] + src.get('chorus', []):
        if ids and b['id'] not in ids:
            continue
        t = json.load(open(f'{W}/beds/{b["id"]}.json', encoding='utf-8'))
        x, _ = sf.read(f'{W}/beds/{b["id"]}.wav')
        bed = 'loop' in t
        n = encode(x, OUT_SR, 40 if bed else 32, f'{OUT["general"]}/{b["id"]}.mp3')
        e = {'f': f'{b["id"]}.mp3', 'bytes': n, 'sr': OUT_SR, 'ch': x.ndim, 'dur': round(len(x) / SR, 2), 'gain': 7, 'kind': 'bed' if bed else 'shot', **{k: v for k, v in t.items() if k != 'id'}}
        if bed:
            e.update(level=round(min(70, 48 + 10 * math.log10(t['people']) * 0.9)), ref=1)
        index['general']['files'][b['id']] = e
    index['spb']['stops'] = dict(sorted({**index['spb'].get('stops', {}), **stops}.items()))
    index['spb']['places'] = json.load(open(f'{LIST}/places-spb.json', encoding='utf-8'))
    total = 0
    for k, d in OUT.items():
        write_index(d, index[k])
        n = sum(e['bytes'] for e in index[k]['files'].values())
        total += n
        kinds = {}
        for e in index[k]['files'].values():
            a = kinds.setdefault(e['kind'], [0, 0, 0])
            a[0] += 1; a[1] += e['dur']; a[2] += e['bytes']
        print(k, f'{n / 1e6:.2f} MB', {a: f'{b[0]} files {b[1]:.0f} s {b[2] / 1e6:.2f} MB' for a, b in kinds.items()})
    print(f'together {total / 1e6:.2f} MB; left out: {len(left)}')
    for l in left:
        print('  ', l)


# ------------------------------------------------------------------ mixes for a human ear

def demo(W, out):
    """A few minutes to judge by ear: every person, two street scenes, the announcements, the beds."""
    need()
    os.makedirs(out, exist_ok=True)
    files, where = {}, {}
    for k, d in OUT.items():
        for i, e in json.load(open(f'{d}/index.json', encoding='utf-8'))['files'].items():
            files[i], where[i] = e, f'{d}/{e["f"]}'
    stops = json.load(open(f'{OUT["spb"]}/index.json', encoding='utf-8'))['stops']

    def load(i, n=0):
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', where[i], '-ac', str(files[i]['ch']), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
        x = np.frombuffer(raw, np.float32).reshape(-1, files[i]['ch']).astype(np.float64)
        a, l = files[i]['cuts'][n]
        return x[int(a * SR):int((a + l) * SR)]

    def scene(name, seconds, bed, bed_db, events):
        """events: (time, id, cut, dB(A) at the ear, from -1..1, to -1..1, metres)"""
        mix = np.zeros((int(seconds * SR), 2))
        if bed:
            b = load(bed)
            mix += np.tile(b, (int(seconds * SR / len(b)) + 1, 1))[:len(mix)] * 10 ** ((bed_db - 62) / 20)
        for t, i, n, db, a0, a1, d in events:
            x = load(i, n)[:, 0]
            x = band(x, 0, max(3500, 12000 - 500 * d)) * 10 ** ((db - 62) / 20)
            az = np.linspace(a0, a1, len(x))
            y = np.stack([x * np.sqrt((1 - az) / 2), x * np.sqrt((1 + az) / 2)], 1) * 1.2
            i0 = int(t * SR)
            y = y[:len(mix) - i0]
            mix[i0:i0 + len(y)] += y
        encode(level(mix, -18, -1.5), OUT_SR, 96, f'{out}/{name}.mp3')
        print(name, f'{seconds} s')

    # 1: the persons, one short scene each
    seen, ev, t, note = set(), [], 0.3, []
    for i, e in files.items():
        if e['kind'] in ('talk', 'solo', 'phone', 'child') and any(u['who'] not in seen for u in e['turns']):
            seen |= {u['who'] for u in e['turns']}
            ev.append((t, i, 0, 62, 0, 0, 1))
            note.append(f'{int(t // 60)}:{int(t % 60):02d}  {i}  ' + ' / '.join(f'{u["who"]}: {u["text"]}' for u in e['turns']))
            t += e['dur'] + 0.5
    scene('1-persons', t, None, 0, ev)
    with open(f'{out}/1-persons.txt', 'w', encoding='utf-8') as f:
        f.write('\n'.join(note) + '\n')
    has = lambda evs: [e for e in evs if e[1] in files]
    # 2: Nevsky by day
    scene('2-street-day', 62, 'crowd-medium', 56, has([
        (1.5, 'say-way-nevsky', 0, 62, -.7, .6, 2), (7, 'say-barker-rivers', 0, 58, .8, .8, 14), (9, 'say-phone-where', 0, 60, .8, -.8, 2), (15, 'laugh-woman', 0, 56, -.6, -.6, 5),
        (17, 'say-late', 0, 62, .6, -.5, 2), (24, 'cough', 1, 58, .7, .7, 3), (25, 'say-way-savior', 0, 63, -.3, .3, 1), (31.5, 'say-barker-rivers', 0, 58, .8, .8, 14), (33, 'say-coffee', 0, 60, -.8, .8, 3),
        (39, 'say-guide-kazan-kutuzov', 0, 62, -.5, -.6, 4), (47, 'say-pyshki', 0, 60, .8, -.2, 2), (53, 'say-meet-singer', 0, 61, -.8, .8, 2), (57, 'laugh-group', 2, 54, .4, .4, 8)]))
    # 3: a white night at the bridge
    scene('3-white-night', 64, 'crowd-festive', 60, has([
        (1.5, 'say-bridge-when', 0, 63, -.4, .2, 1.5), (7, 'say-boat-bridge-palace', 0, 60, .8, .2, 10), (12, 'say-bridge-rise', 0, 66, -.2, .2, 2), (15.5, 'cheer', 0, 64, .3, .3, 9), (17, 'applause-small', 0, 60, -.5, -.5, 8),
        (24, 'say-wn-dawn', 0, 62, .6, .6, 1.5), (30, 'whistle-call', 0, 60, .9, .9, 12), (32, 'say-barker-night', 0, 60, -.8, -.8, 14), (38, 'say-night-crowd', 0, 62, .5, -.5, 2), (44, 'laugh-man', 1, 58, -.7, -.7, 5),
        (46, 'say-bridge-stuck', 0, 63, .2, -.4, 1.5), (54, 'say-wn-read', 0, 60, -.6, -.6, 1.5)]))
    # 4: tram and metro
    ev, t = [], 0.5
    for n in [k for k in stops if k in ('Невский проспект', 'Гостиный двор', 'Летний сад', 'Марсово поле', 'Садовая улица')] or list(stops)[:4]:
        for i, gap in ((stops[n], 1.0), ('say-pa-doors', 0.25), ('say-pa-next', 0.08)):
            if i in files:
                ev.append((t, i, 0, 62, 0, 0, 1))
                t += files[i]['cuts'][0][1] - 0.1 + gap
    for i in files:
        if i.startswith('say-metro'):
            ev.append((t, i, 0, 62, 0, 0, 1))
            t += files[i]['dur'] + 0.6
    scene('4-tram-metro', t + 1, None, 0, ev)
    # 5: the beds one after another
    mix = []
    for i, e in files.items():
        if e['kind'] == 'bed':
            b = load(i)
            n = 12 * SR
            x = np.concatenate([b, b])[len(b) - n // 2:len(b) + n // 2].copy()      # the seam is in the middle
            w = np.minimum(1, np.minimum(np.arange(n), np.arange(n)[::-1]) / (0.4 * SR))
            mix.append(x * w[:, None])
    encode(level(np.concatenate(mix), -20, -2), OUT_SR, 96, f'{out}/5-beds.mp3')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--work', required=True)
    ap.add_argument('--model', default='whisper-small', help='check: whisper-small or whisper-turbo')
    ap.add_argument('step', choices=['list', 'fetch', 'speak', 'check', 'crowd', 'pack', 'index', 'demo'])
    ap.add_argument('ids', nargs='*')
    a = ap.parse_args()
    if a.step == 'list':
        for l in read_lines() + read_stops():
            print(l['id'], l['kind'], '|', ' / '.join(stress(t) for _, t, _ in l['turns']))
    elif a.step == 'fetch':
        fetch(a.work)
    elif a.step == 'speak':
        speak(a.work, a.ids)
    elif a.step == 'check':
        check(a.work, a.ids, a.model)
    elif a.step == 'crowd':
        crowd(a.work, a.ids)
    elif a.step == 'pack':
        pack(a.work, 0.12, a.ids)
    elif a.step == 'index':
        reindex()
    elif a.step == 'demo':
        demo(a.work, a.ids[0])
