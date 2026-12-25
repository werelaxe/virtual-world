#!/usr/bin/env python3
"""Pack the recorded sounds of the game: fetch, cut, clean, level, loop, encode.

  .venv/bin/python -I scripts/pack-sounds.py [--only=id,id] [--cache=.cache/sounds] [--keep-wav=<folder>]
  .venv/bin/python -I scripts/pack-sounds.py --docs     # rewrite the tables of docs/sounds.md from sources and index

Needs numpy and ffmpeg (with libmp3lame). Sources: scripts/sounds/sources.json (address, author, licence, sha256); only
CC0 and public domain. What is cut from them: scripts/sounds/cuts.py. Raw files are kept in the cache, never committed.
Result: public/data/sounds/<id>.mp3 and index.json; their format is described in src/audio/samples.js. The folder
public/data/sounds/voices belongs to scripts/pack-voices.py and is left alone.

One file holds all the variants of a sound (its cuts) with silence between them. Every cut is brought to the same
loudness: the loudest eighth of a second of a one-shot to `level` dBFS A-weighted (default -17, steps -24), the average
of a loop to -14 (RMS at most -11). The file itself is stored as loud as it can be without clipping; `gain` in the index
brings it back. A loop cut goes on periodically 0.15 s before its start and after its end, so the delay an MP3
decoder adds only shifts it.
"""
import hashlib, json, os, runpy, struct, subprocess, sys, time, urllib.parse, zlib
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'public', 'data', 'sounds')
SR = 32000
LIMIT = 9.0e6           # bytes; with the voices at most 15 MB
LEAD, GAP, TAIL, EXT = 0.08, 0.14, 0.16, 0.15

ZENODO = 'https://zenodo.org/records/4060432/files/'
PARTS = {'dev': [f'FSD50K.dev_audio.z0{k}' for k in range(1, 6)] + ['FSD50K.dev_audio.zip'], 'eval': ['FSD50K.eval_audio.z01', 'FSD50K.eval_audio.zip']}
SIZES = {'dev': [3221225472] * 5 + [2306663327], 'eval': [3221225472, 3037675767]}


# ------------------------------------------------------------------ fetch

def curl(url, *a):
    for k in range(4):
        p = subprocess.run(['curl', '-s', '-L', '-f', '-A', 'sound-collector/1.0', *a, url], capture_output=True)
        if p.returncode == 0:
            time.sleep(0.5)
            return p.stdout
        time.sleep(5 * (k + 1))
    raise SystemExit(f'{url}: failed ({p.returncode})')


def member(at):
    """One file out of the split zip archives of FSD50K, by HTTP ranges: at = [split, part, offset, packed, size, method]"""
    split, d, off, packed, size, method = at
    need, buf = 230 + packed, b''
    while len(buf) < need and d < len(PARTS[split]):
        end = min(SIZES[split][d] - 1, off + need - len(buf) - 1)
        buf += curl(ZENODO + PARTS[split][d], '-r', f'{off}-{end}')
        d, off = d + 1, 0
    h = struct.unpack('<IHHHHHIIIHH', buf[:30])
    assert h[0] == 0x04034B50
    s = 30 + h[9] + h[10]
    data = buf[s:s + packed]
    data = zlib.decompress(data, -15) if method == 8 else data
    assert len(data) == size
    return data


def fetch(cache, sid, s):
    ext = 'wav' if 'fsd50k' in s else s['file'].rsplit('.', 1)[1].lower()
    path = os.path.join(cache, f'{sid}.{ext}')
    if not os.path.exists(path):
        print('fetch', sid)
        data = member(s['fsd50k']) if 'fsd50k' in s else curl('https://archive.org/download/%s/%s' % (s['item'], urllib.parse.quote(s['file'])))
        open(path, 'wb').write(data)
    sha = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    if s['sha256'] != sha:
        raise SystemExit(f'{sid}: not the file that was packed before (sha256 {sha})')
    return path


def decode(path, sr=SR):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).astype(np.float64)


# ------------------------------------------------------------------ cleaning

