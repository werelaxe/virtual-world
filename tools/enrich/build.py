"""Stage 4: decide year and style for every building and write cities/<id>/enrich.json.

    .venv/bin/python -I tools/enrich/build.py cities/spb

Reads   .cache/enrich/<city>/{osm_buildings,osm_streets,joined,wikidata,wikivoyage}.json,
        tools/enrich/cities/<id>_landmarks.json
Writes  cities/<id>/enrich.json                 the product (fields are described in docs/style/sources.md)
        .cache/enrich/<city>/build_stats.json   coverage and validation numbers for the report
        .cache/enrich/<city>/decisions.json     per building: how the style was reached (for debugging and the map)

Order of evidence for the style ("ar"), first hit wins:
    landmark table  ->  OSM building:architecture ("tag")  ->  style named by a register ("source")
    ->  sourced year through the year ranges ("year")  ->  estimate from type, series, neighbours ("estimate")
"""
import json
import math
import os
import re
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from shapely import STRtree, polygonize, unary_union  # noqa: E402
from shapely.geometry import LineString, Point, Polygon, box  # noqa: E402

from join import WD_BUILDING, Index  # noqa: E402
from vwe_common import STYLES, City, load_json, log, save_json  # noqa: E402
from vwe_dates import facade_phase, osm_date_constraint, parse_heritage, parse_osm_date  # noqa: E402
from vwe_people import NameIndex, norm_list, people_in_prose  # noqa: E402
from vwe_style import (ERA_OF, HISTORIC, INDUSTRIAL_TYPES, RESIDENTIAL, SACRED_TYPES, STYLE_YEARS,  # noqa: E402
                       UTILITY_TYPES, WD_STYLE, brick_hint, fits, pick, series_says_pre1917, style_from_osm_tag,
                       style_from_series, style_from_wd, style_from_wv, style_from_year, unit)

# Register years that are fillers, not dates (measured: under 25 % of them fall within 5 years of the heritage dating).
# 1756, 1777 and 1806 added after the second fact check (sources.md 5.4): 26, 22 and 24 rows against a mean of 0.1,
# 0.6 and 3.8 in the 7 years on either side; 2 of 14, 1 of 10 and 8 of 15 agree with a heritage phase within 5
# years, against 80 % for an ordinary year of 1840-1914.
GKH_PLACEHOLDER_YEARS = {1756, 1777, 1798, 1806, 1828, 1846, 1916, 1917}
NEIGH_RADIUS = 250.0       # m: sourced buildings further away do not vote
KERNEL = 40.0              # m: distance at which a vote halves
W_SAME_PLOT = 8.0          # same street and house number (a courtyard wing of a dated front house)
W_SAME_BLOCK = 3.0         # inside the same street block
SHARPEN = 1.5              # exponent on the weights before sampling a historic style
LISTED_BIAS = 0.6          # votes of listed monuments for the "valuable" styles count less for unlisted buildings
TINY_AREA = 30.0           # m2: an unaddressed, untyped building smaller than this is a shed or a booth
WORKS_LANDUSE = {'industrial', 'railway', 'port', 'depot'}
TALL_OLD = 5               # storeys: a register year before OLD_MAX on a house this tall dates a predecessor
OLD_MAX = 1840
REBUILD_GAP = 20           # years: an older first-construction year gives way to a register's guessed rebuild phase
# Wikidata classes of an institution: its inception is the founding of the school or the museum, not the building's
# date, unless the item is also a building class (the designation "памятник архитектуры" alone does not count).
WD_INSTITUTION = {'Q16917', 'Q3914', 'Q3918', 'Q2385804', 'Q31855', 'Q1664720', 'Q11812394', 'Q33506', 'Q2772772',
                  'Q7075', 'Q1516079', 'Q1497375', 'Q875538', 'Q902104', 'Q189004', 'Q9826', 'Q159334', 'Q40357'}
WD_DESIGNATION = {'Q2319498'}
# Large modern buildings with no register (fault 8 of sources.md 5.4)
BIG_COMMERCIAL = 1500.0    # m2 footprint of a shopping centre or a hotel
COMMERCIAL_KINDS = {'commercial', 'retail', 'office', 'hotel', 'mall', 'supermarket'}
DOCUMENTED_TAGS = ('wikidata', 'wikipedia', 'architect', 'building:architecture', 'start_date', 'old_name',
                   'heritage', 'historic')

ERAS = ('historic', 'avantgarde', 'stalinist', 'khrushchev', 'late_soviet', 'contemporary')
ERA_STYLE = {'avantgarde': 'constructivism', 'stalinist': 'stalinist', 'khrushchev': 'khrushchev',
             'late_soviet': 'soviet_modernism', 'contemporary': 'contemporary'}
EST_HISTORIC = ('classicism', 'eclectic', 'brick_style', 'art_nouveau', 'neoclassical_revival')

