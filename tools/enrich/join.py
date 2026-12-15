"""Stage 3: join the external registers to the OSM buildings.

    .venv/bin/python -I tools/enrich/join.py cities/spb

Reads   .cache/enrich/<city>/{osm_buildings,gisgkh,wikivoyage,wikidata}.json   (a missing register is skipped)
Writes  .cache/enrich/<city>/joined.json      { "<building id>": { "gkh": {...}, "wv": {...}, "wd": [...] } }
        .cache/enrich/<city>/join_stats.json  match rates per source and method

Join rules (details in docs/style/sources.md):
  GIS ZhKH   normalised street + house/corpus/литера; the register point must lie within 300 m of the building.
  heritage   normalised address (any of the object's addresses) and/or the object's point inside the footprint.
  Wikidata   the OSM wikidata tag, the heritage object's Wikidata id / register number, or (buildings only) the
             item's point inside the footprint together with a non-contradicting address.
"""
import math
import os
import re
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapely import STRtree  # noqa: E402
from shapely.geometry import MultiPolygon, Point, Polygon  # noqa: E402

from vwe_address import (House, house_tier, parse_address_line, parse_gisgkh_address, parse_house,  # noqa: E402
                         street_key, street_name_only)
from vwe_common import City, load_json, log, save_json  # noqa: E402

GKH_MAX_DIST = 300.0     # m, register point to building centroid (register points are geocoded addresses)
WV_MAX_DIST = 250.0      # m, heritage point to an address-matched building
NEAR_FOOTPRINT = 4.0     # m, a point this close to a footprint counts as on it

# Heritage objects that are not buildings (first word of the name, lower case, ё -> е).
NOT_BUILDING = re.compile(
    r'^(?:ограда|ограды|ограждение|ворота|решетка|сад|сады|сквер|парк|бульвар|мост|мосты|набережная|набережные|фонтан|'
    r'фонтаны|памятник|монумент|обелиск|колонна|бюст|статуя|скульптур\w*|могила|надгробие|склеп|захоронение|некрополь|'
    r'кладбище|пристань|спуск|спуски|стенка|канал|бассейн|пруд|пруды|территория|участок|фонарь|фонари|ледорез|грот|'
    r'терраса|лестница|лестничные|тумба|тротуар|мощение|мостовая|верстовой|столб|якорь|пушка|пушки|скамья|ваза|вазы|'
    r'палисадник|палисадники|аллея|двор|площадь|плац|вал|ров|бастион|куртина|равелин|кронверк|стена|стены|'
    r'подпорная|гранитн\w*|чугунн\w*|металлическ\w*|торшер\w*|флагшток\w*|трамвай\w*|паровоз|крейсер|ледокол|'
    r'подводная|планировка|планировочн\w*|дорожка|дорожки|газон|партер|остров|насыпь|дамба|причал|эллинг)\b')
# Wikidata classes whose inception is the date of a building (and not of an organisation, a street, a statue).
WD_BUILDING = {
    'Q2319498', 'Q41176', 'Q13402009', 'Q1577547', 'Q16560', 'Q1802963', 'Q16970', 'Q2031836', 'Q24354',
    'Q1021645', 'Q1244442', 'Q35112127', 'Q3947', 'Q18760388', 'Q1662011', 'Q24699794', 'Q63099748', 'Q1497364',
    'Q655686', 'Q2977', 'Q44539', 'Q1975485', 'Q19899465', 'Q1339195', 'Q1060829', 'Q24817286', 'Q1181413',
    'Q12104567', 'Q83405', 'Q55488', 'Q11315', 'Q41253', 'Q96083918', 'Q785952', 'Q132510', 'Q12292478',
}
WD_NOT_BUILDING = {'Q79007', 'Q12280', 'Q4989906', 'Q174782', 'Q907698', 'Q2175765', 'Q928830', 'Q22808403',
                   'Q5003624', 'Q839954', 'Q23442', 'Q734271', 'Q15243209', 'Q1068842', 'Q1107656', 'Q2026833',
                   'Q22698', 'Q12284', 'Q4022', 'Q860861', 'Q179700', 'Q39614', 'Q1251403', 'Q3840711', 'Q148571',
                   'Q1081138', 'Q19860854'}


