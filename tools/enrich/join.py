"""Stage 3: join the external registers to the OSM buildings.

    .venv/bin/python -I tools/enrich/join.py cities/spb

Reads   .cache/enrich/<city>/{osm_buildings,gisgkh,wikivoyage,wikidata}.json   (a missing register is skipped)
Writes  .cache/enrich/<city>/joined.json      { "<building id>": { "gkh": {...}, "wv": {...}, "wd": [...] } }
        .cache/enrich/<city>/join_stats.json  match rates per source and method

Join rules (details in docs/style/sources.md):
  GIS ZhKH   normalised street + house/corpus/литера; the register point must lie within 300 m of the building.
  heritage   normalised address (any of the object's addresses) and/or the object's point inside the footprint.
             Refused on a new building that stands on an old plot: eight storeys or more under a record that is
             wholly pre-1918, or a строение the record does not name while the housing register or OSM dates the
             building from 1957 on, or an annex record on a shopping centre of 5,000 m2 or more. A church record
             goes to the church when the address also covers its neighbours. Inside one ensemble the main record
             goes to the largest footprint, records of wings, services, numbered corpora, fences and gardens to
             the smaller ones.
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
from vwe_dates import parse_osm_date, parse_phases  # noqa: E402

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
    r'подводная|планировка|планировочн\w*|дорожка|дорожки|газон|партер|остров|насыпь|дамба|причал|эллинг)\b'
    r'|^(?:\w+\s){1,2}(?:ограда|ограды|ограждение|решетка|решетки)\b')       # "каменная ограда"
SACRED_NAME = re.compile(r'(?:^|\s)(?:церковь|церкви|собор|храм|костел|костёл|кирха|часовня|мечеть|синагога|молельня|'
                         r'кенасса|дацан)(?:\s|$|,)', re.I)
SACRED_BUILDING = {'church', 'cathedral', 'chapel', 'mosque', 'synagogue', 'temple', 'religious', 'shrine'}
TALL = 8                  # storeys: nothing built before 1918 in the city reaches this
NEW_YEAR = 1957           # a housing-register or OSM year from here on dates a building of the new city
BIG_MALL = 5000.0         # m2: a shopping centre this large is not one of the corpora of an old market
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
        self.by_wikidata = defaultdict(list)     # OSM wikidata tag -> building indices
        for i, b in enumerate(buildings):
            for q in re.split(r'[;, ]+', b['tags'].get('wikidata', '')):
                if q.startswith('Q'):
                    self.by_wikidata[q].append(i)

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


def levels_of(tags):
    m = re.match(r'\s*(\d+)', tags.get('building:levels', ''))
    return int(m.group(1)) if m else None


def new_building_years(idx, joined):
    """{building index: year} where the housing register or OSM dates the building from NEW_YEAR on."""
    out = {}
    for i, b in enumerate(idx.b):
        ys = []
        g = joined.get(i, {}).get('gkh') if i in joined else None
        if g:
            y = g['year'] or g['commissioned']
            if y.isdigit():
                ys.append(int(y))
        y, _ = parse_osm_date(b['tags'].get('start_date', ''))
        if y:
            ys.append(y)
        if ys and max(ys) >= NEW_YEAR:
            out[i] = max(ys)
    return out


def record_is_old(o) -> bool:
    """Every dated phase of the record lies before 1918 (restorations and designs aside)."""
    ps = [p for p in parse_phases(o['year'] + ' ; ' + o['author']) if p.kind != 'skip']
    return bool(ps) and max(p.y1 for p in ps) < 1918


def refuse(idx, o, i, house, new_years, c) -> bool:
    """A record of an old building must not describe the new building on the same plot (fault 4 of sources.md 5.4)."""
    tags = idx.b[i]['tags']
    lv = levels_of(tags)
    if lv is not None and lv >= TALL and record_is_old(o):
        c['refused: 8 storeys or more under a pre-1918 record'] += 1
        return True
    if i in new_years and record_is_old(o):
        stro = {h.s for _, h in idx.pairs[i] if h.s}
        if stro and (house is None or house.s not in stro):
            c['refused: строение not in the record, building dated from 1957 on'] += 1
            return True
    if (tags.get('shop') == 'mall' and idx.geoms[i].area >= BIG_MALL
            and (is_annex(o) or o.get('complex') == o['knid'])):
        c['refused: annex record on a large shopping centre'] += 1
        return True
    return False


def is_sacred_building(tags) -> bool:
    return tags.get('building') in SACRED_BUILDING or tags.get('amenity') == 'place_of_worship'


def join_wikivoyage(idx, objs, stats, new_years=None):
    """-> {building index: [(score, object)]}"""
    city = idx.city
    hits = defaultdict(list)
    c = Counter()
    new_years = new_years or {}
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
        houses = {}
        for key, house in pairs:
            for t, i in idx.candidates(key, house):
                if en is None or idx.dist(i, *en) <= WV_MAX_DIST:
                    cands[i] = min(t, cands.get(i, 9))
                    houses.setdefault(i, house)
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
            method = 'unmatched: point on a building with another address'
        else:
            method = 'unmatched: no address match, point on no building'
        # The building's own OSM wikidata tag names the record's item and the record's point is on it: the
        # strongest link there is ("Училище Святого Петра", Q2388897, has another house number in OSM). The root
        # record of an ensemble shares its item with the main building: there it counts as a point only.
        same_q = [i for i in idx.by_wikidata.get(o['wdid'] or '-', [])
                  if en is not None and idx.geoms[i].distance(Point(*en)) <= NEAR_FOOTPRINT]
        if same_q and len(idx.by_wikidata[o['wdid']]) <= 3:
            i = at if at in same_q else same_q[0]
            sc = 3 if o.get('complex') == o['knid'] else 5
            if not any(j == i and s0 >= sc for s0, j in got):
                got = [(s0, j) for s0, j in got if j != i] + [(sc, i)]
                c['heritage record linked by the wikidata id of the building'] += 1
                if method.startswith('unmatched'):
                    method = 'wikidata id + point'
        if method.startswith('unmatched'):
            c[method] += 1
            continue
        if SACRED_NAME.search(' ' + o['name'].lower() + ' ') and len(got) > 1:
            # "церковь ..., Малая Конюшенная улица, 1-3": the church, not the house next door
            holy = [(sc, i) for sc, i in got if is_sacred_building(idx.b[i]['tags'])]
            if holy and len(holy) < len(got):
                c['church record kept to the church only'] += 1
                got = holy
        got = [(sc, i) for sc, i in got if not refuse(idx, o, i, houses.get(i), new_years, c)]
        if not got:
            continue
        c['matched: ' + method] += 1
        for sc, i in got:
            hits[i].append((sc, o))
    stats['wikivoyage'] = dict(c)
    return hits


# Records that rank after the house itself when the evidence is equal (a wing, a corpus, the services ...).
_WING = re.compile(r'^(?:(?:[\w-]+\s){0,2}флигел|дворов|служб|служебн|хозяйствен|корпус|[\w-]*(?:западн|восточн|северн|южн)\w*\s+'
                   r'корпус|(?:левый|правый|боковой)\s+корпус|конюшн|каретн|сара[йи]|ледник|прачечн|кухон|баня|оранжере|'
                   r'сторожк|будка|котельн|гараж|ограда|сад\b|дом для сторожей)')
# Annex records of an ensemble in the narrow sense of fault 3 (sources.md 5.4): services, wings, a numbered corpus,
# a corpus "of the building", fences, gardens and the small yard buildings. "Корпус Бенуа" is no annex.
_ANNEX = re.compile(r'^(?:(?:[\w-]+\s){0,2}флигел|дворов\w*\s+(?:флигел|корпус|постройк)|служб|служебн|хозяйствен|'
                    r'корпус\s*№?\s*\d+\w?\s*(?:\(|$)|корпуса\b|(?:[\w-]+\s)?корпус\s+здани|конюшн|каретн|сара[йи]|ледник|'
                    r'прачечн|кухон|баня|оранжере|сторожк|будка|котельн|гараж|ограда|сад\b|дом для сторожей)')
_ROOT = re.compile(r'^(?:комплекс|ансамбль|усадьба|домовладение|жилой городок|городок|участок|территория)')
BIG_SHARE = 0.5           # a footprint this share of the ensemble's largest one is a main building, not an annex


def group_of(o):
    """Records of one ensemble: the same complex number, or (no complex) the same address line."""
    return o.get('complex') or ('addr', re.sub(r'\s+', ' ', o['address'].lower()).strip())


def is_annex(o) -> bool:
    return bool(_ANNEX.match(o['name'].lower().replace('ё', 'е')))


def largest_of_groups(idx, hits):
    """{group: area of the largest footprint that received any record of the group}"""
    out = {}
    for i, cands in hits.items():
        for _, o in cands:
            g = group_of(o)
            out[g] = max(out.get(g, 0.0), idx.geoms[i].area)
    return out


def pick_wikivoyage(cands, area=None, largest=None):
    """The most specific heritage object for a building.

    Ensembles (fault 3 of sources.md 5.4): when `area` and `largest` ({group: largest footprint area}) are given,
    a footprint at least BIG_SHARE of its ensemble's largest one takes a main record of the ensemble (the palace,
    the ministry) over an annex record (the services, a corpus, a wing) of the same ensemble, whatever the evidence:
    an annex's point often falls inside the big outline that holds it. A smaller footprint takes the annex record
    when the evidence is equal.
    """
    big, small = set(), set()
    if area is not None and largest:
        with_main = {group_of(o) for _, o in cands if not is_annex(o)}
        with_annex = {group_of(o) for _, o in cands if is_annex(o)}
        for g in with_main & with_annex:
            (big if area >= BIG_SHARE * largest[g] else small).add(g)
        if big:
            cands = [(sc, o) for sc, o in cands if not (is_annex(o) and group_of(o) in big)]

    def key(sc_o):
        sc, o = sc_o
        nm = o['name'].lower()
        # equal evidence: the house itself, then the complex it belongs to, then a wing sharing the address
        kind = 2 if _WING.match(nm) else (1 if _ROOT.match(nm) else 0)
        if group_of(o) in small and is_annex(o):
            kind = -1
        return (-sc, kind, 0 if o['year'] else 1)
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
        hits = join_wikivoyage(idx, wv['objects'], stats, new_building_years(idx, joined))
        largest = largest_of_groups(idx, hits)
        moved = Counter()
        for i, cands in hits.items():
            joined[i]['wv'] = pick_wikivoyage(cands, idx.geoms[i].area, largest)
            was = is_annex(pick_wikivoyage(cands))
            now = is_annex(joined[i]['wv'])
            if was and not now:
                moved['main record of an ensemble given to a large footprint instead of an annex record'] += 1
            elif now and not was:
                moved['annex record given to a small footprint instead of the main record'] += 1
        stats['wikivoyage'].update(moved)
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
