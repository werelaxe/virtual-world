"""Fetch Wikidata facts (CC0) for the city: every item with coordinates inside the bbox, plus every item that an
OSM building or a heritage-list entry links to.

    .venv/bin/python -I tools/enrich/fetch_wikidata.py cities/spb

Uses only the public SPARQL endpoint, in batches of 250 items, 2 s apart, every response cached.
Output: .cache/enrich/<city>/wikidata.json
    { "items": { "Q123": { "label", "lat", "lon", "p31": [qid], "inception": [[year, precision]], "opened": [year],
                           "style": [qid], "architect": [qid], "heritage": [qid], "egrokn": [str], "knid": [str],
                           "address": [str], "demolished": [year], "material": [qid], "colour": [qid] } },
      "labels": { "Q...": "ru label" } }
Wikidata time precision: 9 = year, 8 = decade, 7 = century, 10/11 = month/day.
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vwe_common import City, Http, Refused, load_json, log, save_json  # noqa: E402

BATCH = 250

Q_BOX = '''SELECT ?item ?coord WHERE {
  SERVICE wikibase:box { ?item wdt:P625 ?coord .
    bd:serviceParam wikibase:cornerWest "Point(%(w).5f %(s).5f)"^^geo:wktLiteral ;
                    wikibase:cornerEast "Point(%(e).5f %(n).5f)"^^geo:wktLiteral . } }'''

Q_PROPS = '''SELECT ?item
  (SAMPLE(?lbl) AS ?label) (SAMPLE(?c) AS ?coord)
  (GROUP_CONCAT(DISTINCT STR(?p31); separator="|") AS ?p31s)
  (GROUP_CONCAT(DISTINCT CONCAT(STR(?incV), "/", STR(?incP)); separator="|") AS ?incs)
  (GROUP_CONCAT(DISTINCT STR(?open); separator="|") AS ?opens)
  (GROUP_CONCAT(DISTINCT STR(?style); separator="|") AS ?styles)
  (GROUP_CONCAT(DISTINCT STR(?arch); separator="|") AS ?archs)
  (GROUP_CONCAT(DISTINCT STR(?her); separator="|") AS ?hers)
  (GROUP_CONCAT(DISTINCT ?eg; separator="|") AS ?egs)
  (GROUP_CONCAT(DISTINCT ?kn; separator="|") AS ?kns)
  (GROUP_CONCAT(DISTINCT ?addr; separator="|") AS ?addrs)
  (GROUP_CONCAT(DISTINCT STR(?dem); separator="|") AS ?dems)
  (GROUP_CONCAT(DISTINCT STR(?mat); separator="|") AS ?mats)
  (GROUP_CONCAT(DISTINCT STR(?col); separator="|") AS ?cols)
WHERE {
  VALUES ?item { %s }
  OPTIONAL { ?item rdfs:label ?lbl . FILTER(LANG(?lbl) = "ru") }
  OPTIONAL { ?item wdt:P625 ?c }
  OPTIONAL { ?item wdt:P31 ?p31 }
  OPTIONAL { ?item p:P571/psv:P571 ?incN . ?incN wikibase:timeValue ?incV ; wikibase:timePrecision ?incP }
  OPTIONAL { ?item wdt:P1619 ?open }
  OPTIONAL { ?item wdt:P149 ?style }
  OPTIONAL { ?item wdt:P84 ?arch }
  OPTIONAL { ?item wdt:P1435 ?her }
  OPTIONAL { ?item wdt:P5381 ?eg }
  OPTIONAL { ?item wdt:P1483 ?kn }
  OPTIONAL { ?item wdt:P6375 ?addr }
  OPTIONAL { ?item wdt:P576 ?dem }
  OPTIONAL { ?item wdt:P186 ?mat }
  OPTIONAL { ?item wdt:P462 ?col }
} GROUP BY ?item'''

Q_LABELS = '''SELECT ?item ?ru ?en WHERE {
  VALUES ?item { %s }
  OPTIONAL { ?item rdfs:label ?ru . FILTER(LANG(?ru) = "ru") }
  OPTIONAL { ?item rdfs:label ?en . FILTER(LANG(?en) = "en") }
}'''

QID = re.compile(r'Q\d+$')


def qid(uri: str) -> str:
    return uri.rsplit('/', 1)[-1]


def year_of(iso: str):
    m = re.match(r'(-?\d{1,4})-', iso)
    return int(m.group(1)) if m else None


def split(v):
    return [x for x in v.split('|') if x] if v else []


def main(city_dir: str):
    city = City(city_dir)
    cfg = city.local.get('wikidata')
    if not cfg:
        log('no wikidata section in', city.local_cfg_path)
        return 0
    http = Http(min_interval=2.0)
    ep = cfg['sparql']
    hdr = {'Accept': 'application/sparql-results+json'}

    def sparql(q):
        return http.fetch_json(ep, data={'query': q}, method='POST', headers=hdr)['results']['bindings']

    s, w, n, e = city.bbox
    want = {}
    try:
        # 2 x 2 tiles keep each box query small
        for i in range(2):
            for j in range(2):
                box = {'s': s + (n - s) * j / 2, 'n': s + (n - s) * (j + 1) / 2,
                       'w': w + (e - w) * i / 2, 'e': w + (e - w) * (i + 1) / 2}
                for b in sparql(Q_BOX % box):
                    want[qid(b['item']['value'])] = None
        n_box = len(want)
        osm = load_json(city.path('osm_buildings.json'), {'buildings': []})
        for b in osm['buildings']:
            for q in re.split(r'[;, ]+', b['tags'].get('wikidata', '')):
                if QID.match(q):
                    want.setdefault(q, None)
        wv = load_json(city.path('wikivoyage.json'), {'objects': []})
        for o in wv['objects']:
            if QID.match(o.get('wdid') or ''):
                want.setdefault(o['wdid'], None)
        ids = sorted(want, key=lambda q: int(q[1:]))
        log(f'wikidata: {n_box} items with coordinates in the bbox, {len(ids)} with the linked ones')
        items = {}
        for k in range(0, len(ids), BATCH):
            vals = ' '.join('wd:' + q for q in ids[k:k + BATCH])
            for b in sparql(Q_PROPS % vals):
                q = qid(b['item']['value'])
                g = lambda name: b.get(name, {}).get('value', '')  # noqa: E731
                rec = {'label': g('label')}
                m = re.match(r'Point\(([-\d.]+) ([-\d.]+)\)', g('coord'))
                if m:
                    rec['lon'] = float(m.group(1))
                    rec['lat'] = float(m.group(2))
                rec['p31'] = [qid(x) for x in split(g('p31s'))]
                inc = []
                for x in split(g('incs')):
                    v, _, p = x.rpartition('/')
                    y = year_of(v)
                    if y is not None:
                        inc.append([y, int(p) if p.isdigit() else 9])
                rec['inception'] = sorted(inc)
                rec['opened'] = sorted(y for y in (year_of(x) for x in split(g('opens'))) if y is not None)
                rec['style'] = [qid(x) for x in split(g('styles'))]
                rec['architect'] = [qid(x) for x in split(g('archs'))]
                rec['heritage'] = [qid(x) for x in split(g('hers'))]
                rec['egrokn'] = split(g('egs'))
                rec['knid'] = split(g('kns'))
                rec['address'] = split(g('addrs'))
                rec['demolished'] = sorted(y for y in (year_of(x) for x in split(g('dems'))) if y is not None)
                rec['material'] = [qid(x) for x in split(g('mats'))]
                rec['colour'] = [qid(x) for x in split(g('cols'))]
                items[q] = {k2: v for k2, v in rec.items() if v not in ('', [], None)}
            log(f'  properties {min(k + BATCH, len(ids))}/{len(ids)}')
        ref = set()
        for rec in items.values():
            for key in ('p31', 'style', 'architect', 'heritage', 'material', 'colour'):
                ref.update(q for q in rec.get(key, []) if QID.match(q))
        ref = sorted(ref, key=lambda q: int(q[1:]))
        labels = {}
        for k in range(0, len(ref), 400):
            vals = ' '.join('wd:' + q for q in ref[k:k + 400])
            for b in sparql(Q_LABELS % vals):
                q = qid(b['item']['value'])
                labels[q] = b.get('ru', {}).get('value') or b.get('en', {}).get('value') or ''
    except Refused as ex:
        log('wikidata: refused:', ex)
        return 2
    save_json(city.path('wikidata.json'), {'items': items, 'labels': labels})
    log(f'wikidata: {len(items)} items, {len(labels)} labels ({http.n_requests} requests, {http.n_cached} cached)'
        f' -> {city.path("wikidata.json")}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'cities/spb'))