def shape(x, curve):
    """Zero-phase filter: curve(f) -> gain."""
    n = len(x) + SR // 2
    m = 1 << int(np.ceil(np.log2(n)))
    return np.fft.irfft(np.fft.rfft(x, m) * curve(np.fft.rfftfreq(m, 1 / SR)), m)[:len(x)]


def band(x, low=0, high=0, order=4):
    if not low and not high:
        return x

    def c(f):
        g = np.ones_like(f)
        if low:
            g *= 1 / np.sqrt(1 + (low / np.maximum(f, 1e-3)) ** (2 * order))
        if high:
            g *= 1 / np.sqrt(1 + (f / high) ** (2 * order))
        return g
    return shape(x, c)


def tilt(x, *bells):
    """Bells [Hz, dB, octaves] and shelves are enough to take a room or a wind rumble down."""
    def c(f):
        d = np.zeros_like(f)
        for f0, db, w in bells:
            d += db * np.exp(-0.5 * (np.log2(np.maximum(f, 1) / f0) / w) ** 2)
        return 10 ** (d / 20)
    return shape(x, c)


def quieten(x, noise, db):
    """Spectral gate: take the steady noise floor (learned from `noise`) down by at most `db`."""
    N, H = 1024, 256
    w = np.hanning(N + 1)[:N]

    def spec(y):
        y = np.pad(y, (N, N))
        k = np.arange(0, len(y) - N, H)
        return np.fft.rfft(y[k[:, None] + np.arange(N)] * w, axis=1), len(y)
    F, _ = spec(noise)
    lv = np.sqrt((np.abs(F) ** 2).sum(1))
    keep = lv <= np.quantile(lv[lv > 0], 0.35)
    prof = np.sqrt((np.abs(F[keep & (lv > 0)]) ** 2).mean(0))
    X, n = spec(x)
    P = np.abs(X) ** 2
    P = (np.pad(P, ((1, 1), (0, 0)), 'edge')[:-2] + P + np.pad(P, ((1, 1), (0, 0)), 'edge')[2:]) / 3
    P = (np.pad(P, ((0, 0), (1, 1)), 'edge')[:, :-2] + P + np.pad(P, ((0, 0), (1, 1)), 'edge')[:, 2:]) / 3
    G = np.sqrt(np.maximum(0, 1 - 3.2 * prof ** 2 / (P + 1e-20)))
    lo = 10 ** (-db / 20)
    G = np.maximum(G, lo)
    G = np.maximum(G, 0.6 * np.pad(G, ((1, 0), (0, 0)), 'edge')[:-1])   # a soft release
    Y = np.fft.irfft(X * G, N, axis=1) * w
    y, s = np.zeros(n), np.zeros(n)
    for i, k in enumerate(np.arange(0, n - N, H)):
        y[k:k + N] += Y[i]
        s[k:k + N] += w * w
    return (y / np.maximum(s, 1e-3))[N:N + len(x)]