def building_geom(b):
    def poly(rings):
        pts = [list(zip(r[0::2], r[1::2])) for r in rings]
        return Polygon(pts[0], pts[1:])
    g = poly(b['rings'])
    if b.get('extra'):
        parts = [g] + [Polygon(list(zip(r[0::2], r[1::2]))) for r in b['extra']]
        g = MultiPolygon([p if p.is_valid else p.buffer(0) for p in parts if p.area > 0]) if parts else g
    if not g.is_valid:
        g = g.buffer(0)
    return g


def osm_address_pairs(tags):
    """[(street_key, House)] of a building: addr:*, addr2:* ... addr4:*, addr:street2."""
    out = []
    main = parse_house(tags.get('addr:housenumber', ''))
    st = street_key(tags.get('addr:street', '') or tags.get('addr:place', ''))
    if st and main:
        out.append((st, main))
    for i in (2, 3, 4):
        s2 = tags.get(f'addr{i}:street') or (tags.get('addr:street2') if i == 2 else '')
        if not s2:
            continue
        h2 = parse_house(tags.get(f'addr{i}:housenumber', '') or (tags.get('addr:housenumber2', '') if i == 2 else ''))
        if not h2 and main and main.frac and i == 2:      # "1/23" on the first street is 23 on the second
            h2 = House(main.frac, lit=main.lit)
        if h2:
            out.append((street_key(s2), h2))
    return out


class Index:
    def __init__(self, city, buildings):
        self.city = city
        self.b = buildings
        self.geoms = [building_geom(b) for b in buildings]
        self.tree = STRtree(self.geoms)
        self.by_street = defaultdict(list)       # street key -> [(House, building index)]
        self.pairs = []
        for i, b in enumerate(buildings):
            ps = osm_address_pairs(b['tags'])
            self.pairs.append(ps)
            for st, h in ps:
                self.by_street[st].append((h, i))
        self.by_name = defaultdict(set)
        for st in self.by_street:
            self.by_name[street_name_only(st)].add(st)

    def street(self, key):
        """OSM street key for a register street key ('' when the street has no addressed building in OSM)."""
        if key in self.by_street:
            return key
        cands = self.by_name.get(street_name_only(key), ())
        return next(iter(cands)) if len(cands) == 1 else ''

    def candidates(self, key, house):
        """[(tier, building index)] on the street."""
        st = self.street(key)
        out = []
        if st:
            for h, i in self.by_street[st]:
                t = house_tier(house, h)
                if t:
                    out.append((t, i))
        return out

    def at_point(self, e, n):
        """Index of the building whose footprint holds the point (or lies within NEAR_FOOTPRINT of it), or None."""
        p = Point(e, n)
        best = None
        for i in self.tree.query(p.buffer(NEAR_FOOTPRINT)):
            g = self.geoms[i]
            d = 0.0 if g.contains(p) else g.distance(p)
            if d <= NEAR_FOOTPRINT and (best is None or d < best[0] or (d == best[0] and g.area < self.geoms[best[1]].area)):
                best = (d, int(i))
        return best[1] if best else None

    def dist(self, i, e, n):
        b = self.b[i]
        return math.hypot(b['e'] - e, b['n'] - n)


def join_gisgkh(idx, rows, stats):
    """-> {building index: [(tier, row)]}"""
    city = idx.city
    hits = defaultdict(list)
    c = Counter()
    for r in rows:
        p = parse_gisgkh_address(r['full_address'])
        if not p:
            c['unparsed'] += 1
            continue
        loc, key, house = p
        has_pt = r['latitude'] is not None and r['qc_geo'] in ('Точные координаты', 'Ближайший дом')
        en = city.to_en(r['latitude'], r['longitude']) if r['latitude'] is not None else None
        if r['latitude'] is not None and not city.in_bbox(r['latitude'], r['longitude']):
            c['outside bbox'] += 1
            continue
        if loc:
            c['other locality'] += 1
            continue
        c['rows in bbox'] += 1
        cands = idx.candidates(key, house)
        if has_pt:
            near = [(t, i) for t, i in cands if idx.dist(i, *en) <= GKH_MAX_DIST]
            if cands and not near:
                c['rejected: > 300 m from the register point'] += 1
            cands = near
        if not cands and house.frac and has_pt:
            # corner house tagged in OSM on the crossing street: "70/33" here is "33/70" or "33" there
            p0 = Point(*en)
            for i in idx.tree.query(p0.buffer(120.0)):
                for st, h in idx.pairs[i]:
                    if h.n1 == house.frac and h.frac == house.n1 and h.letter == house.letter and h.k == house.k:
                        cands.append((2, int(i)))
        if not cands:
            c['no OSM building with this address'] += 1
            continue
        best = min(t for t, _ in cands)
        c[f'matched (tier {best})'] += 1
        for t, i in cands:
            if t == best:
                hits[i].append((t, r))
    stats['gisgkh'] = dict(c)
    return hits