GENERIC_NAME = re.compile(r'^(?:жилой дом|доходный дом|дом|флигель|дворовый флигель|дворовые флигели|здание|корпус|'
                          r'служебный корпус|служебный флигель|лицевой дом|особняк|жилой флигель|доходные дома|'
                          r'производственный корпус|комплекс построек|хозяйственный корпус|жилое здание|'
                          r'административное здание|производственное здание|дворовый корпус|главное здание|'
                          r'главный корпус|доходный дом \(?с дворовыми флигелями\)?)$', re.I)


def levels_of(tags):
    m = re.match(r'\s*(\d+(?:\.\d+)?)', tags.get('building:levels', ''))
    if not m:
        return None
    n = int(float(m.group(1)))
    return n if 1 <= n <= 120 else None


def lv_bucket(lv):
    if lv is None:
        return '?'
    for hi, name in ((1, '1'), (3, '2-3'), (5, '4-5'), (7, '6-7'), (9, '8-9'), (16, '10-16')):
        if lv <= hi:
            return name
    return '17+'


def type_bucket(kind):
    if kind in RESIDENTIAL:
        return 'residential'
    if kind == 'yes':
        return 'yes'
    if kind in ('school', 'kindergarten', 'university', 'college', 'hospital', 'public', 'government', 'civic',
                'clinic', 'policlinic', 'polyclinic', 'museum', 'theatre', 'library', 'fire_station', 'train_station',
                'transportation', 'sports_centre', 'stadium'):
        return 'civic'
    if kind in ('office', 'commercial', 'retail', 'hotel', 'store', 'mall', 'supermarket', 'bank'):
        return 'commercial'
    if kind in SACRED_TYPES:
        return 'sacred'
    return 'other'


def heritage_architects(phases, chosen, names, author='', limit: int = 3) -> str:
    """Architects of a heritage record in the nominative, those of the facade phase first, then those of the other
    phases before 1918 in their order. Restorations and designs ('skip' phases) and people who are not architects
    (sculptors, engineers, restorers, craftsmen) are left out (fault 9 of sources.md 5.4)."""
    order = ([chosen] if chosen is not None else []) + [p for p in phases if p is not chosen and p.kind != 'skip'
                                                        and p.y0 < 1918]
    people = [x for ph in order for x in ph.architects]
    if chosen is not None and not chosen.architects and chosen in phases:
        # the dated front names nobody: an architect the record dates to a later phase altered it and did not
        # design it (Sampsonievsky Cathedral, 1728-1740: Aplaksin and Lanceray are named for 1909; second fact
        # check, 5.4). An architect named before any date may belong to any phase and stays.
        k = phases.index(chosen)
        people = [x for ph in order for x in ph.architects
                  if ph not in phases[k + 1:] or any(x is g for g in ph.guessed)]
    if not phases:                        # an undated record: every architect it names
        people = [x for x in people_in_prose(author) if x.role == 'arch']
    out = []
    for x in people:
        n = names.nominative(x)
        if n not in out:
            out.append(n)
    return '; '.join(out[:limit])


def wd_building_date(it) -> bool:
    """The item's inception dates a building (not a school, a museum or an ensemble founded earlier)."""
    p31 = set(it.get('p31', []))
    if not p31 & WD_BUILDING:
        return False
    return not (p31 & WD_INSTITUTION) or bool(p31 & (WD_BUILDING - WD_DESIGNATION))


def clean_name(name: str) -> str:
    n = re.sub(r'\s*\((?:с |со |в составе|комплекс|литер)[^)]*\)', '', name).strip()
    return re.sub(r'\s+', ' ', n)


def build_blocks(streets, buildings):
    """Block id per building: the face of the street network that holds the building's centroid (-1 = none)."""
    es = [b['e'] for b in buildings]
    ns = [b['n'] for b in buildings]
    frame = box(min(es) - 400, min(ns) - 400, max(es) + 400, max(ns) + 400)
    lines = [LineString(list(zip(s[0::2], s[1::2]))) for s in streets if len(s) >= 4]
    lines.append(frame.exterior)
    faces = [f for f in polygonize([unary_union(lines)]).geoms if f.area < 4e6]
    tree = STRtree(faces)
    out = []
    for e, n in zip(es, ns):
        p = Point(e, n)
        fid = -1
        for i in tree.query(p):
            if faces[i].contains(p):
                fid = int(i)
                break
        out.append(fid)
    return out, len(faces)


def landuse_of_buildings(landuse, buildings):
    polys, kinds = [], []
    for lu in landuse:
        r = lu['ring']
        if len(r) < 6:
            continue
        g = Polygon(list(zip(r[0::2], r[1::2])))
        if not g.is_valid:
            g = g.buffer(0)
        if g.is_empty:
            continue
        polys.append(g)
        kinds.append(lu['k'])
    if not polys:
        return [''] * len(buildings)
    tree = STRtree(polys)
    out = []
    for b in buildings:
        p = Point(b['e'], b['n'])
        k = ''
        for i in tree.query(p):
            if polys[i].contains(p):
                k = kinds[i]
                if k in WORKS_LANDUSE:
                    break
        out.append(k)
    return out


