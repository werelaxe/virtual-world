"""Style vocabulary and every table that turns a tag, a sourced style word or a year into a style class.

The numbers in this file are documented, with their origin, in docs/style/sources.md.
"""
from __future__ import annotations

import hashlib
import re

from vwe_common import STYLES

HISTORIC = ('petrine_baroque', 'baroque', 'classicism', 'eclectic', 'brick_style', 'art_nouveau', 'neoclassical_revival')
ERA_OF = {**{s: 'historic' for s in HISTORIC}, 'constructivism': 'avantgarde', 'stalinist': 'stalinist',
          'khrushchev': 'khrushchev', 'soviet_modernism': 'late_soviet', 'contemporary': 'contemporary',
          'industrial': 'industrial', 'utility': 'utility'}

# Year range in which each style was built in this city (inclusive). Used to check a sourced style against a year,
# to pick the construction phase that matches a sourced style, and as the definition of the vocabulary.
STYLE_YEARS = {
    'petrine_baroque': (1703, 1740), 'baroque': (1741, 1762), 'classicism': (1763, 1840), 'eclectic': (1841, 1905),
    'brick_style': (1860, 1917), 'art_nouveau': (1898, 1917), 'neoclassical_revival': (1905, 1917),
    'constructivism': (1918, 1934), 'stalinist': (1935, 1956), 'khrushchev': (1957, 1970),
    'soviet_modernism': (1960, 1990), 'contemporary': (1991, 2100),
}

# 1898-1917 three styles overlap. Share of each by completion year. The art_nouveau column is measured: the share of
# heritage-list objects of that year marked "модерн" (5.3 thousand objects); the split of the rest between eclectic
# and neoclassical_revival is our estimate.
OVERLAP = [
    # (first year, last year, eclectic, art_nouveau, neoclassical_revival)
    (1898, 1899, 0.95, 0.05, 0.00),
    (1900, 1902, 0.85, 0.15, 0.00),
    (1903, 1904, 0.68, 0.30, 0.02),
    (1905, 1907, 0.44, 0.50, 0.06),
    (1908, 1909, 0.45, 0.43, 0.12),
    (1910, 1912, 0.33, 0.42, 0.25),
    (1913, 1913, 0.28, 0.32, 0.40),
    (1914, 1917, 0.20, 0.20, 0.60),
]

RESIDENTIAL = {'apartments', 'residential', 'house', 'dormitory', 'detached', 'terrace', 'semidetached_house'}
UTILITY_TYPES = {'garage', 'garages', 'shed', 'kiosk', 'service', 'roof', 'guardhouse', 'garbage_shed', 'toilets',
                 'security_booth', 'carport', 'parking_entrance', 'shelter', 'greenhouse', 'bunker', 'hut',
                 'container', 'booth', 'transformer_tower', 'parking', 'barn', 'houseboat', 'gazebo', 'tent',
                 'canopy', 'bridge', 'grandstand', 'ship', 'cabin', 'static_caravan', 'porch', 'ventilation_shaft'}
INDUSTRIAL_TYPES = {'industrial', 'warehouse', 'factory', 'manufacture', 'depot', 'hangar', 'storage_tank',
                    'power', 'boiler_house', 'water_tower', 'silo', 'works'}
SACRED_TYPES = {'church', 'cathedral', 'chapel', 'mosque', 'synagogue', 'temple', 'monastery', 'campanile',
                'religious', 'shrine'}


def unit(bid, salt: str = '') -> float:
    """Deterministic number in [0, 1) from a building id."""
    h = hashlib.sha1(f'{bid}:{salt}'.encode()).digest()
    return int.from_bytes(h[:6], 'big') / float(1 << 48)


def pick(weights: dict, u: float):
    """Weighted choice with a given uniform number; keys are visited in the fixed STYLES order."""
    tot = sum(w for w in weights.values() if w > 0)
    if tot <= 0:
        return None
    acc = 0.0
    last = None
    for s in STYLES:
        w = weights.get(s, 0.0)
        if w <= 0:
            continue
        acc += w / tot
        last = s
        if u < acc:
            return s
    return last