def pick_gisgkh(idx, i, cands):
    """One register row for a building: tier 1 before tier 2, then the row nearest to the building."""
    best_t = min(t for t, _ in cands)
    rows = [r for t, r in cands if t == best_t]

    def key(r):
        has_year = 0 if (r['building_year'] or r['comissioning_year']) else 1
        d = 1e9
        if r['latitude'] is not None:
            d = idx.dist(i, *idx.city.to_en(r['latitude'], r['longitude']))
        return (has_year, d)
    rows.sort(key=key)
    r = rows[0]
    return {'tier': best_t, 'address': r['full_address'], 'year': r['building_year'],
            'commissioned': r['comissioning_year'], 'reconstructed': r['reconstruction_year'],
            'series': r['plan_series'], 'walls': r['internal_walls_type'], 'flats': r['flats'],
            'area': r['total_area'], 'rows': len(rows), 'guid': r['gisgkh_guid']}


def join_wikivoyage(idx, objs, stats):
    """-> {building index: [(score, object)]}"""
    city = idx.city
    hits = defaultdict(list)
    c = Counter()
    for o in objs:
        if o['type'] != 'architecture':
            c['skipped: not architecture (history, monument, archaeology)'] += 1
            continue
        if o['status'] == 'destroyed':
            c['skipped: destroyed'] += 1
            continue
        nm = o['name'].lower().replace('ё', 'е')
        if NOT_BUILDING.match(nm):
            c['skipped: not a building (fence, garden, bridge ...)'] += 1
            continue
        if o['lat'] is not None and not city.in_bbox(o['lat'], o['lon']):
            c['outside bbox'] += 1
            continue
        c['building objects in bbox'] += 1
        en = city.to_en(o['lat'], o['lon']) if o['lat'] is not None else None
        pairs = parse_address_line(o['address'])
        cands = {}
        for key, house in pairs:
            for t, i in idx.candidates(key, house):
                if en is None or idx.dist(i, *en) <= WV_MAX_DIST:
                    cands[i] = min(t, cands.get(i, 9))
        at = idx.at_point(*en) if en is not None else None
        t1 = [i for i, t in cands.items() if t == 1]
        t2 = [i for i, t in cands.items() if t == 2]
        got = []
        if at is not None and at in cands:
            got.append((4 if cands[at] == 1 else 3, at))
            method = 'address + point'
            # the other buildings carrying exactly this address belong to the same object
            got += [(2, i) for i in t1 if i != at]
        elif t1:
            got += [(2, i) for i in t1]
            method = 'address'
        elif at is not None and (not idx.pairs[at] or not pairs) and o['precise']:
            got.append((3, at))
            method = 'point (building or object has no usable address)'
        elif t2:
            got += [(1, i) for i in t2]
            method = 'address, other литера'
        elif at is not None:
            c['unmatched: point on a building with another address'] += 1
            continue
        else:
            c['unmatched: no address match, point on no building'] += 1
            continue
        c['matched: ' + method] += 1
        for sc, i in got:
            hits[i].append((sc, o))
    stats['wikivoyage'] = dict(c)
    return hits


_WING = re.compile(r'^(?:флигел|дворов|служебн|хозяйствен|корпус|конюш|каретн|сара|ледник|прачечн|кухон|баня|'
                   r'оранжере|сторожк|будка|котельн|гараж)')
_ROOT = re.compile(r'^(?:комплекс|ансамбль|усадьба|домовладение|жилой городок|городок|участок|территория)')


