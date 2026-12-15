"""Shared helpers for the enrichment tools: paths, city config, polite cached HTTP, small geometry.

Everything that touches the network goes through `Http`, which
  * caches every response body under `.cache/enrich/http/<host>/` (a re-run makes no requests),
  * waits at least `min_interval` seconds between two requests to the same host,
  * sends a generic User-Agent and never retries a refusal (403/407) -- a refused host is reported and skipped.

Run every script as `.venv/bin/python -I tools/enrich/<script>.py cities/<id>`.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import sys
import time
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, '.cache', 'enrich')
USER_AGENT = 'virtual-world-enrich/0.1 (offline city data research; python-requests)'
EARTH_R = 6378137.0

# The shared style vocabulary (data pipeline, facade generator and this tool all use exactly these strings).
STYLES = (
    'petrine_baroque', 'baroque', 'classicism', 'eclectic', 'brick_style', 'art_nouveau',
    'neoclassical_revival', 'constructivism', 'stalinist', 'khrushchev', 'soviet_modernism',
    'contemporary', 'industrial', 'utility',
)


def log(*a):
    print(*a, file=sys.stderr, flush=True)


class City:
    """`cities/<id>/city.json` plus the derived paths."""

    def __init__(self, city_dir: str):
        self.dir = os.path.abspath(city_dir)
        with open(os.path.join(self.dir, 'city.json'), encoding='utf-8') as f:
            self.cfg = json.load(f)
        self.id = self.cfg['id']
        b = self.cfg['bbox']
        self.bbox = (b['minLat'], b['minLon'], b['maxLat'], b['maxLon'])
        self.lat0 = self.cfg['origin']['lat']
        self.lon0 = self.cfg['origin']['lon']
        self._kx = EARTH_R * math.cos(math.radians(self.lat0)) * math.pi / 180.0
        self._ky = EARTH_R * math.pi / 180.0
        pbf = self.cfg['source']['pbfCache']
        self.pbf = pbf if os.path.isabs(pbf) else os.path.join(ROOT, pbf)
        self.work = os.path.join(CACHE, self.id)          # intermediate products of this city
        os.makedirs(self.work, exist_ok=True)
        self.enrich_json = os.path.join(self.dir, 'enrich.json')
        self.local_cfg_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cities', self.id + '.json')
        self.local = {}
        if os.path.exists(self.local_cfg_path):
            with open(self.local_cfg_path, encoding='utf-8') as f:
                self.local = json.load(f)

    def to_en(self, lat: float, lon: float):
        """Planar metres east/north of the city origin (same projection as docs/data-format.md)."""
        return ((lon - self.lon0) * self._kx, (lat - self.lat0) * self._ky)

    def to_ll(self, e: float, n: float):
        return (self.lat0 + n / self._ky, self.lon0 + e / self._kx)

    def in_bbox(self, lat: float, lon: float, margin_deg: float = 0.0) -> bool:
        a, b, c, d = self.bbox
        return a - margin_deg <= lat <= c + margin_deg and b - 2 * margin_deg <= lon <= d + 2 * margin_deg

    def path(self, name: str) -> str:
        return os.path.join(self.work, name)


def load_json(path: str, default=None):
    if not os.path.exists(path):
        return default
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def save_json(path: str, obj, indent=None):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=indent, separators=None if indent else (',', ':'))
    os.replace(tmp, path)


class Refused(Exception):
    """The host refused us (proxy policy, 403, connection reset). Never retried."""


class Http:
    def __init__(self, min_interval: float = 1.5, timeout: float = 90.0):
        import requests  # imported lazily so that offline stages need no network stack
        self.s = requests.Session()
        self.s.headers['User-Agent'] = USER_AGENT
        self.min_interval = min_interval
        self.timeout = timeout
        self._last = {}
        self.refused_hosts = {}
        self.n_requests = 0
        self.n_cached = 0

    def _wait(self, host: str):
        t = self._last.get(host, 0.0)
        d = self.min_interval - (time.time() - t)
        if d > 0:
            time.sleep(d)
        self._last[host] = time.time()

    def _cache_path(self, method: str, url: str, params, data) -> str:
        host = urllib.parse.urlsplit(url).netloc
        key = json.dumps([method, url, params, data], ensure_ascii=False, sort_keys=True)
        h = hashlib.sha1(key.encode('utf-8')).hexdigest()
        return os.path.join(CACHE, 'http', host, h)

    def fetch(self, url: str, params=None, data=None, method: str = 'GET', headers=None, refresh: bool = False) -> bytes:
        """Return the response body, from the cache when present. Raises Refused for a refused host."""
        host = urllib.parse.urlsplit(url).netloc
        cp = self._cache_path(method, url, params, data)
        if not refresh and os.path.exists(cp + '.body'):
            self.n_cached += 1
            with open(cp + '.body', 'rb') as f:
                return f.read()
        if host in self.refused_hosts:
            raise Refused(self.refused_hosts[host])
        import requests
        last_err = None
        for attempt in range(4):
            self._wait(host)
            try:
                self.n_requests += 1
                r = self.s.request(method, url, params=params, data=data, headers=headers, timeout=self.timeout)
            except requests.exceptions.RequestException as e:   # connection reset, proxy refusal, timeout
                self.refused_hosts[host] = f'{type(e).__name__}: {str(e)[:160]}'
                raise Refused(self.refused_hosts[host])
            if r.status_code == 200:
                os.makedirs(os.path.dirname(cp), exist_ok=True)
                with open(cp + '.body.tmp', 'wb') as f:
                    f.write(r.content)
                os.replace(cp + '.body.tmp', cp + '.body')
                save_json(cp + '.meta.json', {'url': url, 'params': params, 'data': data, 'method': method,
                                              'fetched': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
                                              'bytes': len(r.content)})
                return r.content
            if r.status_code in (429, 502, 503, 504):            # busy: back off and try again, slowly
                wait = float(r.headers.get('Retry-After', 0) or 0) or 15.0 * (attempt + 1)
                last_err = f'HTTP {r.status_code}'
                log(f'  {host}: HTTP {r.status_code}, waiting {wait:.0f}s')
                time.sleep(min(wait, 120.0))
                continue
            self.refused_hosts[host] = f'HTTP {r.status_code}'
            raise Refused(self.refused_hosts[host])
        self.refused_hosts[host] = last_err or 'failed'
        raise Refused(self.refused_hosts[host])

    def fetch_json(self, url: str, **kw):
        return json.loads(self.fetch(url, **kw).decode('utf-8'))

    def download(self, url: str, dest: str, chunk: int = 1 << 20) -> str:
        """Download a large file once (resumable). Returns `dest`."""
        if os.path.exists(dest):
            return dest
        import requests
        host = urllib.parse.urlsplit(url).netloc
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        part = dest + '.part'
        for attempt in range(6):
            have = os.path.getsize(part) if os.path.exists(part) else 0
            hdr = {'Range': f'bytes={have}-'} if have else {}
            self._wait(host)
            try:
                with self.s.get(url, headers=hdr, stream=True, timeout=self.timeout) as r:
                    if r.status_code == 416:
                        break
                    if r.status_code not in (200, 206):
                        raise Refused(f'HTTP {r.status_code}')
                    mode = 'ab' if r.status_code == 206 else 'wb'
                    total = have + int(r.headers.get('Content-Length', 0)) if r.status_code == 206 else int(r.headers.get('Content-Length', 0))
                    done = have if r.status_code == 206 else 0
                    t0 = time.time()
                    with open(part, mode) as f:
                        for blk in r.iter_content(chunk):
                            f.write(blk)
                            done += len(blk)
                            if time.time() - t0 > 20:
                                t0 = time.time()
                                log(f'  {os.path.basename(dest)}: {done / 1e6:.0f} / {total / 1e6:.0f} MB')
                if total and os.path.getsize(part) < total:
                    continue
                break
            except requests.exceptions.RequestException as e:
                log(f'  download interrupted ({type(e).__name__}), resuming in 10s')
                time.sleep(10)
        else:
            raise Refused('download did not complete')
        os.replace(part, dest)
        return dest


def ring_area_centroid(ring):
    """Signed area (m2) and centroid of a ring given as [(e, n), ...] (not closed)."""
    a = cx = cy = 0.0
    n = len(ring)
    for i in range(n):
        x0, y0 = ring[i]
        x1, y1 = ring[(i + 1) % n]
        c = x0 * y1 - x1 * y0
        a += c
        cx += (x0 + x1) * c
        cy += (y0 + y1) * c
    a *= 0.5
    if abs(a) < 1e-9:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        return 0.0, (sum(xs) / n, sum(ys) / n)
    return a, (cx / (6 * a), cy / (6 * a))