def style_from_year(year: int, bid, kind: str = 'yes', brick: bool = False) -> str:
    """Style class for a sourced year. `kind` is the OSM building value, `brick` an exposed-brick hint."""
    industrial = kind in INDUSTRIAL_TYPES
    if year <= 1740:
        return 'petrine_baroque'
    if year <= 1762:
        return 'baroque'
    if year <= 1840:
        return 'classicism'
    if 1860 <= year <= 1917 and (industrial or brick):
        return 'brick_style'
    if industrial and year >= 1918:
        return 'industrial'
    if year <= 1897:
        return 'eclectic'
    if year <= 1917:
        for a, b, ec, an, nr in OVERLAP:
            if a <= year <= b:
                return pick({'eclectic': ec, 'art_nouveau': an, 'neoclassical_revival': nr}, unit(bid, 'overlap'))
    if year <= 1934:
        return 'constructivism'
    if year <= 1956:
        return 'stalinist'
    if year <= 1970:
        if kind in RESIDENTIAL or kind in ('yes', 'school', 'kindergarten') or year < 1960:
            return 'khrushchev'
        return 'soviet_modernism'
    if year <= 1990:
        return 'soviet_modernism'
    return 'contemporary'


def fits(style: str, year: int, slack: int = 6) -> bool:
    lo, hi = STYLE_YEARS.get(style, (0, 9999))
    return lo - slack <= year <= hi + slack


# ---- OSM building:architecture ----------------------------------------------------------------------------------

OSM_ARCH = {
    'stalinist_neoclassicism': 'stalinist', 'stalinist': 'stalinist', 'stalinist_empire': 'stalinist',
    'art_nouveau': 'art_nouveau', 'nothern_modern': 'art_nouveau', 'northern_modern': 'art_nouveau',
    'jugendstil': 'art_nouveau', 'national_romanticism': 'art_nouveau',
    'constructivism': 'constructivism', 'postconstructivism': 'constructivism', 'functionalism': 'constructivism',
    'avant-garde': 'constructivism', 'bauhaus': 'constructivism',
    'classicism': 'classicism', 'empire': 'classicism', 'palladianism': 'classicism',
    'eclectic': 'eclectic', 'eclecticism': 'eclectic', 'historicism': 'eclectic', 'neo-renaissance': 'eclectic',
    'neo-baroque': 'eclectic', 'neobarocco': 'eclectic', 'neo-gothic': 'eclectic', 'pseudo-russian': 'eclectic',
    'neorussian': 'eclectic', 'russian_revival': 'eclectic', 'neo-byzantine': 'eclectic', 'neo-romanesque': 'eclectic',
    'moorish_revival': 'eclectic', 'pseudo-gothic': 'eclectic',
    'retrospectivism': 'neoclassical_revival',
    'brick style': 'brick_style', 'brick_style': 'brick_style', 'brick': 'brick_style', 'brick_gothic': 'brick_style',
    'petrine_baroque': 'petrine_baroque',
    'contemporary': 'contemporary', 'postmodern': 'contemporary', 'neoconstructivism': 'contemporary',
    'high-tech': 'contemporary', 'deconstructivism': 'contemporary',
    'soviet_modernism': 'soviet_modernism', 'modernism': 'soviet_modernism', 'brutalism': 'soviet_modernism',
    'international_style': 'soviet_modernism', 'khrushchyovka': 'khrushchev', 'brezhnevka': 'soviet_modernism',
}


