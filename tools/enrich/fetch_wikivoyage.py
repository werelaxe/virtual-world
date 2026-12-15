"""Fetch the heritage-register lists of Russian Wikivoyage ("Культурное наследие России") for this city.

    .venv/bin/python -I tools/enrich/fetch_wikivoyage.py cities/spb

These lists are the Wiki Loves Monuments working copy of the state register of cultural heritage objects (EGROKN):
one {{monument}} template per object with coordinates, address, dating text, architect and protection category.
Text is CC BY-SA; we keep only facts (year, architect name, style word, register number) and cite the source.

Output: .cache/enrich/<city>/wikivoyage.json -- list of objects:
    { knid, knidNew, name, type, status, lat, lon, precise, address, year, author, style, wdid, wiki, protection,
      complex, page }
About 4 pages per request, 1.5 s between requests, every response cached.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vwe_common import City, Http, Refused, log, save_json  # noqa: E402

FIELDS = ('knid', 'knid-new', 'name', 'type', 'status', 'lat', 'long', 'precise', 'address', 'year', 'author',
          'style', 'wdid', 'wiki', 'protection', 'complex', 'district')


def iter_templates(text: str, name: str):
    """Yield the inner text of every {{name ...}} template (balanced braces)."""
    pat = re.compile(r'\{\{\s*' + re.escape(name) + r'\s*(?=[|\n}])', re.I)
    pos = 0
    while True:
        m = pat.search(text, pos)
        if not m:
            return
        i = m.end()
        depth = 2
        n = len(text)
        while i < n and depth > 0:
            if text.startswith('{{', i):
                depth += 2
                i += 2
            elif text.startswith('}}', i):
                depth -= 2
                i += 2
            else:
                i += 1
        yield text[m.end():i - 2]
        pos = i


def split_params(body: str) -> dict:
    """Split a template body on top-level '|' into {key: value}."""
    parts = []
    cur = []
    depth_c = depth_s = 0
    i = 0
    n = len(body)
    while i < n:
        two = body[i:i + 2]
        if two == '{{':
            depth_c += 1
            cur.append(two)
            i += 2
            continue
        if two == '}}':
            depth_c -= 1
            cur.append(two)
            i += 2
            continue
        if two == '[[':
            depth_s += 1
            cur.append(two)
            i += 2
            continue
        if two == ']]':
            depth_s -= 1
            cur.append(two)
            i += 2
            continue
        ch = body[i]
        if ch == '|' and depth_c <= 0 and depth_s <= 0:
            parts.append(''.join(cur))
            cur = []
        else:
            cur.append(ch)
        i += 1
    parts.append(''.join(cur))
    out = {}
    for p in parts:
        if '=' in p:
            k, v = p.split('=', 1)
            out[k.strip().lower()] = v.strip()
    return out


def clean(v: str) -> str:
    v = re.sub(r'<ref[^>]*/>', '', v)
    v = re.sub(r'<ref[^>]*>.*?</ref>', '', v, flags=re.S)
    v = re.sub(r'<!--.*?-->', '', v, flags=re.S)
    v = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', v)
    v = re.sub(r"'{2,}", '', v)
    v = re.sub(r'<[^>]+>', ' ', v)
    return re.sub(r'\s+', ' ', v.replace('\xa0', ' ')).strip()


def parse_page(title: str, text: str):
    out = []
    for body in iter_templates(text, 'monument'):
        p = split_params(body)
        rec = {k: clean(p.get(k, '')) for k in FIELDS}
        try:
            lat = float(rec['lat'])
            lon = float(rec['long'])
        except ValueError:
            lat = lon = None
        out.append({
            'knid': rec['knid'], 'knidNew': rec['knid-new'], 'name': rec['name'], 'type': rec['type'].lower(),
            'status': rec['status'], 'lat': lat, 'lon': lon, 'precise': rec['precise'].lower() == 'yes',
            'address': rec['address'], 'year': rec['year'], 'author': rec['author'], 'style': rec['style'],
            'wdid': rec['wdid'], 'wiki': rec['wiki'], 'protection': rec['protection'], 'complex': rec['complex'],
            'page': title,
        })
    return out


def main(city_dir: str):
    city = City(city_dir)
    cfg = city.local.get('wikivoyage')
    if not cfg:
        log('no wikivoyage section in', city.local_cfg_path)
        return 0
    http = Http()
    api = cfg['api']
    prefix = cfg['prefix']
    try:
        titles = []
        cont = {}
        while True:
            params = {'action': 'query', 'list': 'allpages', 'apprefix': prefix + '/', 'aplimit': '500',
                      'format': 'json', 'formatversion': '2'}
            params.update(cont)
            d = http.fetch_json(api, params=params)
            titles += [p['title'] for p in d['query']['allpages']]
            if 'continue' not in d:
                break
            cont = d['continue']
        titles.append(prefix)
        skip = cfg.get('skip', [])
        keep = [t for t in titles if not any(s in t[len(prefix):] for s in skip)]
        log(f'wikivoyage: {len(titles)} list pages, {len(keep)} after the skip list')
        objs = []
        revs = {}
        for i in range(0, len(keep), 4):
            batch = keep[i:i + 4]
            params = {'action': 'query', 'prop': 'revisions', 'rvprop': 'content|timestamp|ids', 'rvslots': 'main',
                      'titles': '|'.join(batch), 'format': 'json', 'formatversion': '2'}
            d = http.fetch_json(api, params=params)
            got = set()
            for pg in d['query']['pages']:
                if 'revisions' not in pg:
                    continue
                rv = pg['revisions'][0]
                got.add(pg['title'])
                revs[pg['title']] = {'revid': rv.get('revid'), 'timestamp': rv.get('timestamp')}
                objs += parse_page(pg['title'], rv['slots']['main']['content'])
            for t in batch:          # the API may cut a large batch short: fetch the missing pages one by one
                if t in got:
                    continue
                params1 = dict(params, titles=t)
                d1 = http.fetch_json(api, params=params1)
                for pg in d1['query']['pages']:
                    if 'revisions' in pg:
                        rv = pg['revisions'][0]
                        revs[pg['title']] = {'revid': rv.get('revid'), 'timestamp': rv.get('timestamp')}
                        objs += parse_page(pg['title'], rv['slots']['main']['content'])
    except Refused as e:
        log('wikivoyage: refused:', e)
        return 2
    # the same object can be listed on a district page and on a thematic page (Nevsky, Fontanka ...): keep one
    seen = {}
    for o in objs:
        key = o['knid'] or (o['name'], o['address'])
        if key in seen:
            a = seen[key]
            for k, v in o.items():
                if not a.get(k) and v:
                    a[k] = v
            continue
        seen[key] = o
    objs = list(seen.values())
    inside = [o for o in objs if o['lat'] is None or city.in_bbox(o['lat'], o['lon'], 0.005)]
    save_json(city.path('wikivoyage.json'), {'pages': revs, 'objects': inside})
    log(f'wikivoyage: {len(objs)} objects on {len(revs)} pages, {len(inside)} in or near the bbox'
        f' ({http.n_requests} requests, {http.n_cached} cached) -> {city.path("wikivoyage.json")}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'cities/spb'))