def smooth(p, seconds):
    n = max(1, int(seconds * SR))
    c = np.cumsum(np.pad(p, (n // 2 + 1, n - n // 2 - 1), 'edge'))
    return np.maximum(0, (c[n:] - c[:-n]) / n)[:len(p)] if len(c) > n else p


def even(x, amount, seconds=1.2):
    """Take the slow swells of a bed out (amount 0..1)."""
    e = np.sqrt(smooth(x * x, seconds) + 1e-12)
    e = e / np.exp(np.mean(np.log(e)))
    return x * e ** -amount


def fades(x, a, b):
    x = x.copy()
    n, m = min(len(x) // 2, int(a * SR)), min(len(x) // 2, int(b * SR))
    if n:
        x[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    if m:
        x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return x


# ------------------------------------------------------------------ level

def weighted(x):
    def a(f):
        f2 = f * f
        return 1.2589 * 12194 ** 2 * f2 * f2 / ((f2 + 20.6 ** 2) * np.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2) + 1e-9)
    return shape(x, a)


def db(p):
    return 10 * np.log10(p + 1e-14)


def loudest(x):
    """LAFmax-like: the loudest eighth of a second, dBFS A-weighted"""
    y = np.pad(weighted(x), SR // 8)
    return db(smooth(y * y, 0.125).max())


# ------------------------------------------------------------------ cuts

class Tape:
    """The raw recordings, decoded once."""
    def __init__(self, cache, sources):
        self.cache, self.sources, self.held, self.used = cache, sources, {}, []

    def __call__(self, sid):
        if sid not in self.used:
            self.used.append(sid)
        if sid not in self.held:
            if len(self.held) > 6:
                self.held.pop(next(iter(self.held)))
            self.held[sid] = decode(fetch(self.cache, sid, self.sources[sid]))
        return self.held[sid]


def piece(tape, sid, a, b, o, pad=0.3):
    """Seconds a..b of a recording, cleaned with the options o; the filters see a little more than the cut."""
    x = tape(sid)
    i, j = max(0, int((a - pad) * SR)), min(len(x), int((b + pad) * SR))
    y = x[i:j]
    if o.get('quiet'):
        n = o.get('noise')
        y = quieten(y, x[int(n[0] * SR):int(n[1] * SR)] if n else x[max(0, i - 10 * SR):j + 10 * SR], o['quiet'])
    y = band(y, o.get('low', 0), o.get('high', 0), o.get('order', 4))
    if o.get('tilt'):
        y = tilt(y, *o['tilt'])
    k = int(round(a * SR)) - i
    y = y[k:k + int(round((b - a) * SR))]
    if o.get('rate'):                                     # played slower or faster (a bigger or a smaller thing)
        n = int(len(y) / o['rate'])
        y = np.interp(np.arange(n) * o['rate'], np.arange(len(y)), y)
    return y


def looped(x, seconds, cross, match=0):
    """
    A seamless loop: the end of the piece is cross-faded into its beginning. With `match` the length is moved by up to
    so many seconds to where the waves of both ends agree best (engines, sirens), and the fade is one of equal gain.
    """
    n, k = int(cross * SR), int(match * SR)
    L = int(seconds * SR)
    assert len(x) >= L + k + n, (len(x) / SR, seconds, cross, match)
    r = np.linspace(0, np.pi / 2, n)
    a, b = np.sin(r), np.cos(r)
    if k:
        head, area = x[:n], x[L - k:L + k + n]
        m = 1 << int(np.ceil(np.log2(len(area) + n)))
        c = np.fft.irfft(np.fft.rfft(area, m) * np.conj(np.fft.rfft(head, m)), m)[:2 * k + 1]
        e = np.cumsum(np.concatenate([[0], area * area]))
        c = c / np.sqrt((e[n:n + 2 * k + 1] - e[:2 * k + 1]) * np.sum(head * head) + 1e-12)
        L += int(np.argmax(c)) - k
        s = max(0.0, float(c.max()))
        w = 1 / np.sqrt(a * a + b * b + 2 * s * a * b)       # keeps the power of ends that agree partly
        a, b = a * w, b * w
    y = x[:L].copy()
    y[:n] = y[:n] * a + x[L:L + n] * b
    return y


def woven(parts, seconds, rng, grain):
    """A steady loop of any length out of short steady moments: levelled grains laid over each other in a ring."""
    L, g = int(seconds * SR), int(grain * SR)
    hop = g // 2
    n = L // hop
    ring, w = np.zeros(n * hop), np.sin(np.pi * (np.arange(g) + 0.5) / g)
    parts = [p / np.sqrt(np.mean(p * p) + 1e-12) for p in parts]
    last = None
    for k in range(n):
        while True:
            q = int(rng.integers(len(parts)))
            i = int(rng.integers(0, len(parts[q]) - g + 1))
            if last is None or q != last[0] or abs(i - last[1]) > g // 3 or len(parts[q]) < 2 * g:
                break
        last = (q, i)
        idx = (k * hop + np.arange(g)) % len(ring)
        ring[idx] += parts[q][i:i + g] * w
    return ring


def build(tape, sid, spec):
    """-> ([(samples, looping)], ...) of one file"""
    rng = np.random.default_rng(zlib.crc32(sid.encode()))
    cuts = []
    o0 = {k: v for k, v in spec.items() if k not in ('cuts', 'loops', 'weave', 'mix')}
    for c in spec.get('cuts', []):
        src, a, b = c[:3]
        o = {**o0, **(c[3] if len(c) > 3 else {})}
        x = piece(tape, src, a, b, o)
        if o.get('even'):
            x = even(x, o['even'], o.get('swell', 1.2))
        fi, fo = o.get('fade', (0.004, min(0.25, 0.25 * (b - a))))
        cuts.append((fades(x, fi, fo) * 10 ** (o.get('db', 0) / 20), False, o))
    for c in spec.get('loops', []):
        src, a, seconds = c[:3]
        o = {**o0, **(c[3] if len(c) > 3 else {})}
        cross = o.get('cross', min(2.0, seconds / 5))
        x = piece(tape, src, a, a + (seconds + cross + o.get('match', 0)) * o.get('rate', 1) + 0.01, o)
        if o.get('even'):
            x = even(x, o['even'], o.get('swell', 1.2))
        cuts.append((looped(x, seconds, cross, o.get('match', 0)), True, o))
    for c in spec.get('weave', []):
        o = {**o0, **c}
        parts = []
        for src, a, b in c['parts']:
            parts.append(even(piece(tape, src, a, b, o), 1, o.get('swell', 0.25)))
        cuts.append((woven(parts, c['seconds'], rng, o.get('grain', 0.7)), True, o))
    return cuts


def assemble(sid, spec, cuts):
    """Level the cuts and lay them into one strip. -> samples, [[start, length]], gain dB, measurements"""
    strip, at, marks, seams = [np.zeros(int(LEAD * SR))], LEAD, [], []
    lev = []
    for x, loop, o in cuts:
        if loop:
            g = o.get('level', -14) - db(np.mean(weighted(np.tile(x, 2))[len(x) // 2:len(x) // 2 + len(x)] ** 2))
            g = min(g, o.get('rms', -11) - db(np.mean(x * x)))
        else:
            g = o.get('level', -17) - loudest(x)
        x = x * 10 ** (g / 20)
        lev.append(db(np.mean(weighted(x) ** 2)) if loop else loudest(x))
        if loop:
            e = int(EXT * SR)
            y = np.concatenate([x[-e:], x, x[:e]])
            strip.append(y)
            marks.append([round(at + EXT, 4), round(len(x) / SR, 5)])
            # the seam: how far the jump across it stands out from the ordinary step between samples
            seams.append(abs(x[0] - x[-1]) / (np.sqrt(np.mean(np.diff(x) ** 2)) + 1e-9))
        else:
            y = x
            strip.append(y)
            marks.append([round(at, 4), round(len(x) / SR, 4)])
        strip.append(np.zeros(int(GAP * SR)))
        at += (len(y) + int(GAP * SR)) / SR
    strip.append(np.zeros(int((TAIL - GAP) * SR) + 64))
    y = np.concatenate(strip)
    peak = np.abs(y).max()
    s = 10 ** (-1.6 / 20) / peak
    return y * s, marks, -20 * np.log10(s), dict(peak=20 * np.log10(peak), level=lev, seams=seams)


def encode(y, kbps, path):
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k',
                    '-map_metadata', '-1', '-id3v2_version', '0', path], input=y.astype(np.float32).tobytes(), check=True)


# ------------------------------------------------------------------ the tables of docs/sounds.md

def docs():
    path = os.path.join(ROOT, 'docs', 'sounds.md')
    src = json.load(open(os.path.join(HERE, 'sounds', 'sources.json')))
    files = json.load(open(os.path.join(OUT, 'index.json')))['files']
    spec = runpy.run_path(os.path.join(HERE, 'sounds', 'cuts.py'))['FILES']
    a = ['| File | What for | Cuts | Seconds | KB | Sources |', '|---|---|---|---|---|---|']
    for k, f in files.items():
        a.append(f"| `{f['f']}` | {spec[k]['what']} | {len(f['cuts'])}{' (loop)' if f.get('loop') else ''} | {f['dur']:.0f} | {f['bytes'] / 1024:.0f} | {', '.join(f['src'])} |")
    used = sorted({s for f in files.values() for s in f['src']})
    b = ['| Source | Title | Author | Licence | Page |', '|---|---|---|---|---|']
    for s in used:
        e = src[s]
        t = ' '.join(e['title'].replace('|', '/').split())
        b.append(f"| {s} | {t[:90]} | {e['author'].replace('|', '/')} | {e['licence']} | {e['page']} |")
    text = open(path, encoding='utf-8').read()
    for name, rows in (('files', a), ('sources', b)):
        i, j = text.index(f'<!-- {name} -->') + len(f'<!-- {name} -->'), text.index(f'<!-- /{name} -->')
        text = text[:i] + '\n' + '\n'.join(rows) + '\n' + text[j:]
    open(path, 'w', encoding='utf-8').write(text)
    print(len(files), 'files', len(used), 'sources')


def main():
    args = dict((a.lstrip('-').split('=', 1) + ['1'])[:2] for a in sys.argv[1:])
    if 'docs' in args:
        return docs()
    cache = os.path.abspath(args.get('cache', os.path.join(ROOT, '.cache', 'sounds')))
    os.makedirs(cache, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    sources = json.load(open(os.path.join(HERE, 'sounds', 'sources.json')))
    spec = runpy.run_path(os.path.join(HERE, 'sounds', 'cuts.py'))['FILES']
    index = os.path.join(OUT, 'index.json')
    old = json.load(open(index))['files'] if os.path.exists(index) else {}
    only = args['only'].split(',') if 'only' in args else None
    tape = Tape(cache, sources)
    files = {}
    for sid, s in spec.items():
        if only and sid not in only:
            if sid in old:
                files[sid] = old[sid]
            continue
        tape.used = []
        y, cuts, gain, m = assemble(sid, s, build(tape, sid, s))
        path = os.path.join(OUT, sid + '.mp3')
        encode(y, s.get('kbps', 48), path)
        if 'keep-wav' in args:
            os.makedirs(args['keep-wav'], exist_ok=True)
            subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', os.path.join(args['keep-wav'], sid + '.wav')], input=y.astype(np.float32).tobytes(), check=True)
        loop = bool(s.get('loops') or s.get('weave'))
        e = dict(f=sid + '.mp3', bytes=os.path.getsize(path), sr=SR, ch=1, dur=round(len(y) / SR, 2), gain=round(gain, 2), cuts=cuts, src=list(tape.used))
        if loop:
            e['loop'] = 1
        files[sid] = e
        print(f"{sid:16s} {len(cuts):2d} cuts {e['dur']:6.1f} s {e['bytes'] / 1024:5.0f} KB  gain {gain:5.1f}  peak {m['peak']:5.1f}  level {min(m['level']):.1f}..{max(m['level']):.1f}"
              + (f"  seam {max(m['seams']):.2f}" if m['seams'] else ''), flush=True)
        if m['seams'] and max(m['seams']) > 6:
            raise SystemExit(f'{sid}: the seam of a loop shows')
    for f in os.listdir(OUT):
        if f.endswith('.mp3') and f[:-4] not in files:
            print('left over (delete it by hand):', f)
    with open(index, 'w') as f:
        f.write('{"version": 1, "licence": "CC0 1.0 or public domain, see docs/sounds.md", "files": {\n')
        f.write(',\n'.join(f'{json.dumps(k)}: {json.dumps(v)}' for k, v in files.items()))
        f.write('\n}}\n')
    total = sum(f['bytes'] for f in files.values())
    print(f'{total / 1e6:.2f} MB, {sum(f["dur"] for f in files.values()):.0f} s')
    if total > LIMIT:
        raise SystemExit(f'over the limit of {LIMIT / 1e6} MB')


if __name__ == '__main__':
    main()