def sourced_facts(b, j, items, labels, landmark, names=None):
    """Everything the registers and tags say about one building.

    Keys (all optional): yr, yrSrc, ar, arSrc, architect, n, c, rc, h, lv, pre1917, listed, period (y0, y1), brick.
    `names`: a vwe_people.NameIndex of the nominative names in the heritage lists.
    """
    names = names or NameIndex()
    tags = b['tags']
    kind = tags.get('building', 'yes')
    lv = levels_of(tags)
    out = {}
    wv = j.get('wv')
    gkh = j.get('gkh')
    wds = [items[d['q']] for d in j.get('wd', []) if d['q'] in items]
    wd_sure = [items[d['q']] for d in j.get('wd', []) if d['q'] in items and d['via'] != 'point']

    # --- a style named by a source, before the year is known
    tag_raw = (tags.get('building:architecture') or tags.get('​building:architecture') or '').strip()
    wv_style = style_from_wv(wv['style']) if wv else None
    wd_qs = [q for it in wds for q in it.get('style', [])]
    named = style_from_osm_tag(tag_raw, None, lv) if tag_raw else None
    ambiguous_word = tag_raw.lower() in ('neoclassicism', 'neoclassical', 'baroque', 'modern', 'egyptian_revival')
    phases = parse_heritage(wv['year'], wv['author']) if wv else []
    n_phases = sum(1 for p in phases if p.kind != 'skip')
    want = None
    if landmark and landmark.get('ar') and not landmark.get('yr'):
        want = STYLE_YEARS.get(landmark['ar'])   # the table knows the style: the year is the register's phase of it
    elif named and not ambiguous_word:
        want = STYLE_YEARS.get(named)
    elif wv_style:
        want = STYLE_YEARS.get(wv_style)
    elif wd_qs and n_phases <= 1:
        # a Wikidata style word chooses among the phases of a register only when there is nothing to choose: with
        # several phases the word often describes the first building or the whole ensemble (fault 5)
        s0 = style_from_wd(wd_qs, None)
        if s0 and not any(WD_STYLE.get(q, '').endswith('*') for q in wd_qs):
            want = STYLE_YEARS.get(s0)

    # --- years: (priority, year, exact, source)
    cand = []
    f, sure = None, False
    later = False                         # the register's facade phase is a rebuild of an older building
    live = [p for p in phases if p.kind != 'skip']
    if wv:
        f, sure = facade_phase(phases, wv['name'], wv['protection'], want, lv)
        out['listed'] = True

    def first_phase_style(y):
        # a style claim that does not come from the register's phase list: an unambiguous OSM tag, or the Wikidata
        # style word read at the exact OSM / Wikidata year
        if named and not ambiguous_word:
            return named
        return style_from_wd(wd_qs, y) if wd_qs else None
    for key in ('start_date', 'building:year_built', 'year_of_construction', 'year_built', 'date_start'):
        v = tags.get(key)
        if not v:
            continue
        y, exact = parse_osm_date(v)
        if y and 1700 <= y <= 2030:
            cand.append((2 if exact else 5, y, exact, 'osm' if exact else 'osm~'))
            break
        con = osm_date_constraint(v)
        if con and con[1] and con[1] <= 1918:
            out['pre1917'] = True
    for it in wds:
        if not it.get('inception') or not wd_building_date(it):
            continue                      # an organisation's founding date is not the building's date
        y, prec = it['inception'][0]
        # several inceptions: the one inside a register phase is the building's, an earlier one is the founding of
        # the institution or a predecessor (Tuchkov Buyan: 1726 and 1763, register 1763-1772)
        inside = [v for v in it['inception'] if v[1] >= 9 and any(p.y0 - 2 <= v[0] <= p.y1 + 2 for p in live)]
        if len(it['inception']) > 1 and inside:
            y, prec = inside[0]
        if not 1700 <= y <= 2030:
            continue
        if prec >= 9:
            cand.append((3, y, True, 'wikidata'))
        elif prec == 8:
            cand.append((5, y + 5, False, 'wikidata~'))
        elif prec == 7:
            out.setdefault('period', (y // 100 * 100, y // 100 * 100 + 99))
    if gkh:
        y = gkh['year'] or gkh['commissioned']
        if y.isdigit():
            y = int(y)
            if y in GKH_PLACEHOLDER_YEARS:
                out['pre1917'] = True
            elif 1703 <= y <= 2030:
                cand.append((6, y, True, 'gkh'))
        if series_says_pre1917(gkh['series']):
            out['pre1917'] = True
    if any(q == 'Q121055800' for it in wds for q in it.get('heritage', [])):
        out['pre1917'] = True             # "historically valuable city-forming object": by city law, pre-1917
    if live and all(p.y1 < 1918 for p in live):
        # the register dates every phase before 1918: a later year from elsewhere is the founding of the
        # institution that uses the building or a repair (BDT: Wikidata 1919, the year of the theatre company)
        late = [c for c in cand if c[1] >= 1918]
        if late:
            cand = [c for c in cand if c not in late]
            out['pre1917'] = True
    if f is not None and not sure:
        # an exact OSM or Wikidata year inside the guessed phase confirms it; inside a later phase it says the
        # rebuild stands (Beloselsky Palace: Demertsov 1799, Stackenschneider 1847-1848, OSM 1847..1848). A year
        # inside the first phase only is the usual first-construction date and says nothing (Nevsky 30: Wikidata
        # 1759, Rastrelli's house, refaced by Jacot in 1829-1831).
        dated = [p for p in live if p.span <= 25 and p.y0 < 1918]
        for c in sorted(c for c in cand if c[3] in ('osm', 'wikidata')):
            hit = [p for p in dated if p.y0 - 2 <= c[1] <= p.y1 + 2]
            if f in hit:
                sure = True
                break
            first_only = hit == [live[0]]
            hit = [p for p in hit if p.y0 > live[0].y1]
            if hit:
                f, sure = hit[-1], True
                break
            if first_only and f is not live[0]:
                # the year falls into the first phase only and a style named outside the register fits that phase
                # and not the guessed later one: the first building stands, the later phases added a storey or a
                # porch (Assignation Bank: OSM 1783..1790, Wikidata classicism, Bertels' storey of 1903-1904;
                # second fact check of sources.md 5.4)
                s1 = first_phase_style(c[1])
                if s1 and fits(s1, live[0].rep) and not fits(s1, f.rep):
                    f, sure = live[0], True
                    break
    if f is not None and f.century and lv is not None and lv >= TALL_OLD and f.rep < OLD_MAX:
        # "кон. XVIII в." on a house of five storeys or more dates a predecessor, like the century of an OSM date:
        # it says "before 1917" and gives no year and no style (second fact check of sources.md 5.4)
        out['pre1917'] = True
        f = None
    if f is not None:
        later = f is not live[0] and f.y0 > live[0].y1
        if f.exact and sure:
            cand.append((1, f.rep, True, 'heritage'))
        elif f.span <= 25:
            cand.append((4, f.rep, False, 'heritage~'))
        else:
            out['period'] = (f.y0, f.y1)
    if lv is not None and lv >= TALL_OLD:
        # five storeys or more before 1840 is a predecessor's date or a raised house: "before 1917" only (fault 1).
        # A heritage year was already chosen with the storeys in mind (facade_phase rule 7) and stays.
        old = [c for c in cand if c[1] < OLD_MAX and not c[3].startswith('heritage')]
        if old:
            cand = [c for c in cand if c not in old]
            out['pre1917'] = True
    if later and f is not None:
        # the register dates a rebuild: a first-construction year from OSM, Wikidata or the housing register
        # (Nevsky 30: Wikidata 1759, the front is Jacot's of 1829-1831) ranks after it (fault 1). When the choice
        # of the phase was a guess, only a year a generation older than it gives way.
        gap = 2 if sure else REBUILD_GAP
        cand = [(c[0] + 10 if (not c[3].startswith('heritage') and c[1] < f.y0 - gap) else c[0],) + c[1:] for c in cand]
    if live and f is not None:
        # a year from OSM or Wikidata a generation before every phase of the register dates a predecessor or the
        # founding of the institution, not this building (Academy printing house: Wikidata 1727, register
        # 1808-1810; second fact check of sources.md 5.4)
        y_first = min(p.y0 for p in live)
        cand = [(c[0] + 10 if (c[0] < 10 and not c[3].startswith('heritage') and c[1] < y_first - REBUILD_GAP)
                 else c[0],) + c[1:] for c in cand]
    yr = None
    if cand:
        cand.sort()
        if want:                          # a year that contradicts the named style loses to one that fits it
            ok = [c for c in cand if want[0] - 6 <= c[1] <= want[1] + 6]
            cand = ok or cand
        _, yr, exact, src = cand[0]
        out['yr'] = yr
        out['yrSrc'] = src

    # --- style
    brick = brick_hint(tags, ((wv or {}).get('name', '') + ' ' + tags.get('name', '')))
    if any('Q40089' in it.get('material', []) for it in wd_sure) and yr and 1860 <= yr <= 1917:
        brick = True
    ar = src = None
    if tag_raw:
        ar = style_from_osm_tag(tag_raw, yr, lv)
        src = 'tag' if ar else None
    if not ar and wv_style:
        ar, src = wv_style, 'source'
    if not ar and wd_qs:
        # a register phase chosen with certainty decides; a guessed phase does not overrule the word (Admiralty)
        ar = style_from_wd(wd_qs, yr, strict=n_phases > 1 and out.get('yrSrc') == 'heritage')
        src = 'source' if ar else None
    if not ar and yr:
        ar, src = style_from_year(yr, b['id'], kind, brick), 'year'
    if not ar and gkh and not out.get('pre1917'):
        s = style_from_series(gkh['series'])
        if s:
            ar, src = s, 'source'
    if not ar:
        for key in ('design:ref', 'design:code:SPb', 'design'):
            s = style_from_series(tags.get(key, ''))
            if s:
                ar, src = s, 'tag'
                break
    if ar:
        out['ar'] = ar
        out['arSrc'] = src
    out['brick'] = brick

    # --- people and names: one format "И. О. Фамилия", nominative, architects only (fault 9)
    arch = norm_list(re.split(r'\s*;\s*', tags.get('architect', '')))
    if not arch and wv:
        arch = heritage_architects(phases, f, names, wv['author'])
    if not arch:
        arch = norm_list([labels.get(q, '') for it in wds for q in it.get('architect', [])])
    if arch:
        out['architect'] = re.sub(r'\s+', ' ', arch).strip()[:120]
    if not tags.get('name'):
        n = ''
        if wv and wv['score'] >= 2 and wv['name'] and not GENERIC_NAME.match(clean_name(wv['name'])):
            n = clean_name(wv['name'])
        if not n:
            for it in wd_sure:
                lab = it.get('label', '')
                if lab and not GENERIC_NAME.match(lab):
                    n = lab
                    break
        if n and len(n) <= 90:
            out['n'] = n

    # --- the hand-made landmark table overrides everything
    if landmark:
        for k in ('yr', 'ar', 'c', 'rc', 'h', 'lv', 'architect'):
            if k in landmark:
                out[k] = landmark[k]
        if not out.get('architect'):
            out.pop('architect', None)        # "architect": "" in the table: nobody is known to have designed it
        if landmark.get('n') and not tags.get('name'):
            out['n'] = landmark['n']          # OSM's own name stays when there is one
        if 'ar' in landmark:
            out['arSrc'] = landmark.get('arSrc', 'source')
        if 'yr' in landmark:
            out['yrSrc'] = 'landmark'
        out['landmark'] = True
    return out


class Estimator:
    """Style of a building no register describes, from its type, storeys, land use and dated neighbours."""

    def __init__(self, B, idx, block, landuse, facts, decided):
        self.B, self.idx, self.block, self.landuse, self.facts, self.decided = B, idx, block, landuse, facts, decided
        n = len(B)
        self.lvs = [levels_of(b['tags']) for b in B]
        self.known = [i for i in range(n) if decided[i] and decided[i][1] in ('tag', 'source', 'year')
                      and decided[i][0] not in ('utility', 'industrial')]
        self.kx = np.array([[B[i]['e'], B[i]['n']] for i in self.known])
        self.ktree = STRtree([Point(x, y) for x, y in self.kx])
        self.plot = [{(st, h.n1, h.letter, h.k) for st, h in idx.pairs[i]} for i in range(n)]
        self.lv_tab = defaultdict(Counter)       # era -> storey bucket -> count (known storeys only)
        self.ty_tab = defaultdict(Counter)
        self.st_lv = defaultdict(Counter)
        self.era_n = Counter()
        self.global_style = Counter()
        for i in self.known:
            s = decided[i][0]
            era = ERA_OF[s]
            self.era_n[era] += 1
            self.global_style[s] += 1
            self.ty_tab[era][type_bucket(B[i]['tags'].get('building', 'yes'))] += 1
            if self.lvs[i] is not None:
                self.lv_tab[era][lv_bucket(self.lvs[i])] += 1
                self.st_lv[s][lv_bucket(self.lvs[i])] += 1

    @staticmethod
    def _like(tab, key, bucket, nb):
        if bucket == '?':
            return 1.0                       # missing storeys carry no information
        c = tab[key]
        return (c[bucket] + 1.0) / (sum(c.values()) + nb)

    def votes(self, i, listed, skip_self=False):
        b = self.B[i]
        lv = self.lvs[i]
        votes = Counter()
        p = Point(b['e'], b['n'])
        for kidx in self.ktree.query(p.buffer(NEIGH_RADIUS)):
            jn = self.known[kidx]
            if skip_self and jn == i:
                continue
            d = math.hypot(self.kx[kidx][0] - b['e'], self.kx[kidx][1] - b['n'])
            if d > NEIGH_RADIUS:
                continue
            w = 1.0 / (1.0 + (d / KERNEL) ** 2)
            if self.plot[i] and self.plot[i] & self.plot[jn]:
                w *= W_SAME_PLOT
            if self.block[i] >= 0 and self.block[i] == self.block[jn]:
                w *= W_SAME_BLOCK
            if lv is not None and self.lvs[jn] is not None:
                dl = abs(lv - self.lvs[jn])
                w *= 1.5 if dl <= 1 else (0.4 if dl >= 3 else 1.0)
            s, origin = self.decided[jn][0], self.decided[jn][1]
            if origin == 'year':
                w *= 0.8
            if self.facts[jn].get('listed') and not listed and s in ('classicism', 'art_nouveau',
                                                                     'neoclassical_revival', 'baroque',
                                                                     'petrine_baroque'):
                w *= LISTED_BIAS
            votes[s] += w
        return votes

    def modern_kind(self, i):
        """Why an unregistered building is a large modern one, or None (fault 8 of sources.md 5.4).

        A shopping centre with a large footprint is post-Soviet; a large hotel, or an office or commercial building
        of eight storeys or more, is late Soviet or contemporary, never the style of the old houses around it."""
        tags = self.B[i]['tags']
        kind = tags.get('building', 'yes')
        area = self.B[i]['area']
        lv = self.lvs[i]
        if any(k in tags for k in DOCUMENTED_TAGS):
            return None                   # a documented building (Пассаж, Астория): the registers decide, not size
        if kind not in COMMERCIAL_KINDS and kind not in ('yes', 'public'):
            return None                   # an apartment house or a station that holds a hotel or a mall
        if (tags.get('shop') == 'mall' or kind == 'mall') and area >= BIG_COMMERCIAL:
            return 'mall'
        if (tags.get('tourism') == 'hotel' or kind == 'hotel') and area >= BIG_COMMERCIAL and (lv or 0) >= 6:
            return 'large hotel'
        if (kind in COMMERCIAL_KINDS or 'office' in tags) and (lv or 0) >= 8:
            return 'office or commercial building of 8 storeys or more'
        return None

    def predict(self, i, f, skip_self=False):
        """-> (style, how). `f` = the building's own facts (pre1917, listed, period, brick)."""
        b = self.B[i]
        tags = b['tags']
        kind = tags.get('building', 'yes')
        lv = self.lvs[i]
        votes = self.votes(i, bool(f.get('listed')), skip_self)
        # an unlisted, undated building is never Baroque: such votes speak for "old house", i.e. classicism
        if not f.get('period'):
            for s in ('baroque', 'petrine_baroque'):
                if votes[s]:
                    votes['classicism'] += votes.pop(s)
        era_votes = Counter()
        for s, w in votes.items():
            era_votes[ERA_OF[s]] += w
        tot = sum(era_votes.values())
        works = self.landuse[i] in WORKS_LANDUSE
        modern = None if (f.get('pre1917') or f.get('listed') or f.get('period')) else self.modern_kind(i)
        if f.get('pre1917') or f.get('listed'):
            era, how = 'historic', 'a register says pre-1917, style from neighbours'
        elif kind in SACRED_TYPES:
            era, how = 'historic', 'church'
        else:
            nk = max(1, len(self.known))
            score = {}
            for e in ERAS:
                prior = (era_votes[e] + 0.02 * self.era_n[e] / nk) if tot > 0 else self.era_n[e] / nk
                score[e] = (prior * self._like(self.lv_tab, e, lv_bucket(lv), 7)
                            * self._like(self.ty_tab, e, type_bucket(kind), 6))
            if lv is not None and lv >= 8:
                score['historic'] = 0.0                      # nothing before 1917 has eight storeys here
            if lv is not None and lv >= 10:
                for e in ('avantgarde', 'stalinist', 'khrushchev'):
                    score[e] *= 0.15
            clad = (tags.get('building:cladding') or '') + ' ' + (tags.get('building:material') or '')
            if 'panel' in clad:
                score['historic'] = score['stalinist'] = score['avantgarde'] = 0.0
            if 'glass' in clad:
                score = {e: (v if e == 'contemporary' else v * 0.05) for e, v in score.items()}
            era = max(ERAS, key=lambda e: score[e])
            how = 'neighbours' if tot > 0 else 'no dated neighbour within 250 m: type and storeys'
            if modern == 'mall':
                era, how = 'contemporary', 'large shopping centre'
            elif modern:
                era = max(('late_soviet', 'contemporary'), key=lambda e: score[e])
                how = modern
        if works and kind == 'yes':
            # a works building is red-brick only on evidence: a register, a brick tag, or red-brick neighbours
            red = votes['brick_style'] >= 0.35 * tot if tot > 0 else False
            if f.get('pre1917') or f.get('listed') or (era == 'historic' and (red or f.get('brick'))):
                return 'brick_style', how + ', on industrial land'
            if era == 'historic' or not self.idx.pairs[i]:
                return 'industrial', how + ', on industrial land'
        if era != 'historic':
            return ERA_STYLE[era], how
        allow = list(EST_HISTORIC)
        if f.get('period'):
            lo, hi = f['period']
            allow = [s for s in HISTORIC if STYLE_YEARS[s][0] <= hi and STYLE_YEARS[s][1] >= lo] or allow
        have = sum(votes[s] for s in allow) > 0
        wts = {}
        for s in allow:
            base = votes[s] if have else self.global_style[s]
            wts[s] = (base * self._like(self.st_lv, s, lv_bucket(lv), 7)) ** SHARPEN
        if 'brick_style' in wts:
            if f.get('brick'):
                wts['brick_style'] = wts['brick_style'] * 4 + 0.25 * sum(wts.values())
            elif kind in RESIDENTIAL or kind in SACRED_TYPES:
                wts['brick_style'] *= 0.3
        if kind in SACRED_TYPES:
            wts = {s: w for s, w in wts.items() if s in ('classicism', 'eclectic')} or {'eclectic': 1.0}
        return (pick(wts, unit(b['id'], 'estimate')) or 'eclectic'), how


def main(city_dir: str):
    city = City(city_dir)
    if city.local.get('gkhPlaceholderYears'):        # the fillers of another register region (tools/enrich/cities/<id>.json)
        GKH_PLACEHOLDER_YEARS.clear()
        GKH_PLACEHOLDER_YEARS.update(city.local['gkhPlaceholderYears'])
    osm = load_json(city.path('osm_buildings.json'))
    if not osm:
        log('run osm_extract.py first')
        return 1
    joined = load_json(city.path('joined.json'), {})
    names = NameIndex()                   # nominative spellings of every person in the heritage lists
    for o in load_json(city.path('wikivoyage.json'), {'objects': []})['objects']:
        names.add_text(o['year'])
        names.add_text(o['author'])
    wd = load_json(city.path('wikidata.json'), {'items': {}, 'labels': {}})
    net = load_json(city.path('osm_streets.json'), {'streets': [], 'landuse': []})
    B = osm['buildings']
    n = len(B)
    idx = Index(city, B)
    log(f'build: {n} buildings; computing blocks')
    block, n_faces = build_blocks(net['streets'], B)
    landuse = landuse_of_buildings(net.get('landuse', []), B)

    # --- landmarks: located by OSM id, by Wikidata id or by a point inside the footprint
    lm_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cities', city.id + '_landmarks.json')
    lm_by_b = {}
    lm_report = []
    by_id = {b['id']: i for i, b in enumerate(B)}
    for lm in load_json(lm_path, {'landmarks': []})['landmarks']:
        hit = []
        if lm.get('osm'):
            ids = lm['osm'] if isinstance(lm['osm'], list) else [lm['osm']]
            hit = [by_id[x] for x in ids if x in by_id]
        if not hit and lm.get('wikidata'):
            hit = [i for i, b in enumerate(B) if lm['wikidata'] in re.split(r'[;, ]+', b['tags'].get('wikidata', ''))]
        if not hit and 'lat' in lm:
            i = idx.at_point(*city.to_en(lm['lat'], lm['lon']))
            hit = [i] if i is not None else []
        for i in hit:
            lm_by_b[i] = lm
        lm_report.append({'name': lm.get('n', ''), 'buildings': [B[i]['id'] for i in hit],
                          'osmNames': [B[i]['tags'].get('name', '') for i in hit]})
        if not hit:
            log(f'  landmark not found in OSM: {lm.get("n")}')

    # a row with `late` corrects its own building after the styles of the unknown houses round it are estimated:
    # the neighbours (and with them the colours of whole streets) stay as they were before the correction
    late = {i: lm for i, lm in lm_by_b.items() if lm.get('late')}
    facts = [sourced_facts(b, joined.get(str(b['id']), {}), wd['items'], wd['labels'],
                           None if i in late else lm_by_b.get(i), names) for i, b in enumerate(B)]

    # --- rules by building type for what no register describes
    decided = [None] * n      # (style, origin, how)
    for i, b in enumerate(B):
        f = facts[i]
        tags = b['tags']
        kind = tags.get('building', 'yes')
        if f.get('ar'):
            decided[i] = (f['ar'], f['arSrc'], 'landmark table' if f['arSrc'] == 'estimate' else '')
            continue
        heritage = f.get('listed') or f.get('pre1917')
        if kind in UTILITY_TYPES and not heritage:
            decided[i] = ('utility', 'estimate', 'building type')
        elif 'power' in tags and kind in ('yes', 'service') and not heritage:
            decided[i] = ('utility', 'estimate', 'building type')
        elif kind in INDUSTRIAL_TYPES:
            decided[i] = ('brick_style' if (heritage and kind != 'hangar') else 'industrial', 'estimate', 'building type')
        elif kind == 'yes' and b['area'] < TINY_AREA and not idx.pairs[i] and not heritage and not tags.get('name'):
            decided[i] = ('utility', 'estimate', 'footprint under 30 m2, no address')
        elif landuse[i] == 'garages' and kind == 'yes' and not heritage:
            decided[i] = ('utility', 'estimate', 'on garage land')
        elif kind == 'construction':
            decided[i] = ('contemporary', 'estimate', 'under construction')

    est = Estimator(B, idx, block, landuse, facts, decided)

    # --- leave-one-out check of the estimator on the buildings whose style is known
    cv = Counter()
    conf = defaultdict(Counter)
    for i in est.known:
        truth = decided[i][0]
        if B[i]['tags'].get('building', 'yes') in UTILITY_TYPES | INDUSTRIAL_TYPES:
            continue
        guess, _ = est.predict(i, {'brick': facts[i].get('brick')}, skip_self=True)
        cv['n'] += 1
        cv['style'] += guess == truth
        cv['era'] += ERA_OF.get(guess) == ERA_OF[truth]
        cv['eclectic baseline'] += truth == 'eclectic'
        conf[truth][guess] += 1

    for i in range(n):
        if decided[i] is None:
            style, how = est.predict(i, facts[i])
            decided[i] = (style, 'estimate', how)
    for i, lm in late.items():
        b = B[i]
        facts[i] = sourced_facts(b, joined.get(str(b['id']), {}), wd['items'], wd['labels'], lm, names)
        if facts[i].get('ar'):
            decided[i] = (facts[i]['ar'], facts[i]['arSrc'], '')

    # --- write
    out = {}
    c_src, c_style, c_yr_src, decade, how_all = Counter(), Counter(), Counter(), Counter(), Counter()
    c_style_src = defaultdict(Counter)
    decisions = {}
    for i, b in enumerate(B):
        f = facts[i]
        style, origin, how = decided[i]
        rec = {}
        if 'yr' in f:
            rec['yr'] = int(f['yr'])
            rec['yrSrc'] = f['yrSrc']
            c_yr_src[f['yrSrc']] += 1
            decade[int(f['yr']) // 10 * 10] += 1
        rec['ar'] = style
        rec['arSrc'] = origin
        for k in ('n', 'c', 'rc', 'lv', 'h', 'architect'):
            if k in f:
                rec[k] = f[k]
        out[str(b['id'])] = rec
        c_src[origin] += 1
        c_style[style] += 1
        c_style_src[style][origin] += 1
        if origin == 'estimate':
            how_all[how] += 1
        decisions[str(b['id'])] = {'ar': style, 'src': origin, 'how': how, 'e': b['e'], 'n': b['n'],
                                   'lv': est.lvs[i], 'k': b['tags'].get('building', 'yes'), 'block': block[i],
                                   'lu': landuse[i], 'area': b['area']}
    assert all(r['ar'] in STYLES for r in out.values())
    with open(city.enrich_json + '.tmp', 'w', encoding='utf-8') as fh:
        fh.write('{\n')
        keys = sorted(out, key=int)
        for k, key in enumerate(keys):
            fh.write(f'"{key}":' + json.dumps(out[key], ensure_ascii=False, separators=(',', ':'))
                     + (',\n' if k + 1 < len(keys) else '\n'))
        fh.write('}\n')
    os.replace(city.enrich_json + '.tmp', city.enrich_json)

    area_by = Counter()
    for i, b in enumerate(B):
        area_by[decided[i][1]] += b['area']
    stats = {
        'buildings': n, 'blocks': n_faces,
        'arSrc': dict(c_src),
        'footprintShareBySrc': {k: round(v / sum(area_by.values()), 4) for k, v in area_by.items()},
        'styles': {s: c_style[s] for s in STYLES},
        'stylesBySrc': {s: dict(c_style_src[s]) for s in STYLES},
        'yrSrc': dict(c_yr_src), 'withYear': sum(c_yr_src.values()),
        'decades': {str(k): v for k, v in sorted(decade.items())},
        'estimateHow': dict(how_all),
        'withArchitect': sum(1 for r in out.values() if 'architect' in r),
        'withName': sum(1 for r in out.values() if 'n' in r),
        'withColour': sum(1 for r in out.values() if 'c' in r),
        'withHeight': sum(1 for r in out.values() if 'h' in r),
        'landmarkBuildings': sum(1 for f in facts if f.get('landmark')),
        'osmTagCoverage': {
            'start_date or year tag': sum(1 for b in B if any(k in b['tags'] for k in ('start_date', 'building:year_built', 'year_of_construction'))),
            'building:architecture': sum(1 for b in B if 'building:architecture' in b['tags']),
            'building:levels': sum(1 for b in B if 'building:levels' in b['tags']),
            'building:colour': sum(1 for b in B if 'building:colour' in b['tags']),
            'wikidata': sum(1 for b in B if 'wikidata' in b['tags']),
        },
        'leaveOneOut': {'n': cv['n'], 'styleAccuracy': round(cv['style'] / max(1, cv['n']), 4),
                        'eraAccuracy': round(cv['era'] / max(1, cv['n']), 4),
                        'alwaysEclecticBaseline': round(cv['eclectic baseline'] / max(1, cv['n']), 4),
                        'confusion': {t: dict(g) for t, g in conf.items()}},
        'landmarks': lm_report,
    }
    save_json(city.path('build_stats.json'), stats, indent=1)
    save_json(city.path('decisions.json'), decisions)
    log(f'build: wrote {len(out)} buildings -> {city.enrich_json} ({os.path.getsize(city.enrich_json) / 1e6:.2f} MB)')
    log('  arSrc: ' + ', '.join(f'{k} {v}' for k, v in c_src.most_common()))
    log('  years: ' + ', '.join(f'{k} {v}' for k, v in c_yr_src.most_common()) + f' (total {stats["withYear"]})')
    log('  styles: ' + ', '.join(f'{s} {c_style[s]}' for s in STYLES))
    lo = stats['leaveOneOut']
    log(f'  leave-one-out on {lo["n"]} known buildings: style {lo["styleAccuracy"]:.1%}, era {lo["eraAccuracy"]:.1%}'
        f' (always "eclectic": {lo["alwaysEclecticBaseline"]:.1%})')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else 'cities/spb'))