def style_from_osm_tag(value: str, year, levels):
    """building:architecture -> style class, or None for an unknown word. `year`/`levels` settle ambiguous words."""
    v = (value or '').strip().lower().replace('​', '')
    if not v:
        return None
    if v == 'postmodern' and year and year < 1991:
        # Soviet buildings of the 1970s-1980s that mappers call postmodern are late Soviet modernism (Sea Terminal,
        # 1977-1982, register "совмод"; second fact check of sources.md 5.4)
        return 'soviet_modernism'
    if v in OSM_ARCH:
        return OSM_ARCH[v]
    if v in ('neoclassicism', 'neoclassical', 'neo-classicism'):
        # in this city the word is used for 1760-1840 classicism and for the 1905-1917 revival alike
        if year:
            return 'classicism' if year < 1880 else ('neoclassical_revival' if year < 1925 else 'stalinist')
        return 'neoclassical_revival' if (levels or 0) >= 5 else 'classicism'
    if v in ('baroque', 'barocco', 'rococo'):
        return 'petrine_baroque' if (year and year <= 1740) else 'baroque'
    if v == 'modern':
        # Russian mappers write "modern" for модерн (art nouveau); after 1917 it means modernism
        if year and year >= 1991:
            return 'contemporary'
        return 'art_nouveau' if (not year or year < 1918) else 'soviet_modernism'
    if v == 'egyptian_revival':
        return 'art_nouveau' if (year and year >= 1898) else 'eclectic'
    return None


# ---- heritage-list style words (the lists mark only three styles) -----------------------------------------------

WV_STYLE = {'модерн': 'art_nouveau', 'конструктивизм': 'constructivism', 'совмод': 'soviet_modernism'}


def style_from_wv(value: str):
    return WV_STYLE.get((value or '').strip().lower())


# ---- Wikidata P149 ----------------------------------------------------------------------------------------------

WD_STYLE = {
    'Q1295040': 'art_nouveau', 'Q117005626': 'art_nouveau', 'Q1077702': 'art_nouveau', 'Q34636': 'art_nouveau',
    'Q170292': 'classicism*', 'Q3621606': 'classicism*', 'Q191105': 'classicism*', 'Q112711827': 'classicism*',
    'Q1513688': 'classicism*', 'Q54111': 'classicism*', 'Q14378': 'classicism*',
    'Q7382246': 'neoclassical_revival', 'Q4393722': 'neoclassical_revival',
    'Q841977': 'constructivism', 'Q207103': 'constructivism', 'Q1967635': 'constructivism', 'Q4055350': 'constructivism',
    'Q24935410': 'soviet_modernism', 'Q245188': 'soviet_modernism', 'Q994776': 'soviet_modernism',
    'Q4221815': 'brick_style',
    'Q2026876': 'eclectic', 'Q2860359': 'eclectic', 'Q2479493': 'eclectic', 'Q23752285': 'eclectic',
    'Q502163': 'revival*', 'Q911397': 'revival*', 'Q744373': 'eclectic', 'Q186363': 'eclectic', 'Q942123': 'eclectic',
    'Q966571': 'eclectic', 'Q106225044': 'eclectic', 'Q74156': 'eclectic', 'Q614624': 'eclectic',
    'Q384177': 'eclectic', 'Q51879601': 'eclectic', 'Q7356060': 'revival*', 'Q247492': 'eclectic',
    'Q840829': 'baroque*', 'Q37853': 'baroque*', 'Q3635094': 'baroque*', 'Q2359372': 'baroque', 'Q122960': 'baroque',
    'Q2636415': 'petrine_baroque', 'Q616753': 'petrine_baroque',
    'Q4439247': 'stalinist', 'Q1134824': 'stalinist', 'Q173782': 'stalinist',
    'Q47783': 'contemporary',
}
_WD_PRIORITY = ('art_nouveau', 'neoclassical_revival', 'brick_style', 'constructivism', 'stalinist', 'soviet_modernism',
                'contemporary', 'petrine_baroque', 'baroque', 'classicism', 'eclectic')


REVIVAL_YEARS = (1905, 1917)   # a revival word on a building of these years means the neoclassical revival