def pick_wikivoyage(cands):
    """The most specific heritage object for a building."""
    def key(sc_o):
        sc, o = sc_o
        nm = o['name'].lower()
        # equal evidence: the house itself, then the complex it belongs to, then a wing sharing the address
        return (-sc, 2 if _WING.match(nm) else (1 if _ROOT.match(nm) else 0), 0 if o['year'] else 1)
    cands = sorted(cands, key=key)
    sc, o = cands[0]
    return {'score': sc, 'knid': o['knid'], 'knidNew': o['knidNew'], 'name': o['name'], 'address': o['address'],
            'year': o['year'], 'author': o['author'], 'style': o['style'], 'wdid': o['wdid'],
            'protection': o['protection'], 'page': o['page'], 'objects': len(cands)}


def main(city_dir: str):
    city = City(city_dir)
    osm = load_json(city.path('osm_buildings.json'))
    if not osm:
        log('run osm_extract.py first')
        return 1
    buildings = osm['buildings']
    idx = Index(city, buildings)
    stats = {'buildings': len(buildings),
             'buildings with street and house number': sum(1 for p in idx.pairs if p)}
    joined = defaultdict(dict)

    rows = load_json(city.path('gisgkh.json'))
    if rows:
        for i, cands in join_gisgkh(idx, rows, stats).items():
            joined[i]['gkh'] = pick_gisgkh(idx, i, cands)
        stats['gisgkh']['buildings matched'] = sum(1 for v in joined.values() if 'gkh' in v)

    wd = load_json(city.path('wikidata.json'), {'items': {}, 'labels': {}})
    items = wd['items']
    by_knid = {}
    for q, it in items.items():
        for k in it.get('knid', []):
            by_knid.setdefault(k, q)

    wv = load_json(city.path('wikivoyage.json'))
    if wv:
        for i, cands in join_wikivoyage(idx, wv['objects'], stats).items():
            joined[i]['wv'] = pick_wikivoyage(cands)
        stats['wikivoyage']['buildings matched'] = sum(1 for v in joined.values() if 'wv' in v)

    # Wikidata: tag, heritage link, then point-in-footprint for building items
    c = Counter()
    used = set()
    for i, b in enumerate(buildings):
        qs = []
        for q in re.split(r'[;, ]+', b['tags'].get('wikidata', '')):
            if q in items:
                qs.append((q, 'osm tag'))
        w = joined[i].get('wv') if i in joined else None
        if w:
            q = w['wdid'] if w['wdid'] in items else by_knid.get(w['knid'])
            if q and q not in [x for x, _ in qs]:
                qs.append((q, 'heritage list'))
        if qs:
            joined[i]['wd'] = [{'q': q, 'via': via} for q, via in qs]
            for q, via in qs:
                used.add(q)
                c['linked by ' + via] += 1
    for q, it in items.items():
        if q in used or 'lat' not in it:
            continue
        cls = set(it.get('p31', []))
        if not (cls & WD_BUILDING) or (cls & WD_NOT_BUILDING and not cls & (WD_BUILDING - {'Q2319498'})):
            continue
        if not (it.get('inception') or it.get('style')) or it.get('demolished'):
            continue
        if NOT_BUILDING.match((it.get('label') or '').lower().replace('ё', 'е')):
            continue
        if not city.in_bbox(it['lat'], it['lon']):
            continue
        i = idx.at_point(*city.to_en(it['lat'], it['lon']))
        if i is None:
            c['point on no building'] += 1
            continue
        pairs = [p for a in it.get('address', []) for p in parse_address_line(a)]
        if pairs and idx.pairs[i]:
            ok = any(st == idx.street(k) and house_tier(h, bh) for k, h in pairs for st, bh in idx.pairs[i])
            if not ok:
                c['point on a building with another address'] += 1
                continue
        if 'wd' in joined[i] or 'wv' in joined[i]:
            c['point on a building that already has a heritage record'] += 1
            continue
        joined[i]['wd'] = [{'q': q, 'via': 'point'}]
        c['linked by point'] += 1
    c['buildings matched'] = sum(1 for v in joined.values() if 'wd' in v)
    stats['wikidata'] = dict(c)

    out = {str(buildings[i]['id']): v for i, v in joined.items() if v}
    save_json(city.path('joined.json'), out)
    save_json(city.path('join_stats.json'), stats, indent=1)
    log(f'join: {len(out)} of {len(buildings)} buildings carry at least one register record')
    for src in ('gisgkh', 'wikivoyage', 'wikidata'):
        if src in stats:
            log(f'  {src}:')
            for k, v in sorted(stats[src].items(), key=lambda kv: -kv[1]):
                log(f'    {v:6d}  {k}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'cities/spb'))