def style_from_wd(qids, year, strict: bool = False):
    """Wikidata style items -> one style class. Styles that contradict `year` lose to those that fit; with `strict`
    (the year is a phase chosen from a register that lists several) a word that fits no phase gives None: it
    describes another phase of the building (Hotel Europe, "модерн" of Lidval's interiors on Fontana's front of
    1873-1875).

    Revival words (neo-Renaissance, neo-Baroque, neo-Rococo, (neo)classicism, Empire) on a building of 1905-1917
    mean the neoclassical revival, and they win over "модерн" given to the same building: Wikidata calls most
    houses of those years "модерн", the revival word is the specific claim (Wawelberg bank, Mertens house).
    Before 1905 the neo-styles are eclectic. Neo-Gothic, neo-Romanesque, the Russian and Moorish styles stay eclectic.
    """
    out = []
    revival_years = bool(year) and REVIVAL_YEARS[0] <= year <= REVIVAL_YEARS[1]
    for q in qids:
        s = WD_STYLE.get(q)
        if not s:
            continue
        if s == 'revival*':
            s = 'neoclassical_revival' if revival_years else ('stalinist' if year and year >= 1932 else 'eclectic')
        elif s == 'classicism*':    # "classicism"/"neoclassicism" is also used for the 1905-17 revival and for Stalin's
            s = 'classicism' if (not year or year < 1880) else ('neoclassical_revival' if year < 1925 else 'stalinist')
        elif s == 'baroque*':
            # a generic "baroque" claim next to a year from the classicism decades is usually a claim about the
            # predecessor building or the whole ensemble (Old Hermitage, 1771-1787); after 1840 it means neo-Baroque
            s = ('baroque' if not year else 'petrine_baroque' if year <= 1740 else 'baroque' if year <= 1770
                 else 'classicism' if year <= 1840 else 'eclectic')
        out.append(s)
    if not out:
        return None
    if year:
        ok = [s for s in out if fits(s, year, 10)]
        if ok:
            out = ok
        elif strict:
            return None
    if revival_years and 'neoclassical_revival' in out:
        return 'neoclassical_revival'
    return min(out, key=_WD_PRIORITY.index)


# ---- typical series (OSM design:ref / design:code:SPb, GIS ZhKH plan_series) -------------------------------------

_SERIES = [
    (re.compile(r'^(?:1|i)-?(?:528|335|405|447|505|506|507|527|464|468|438|439)|^1лг-?50[67]|^лг-?507|^0?1\.01\.0335|'
                r'хрущ', re.I), 'khrushchev'),
    (re.compile(r'^1лг-?(?:502|504|60\d)|^лг-?(?:502|504|60\d)|^137|^121|^600\.11|^1\.090|^щ-|^ii-|^ш-5733|'
                r'корабл|панельн\w*,? постройки 197|брежнев|нов\w* строительств', re.I), 'soviet_modernism'),
    (re.compile(r'немецк\w* коттедж|«?немецкие|сталин', re.I), 'stalinist'),
]
_PRE1917 = re.compile(r'дореволюц|старый фонд|до 1917', re.I)


def style_from_series(text: str):
    t = (text or '').strip()
    if not t:
        return None
    t = t.replace('I-', '1-') if t.startswith('I-') else t
    for pat, style in _SERIES:
        if pat.search(t):
            return style
    return None


def series_says_pre1917(text: str) -> bool:
    return bool(_PRE1917.search(text or ''))


# ---- brick-style hints ------------------------------------------------------------------------------------------

BRICK_NAME = re.compile(r'производствен|заводоуправлен|фабрик|завод|мануфактур|мастерск|котельн|водонапорн|газгольдер|'
                        r'депо|электростанц|подстанц|трамвайн\w* парк|пожарн|склад|пакгауз|элеватор|бойн|пивоварен|'
                        r'типограф|кузниц|машинн\w* (?:здание|зал)|цех|казарм|арсенал|тюрьм|больниц|барак|амбар')


def brick_hint(tags: dict, name: str = '') -> bool:
    for k in ('building:material', 'building:cladding', 'building:facade:material'):
        if 'brick' in (tags.get(k) or '') and 'plaster' not in (tags.get(k) or ''):
            return True
    return bool(BRICK_NAME.search((name or '').lower()))


assert set(STYLE_YEARS) | {'industrial', 'utility'} == set(STYLES)
