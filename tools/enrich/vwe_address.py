"""Russian street and house-number normalisation for joining address registers to OSM buildings.

Three spellings of the same address have to meet:

    OSM            addr:street = "набережная реки Фонтанки"   addr:housenumber = "12 к2 литБ"
    GIS ZhKH       "г Санкт-Петербург, наб Реки Фонтанки, д. 12, к. 2, литер Б"
    heritage list  "набережная р. Фонтанки, 12 корпус 2 литера Б / Итальянская улица, 39"

`street_key()` turns a street name into "<type>:<sorted name tokens>", `parse_house()` turns a house expression into
a `House`, and `house_tier()` says how well two houses on the same street agree.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

# ---- streets -----------------------------------------------------------------------------------------------------

# word (lower case, no dot) -> canonical type
STREET_TYPES = {
    'улица': 'ul', 'ул': 'ul',
    'проспект': 'pr', 'пр-кт': 'pr', 'пр-т': 'pr', 'просп': 'pr', 'пр': 'pr', 'пркт': 'pr',
    'переулок': 'per', 'пер': 'per',
    'набережная': 'nab', 'наб': 'nab',
    'площадь': 'pl', 'пл': 'pl',
    'линия': 'lin', 'линии': 'lin', 'лн': 'lin', 'лин': 'lin',
    'шоссе': 'sh', 'ш': 'sh',
    'бульвар': 'bul', 'б-р': 'bul', 'бул': 'bul', 'бульв': 'bul',
    'проезд': 'proezd', 'пр-д': 'proezd', 'пр-зд': 'proezd',
    'аллея': 'al', 'ал': 'al',
    'дорога': 'dor', 'дор': 'dor',
    'тупик': 'tup', 'туп': 'tup',
    'остров': 'ostrov', 'ост-в': 'ostrov', 'о-в': 'ostrov',
    'территория': 'ter', 'тер': 'ter',
    'коса': 'kosa',
    'крепость': 'krep',
    'канал': 'kanal',
    'сад': 'sad', 'парк': 'park', 'мост': 'most', 'станция': 'st', 'ст': 'st',
}
# multi-word and abbreviated name parts -> canonical token(s); applied to the lower-cased, ё-less string
NAME_REWRITES = [
    (r'\bв\.\s*о\.?(?=\s|,|$)', ' во '), (r'\bвасильевского\s+острова\b', ' во '), (r'\bво\b', ' во '),
    (r'\bп\.\s*с\.?(?=\s|,|$)', ' пс '), (r'\bпетроградской\s+стороны\b', ' пс '),
    (r'\bреки\b', ' '), (r'\bр\.\s*', ' '),                 # "набережная реки Мойки" == "наб. р. Мойки" == "наб Мойки"
    (r'\bкан\.\s*', ' канала '),
    (r'\bак\.\s*', ' академика '), (r'\bакад\.\s*', ' академика '),
    (r'\bпроф\.\s*', ' профессора '), (r'\bлейт\.\s*', ' лейтенанта '),
    (r'\bген\.\s*', ' генерала '), (r'\bмарш\.\s*', ' маршала '), (r'\bадм\.\s*', ' адмирала '),
    (r'\bкап\.\s*', ' капитана '), (r'\bим\.\s*', ' '), (r'\bимени\b', ' '),
]
ORDINAL = re.compile(r'^(\d+)-?(?:я|ая|й|ый|ой|ий|е|ое|го|ья)$')
# Latin letters that mappers type instead of the Cyrillic look-alikes
LAT2CYR = str.maketrans('ABCEHKMOPTXYabcehkmoptxy', 'АВСЕНКМОРТХУавсенкмортху')


def _norm_text(s: str) -> str:
    s = s.replace('\xa0', ' ').replace('ё', 'е').replace('Ё', 'Е').lower()
    s = s.replace('–', '-').replace('—', '-').replace('«', ' ').replace('»', ' ').replace('"', ' ')
    return s


def street_key(name: str, default_type: str = '') -> str:
    """'улица Марата' / 'ул Марата' / 'Марата ул.' -> 'ul:марата'. Returns '' for an empty name."""
    if not name:
        return ''
    s = _norm_text(name)
    for pat, rep in NAME_REWRITES:
        s = re.sub(pat, rep, s)
    typ = ''
    toks = []
    for raw in re.split(r'[\s,]+', s):
        w = raw.strip('.()[]')
        if not w:
            continue
        t = STREET_TYPES.get(w)
        if t and not typ:
            typ = t
            continue
        if t and t == typ:
            continue
        m = ORDINAL.match(w)
        if m:
            w = m.group(1)
        w = w.replace('.', '')
        if w:
            toks.append(w)
    if not toks:
        return ''
    return (typ or default_type) + ':' + ' '.join(sorted(toks))


def street_name_only(key: str) -> str:
    """The type-less part of a street key (for a second, weaker lookup)."""
    return key.split(':', 1)[1] if ':' in key else key


# ---- house numbers -----------------------------------------------------------------------------------------------

@dataclass(frozen=True)
class House:
    n1: int                      # first number: 12 in "12", "12-14", "12/3"
    n2: int | None = None        # end of a range "12-14"
    frac: int | None = None      # number on the crossing street in "12/3"
    letter: str = ''             # letter glued to the number: "12А" (a different house from 12)
    k: str = ''                  # корпус
    s: str = ''                  # строение
    lit: frozenset = field(default_factory=frozenset)   # литера(ы): the building's cadastral letter
    any_k: bool = False          # "корпуса 1-15": every corpus of the house

    def base(self) -> str:
        return f'{self.n1}{self.letter}'


_NUM = re.compile(r'''^\s*(?:д(?:ом)?\.?\s*)?
    (\d+)([а-я](?![а-я\d]))?            # 12 or 12а
    (?:\s*([-/])\s*(\d+)([а-я](?![а-я\d]))?)?   # -14 or /3
    ((?:-\d+)*)                          # 7-9-11: more numbers of the same house
    ''', re.X)
_K = re.compile(r'(?:корпус[а]?|корп\.?|к\.?)\s*(\d+[а-я]?)(?![а-я\d])')
_KS = re.compile(r'корпус[а]\s*(\d+)\s*-\s*(\d+)')
_S = re.compile(r'(?:строение|стр\.?|с\.?)\s*(\d+)(?![а-я\d])')
_L = re.compile(r'(?:литер[аы]?|лит\.?)\s*((?:[а-я]\d*(?:\s*,\s*|\s+и\s+|\s+(?=[а-я]\d*(?:\s|,|$))))*[а-я]\d*)(?![а-я])')


def parse_house(text: str) -> House | None:
    """Parse '12 к2 литБ', 'д. 70/33, литер А', '1-3 литера Р', '57А', '9 корпус 2 литера Л' ... None if no number."""
    if not text:
        return None
    s = _norm_text(text).translate(LAT2CYR).lower()
    s = re.sub(r'\s+', ' ', s).strip(' ,;')
    m = _NUM.match(s)
    if not m:
        return None
    n1 = int(m.group(1))
    letter = (m.group(2) or '').upper()
    n2 = frac = None
    if m.group(3) == '-':
        n2 = int(m.group(4))
        if m.group(6):
            n2 = int(m.group(6).rsplit('-', 1)[1])
        if n2 <= n1 or n2 - n1 > 40:        # "12-2" is not a range
            n2 = None
    elif m.group(3) == '/':
        frac = int(m.group(4))
    rest = s[m.end():]
    k = st = ''
    any_k = False
    lit = set()
    if _KS.search(rest):
        any_k = True
        rest = _KS.sub(' ', rest)
    mk = _K.search(rest)
    if mk:
        k = mk.group(1).upper()
        rest = rest[:mk.start()] + ' ' + rest[mk.end():]
    ml = _L.search(rest)
    if ml:
        for x in re.split(r'\s*,\s*|\s+и\s+|\s+', ml.group(1).strip()):
            if x:
                lit.add(x.upper())
        rest = rest[:ml.start()] + ' ' + rest[ml.end():]
    ms = _S.search(rest)
    if ms:
        st = ms.group(1)
    return House(n1=n1, n2=n2, frac=frac, letter=letter, k=k, s=st, lit=frozenset(lit), any_k=any_k)


def _nums_meet(a: House, b: House) -> bool:
    if a.n1 == b.n1:
        return True
    ends_a = {a.n1} | ({a.n2} if a.n2 else set())
    ends_b = {b.n1} | ({b.n2} if b.n2 else set())
    if ends_a & ends_b:
        return True
    for x, y in ((a, b), (b, a)):           # 9 lies inside "7-11" (same side of the street: same parity)
        if x.n2 and x.n1 < y.n1 < x.n2 and (y.n1 - x.n1) % 2 == 0 and not y.n2:
            return True
    return False


def house_tier(src: House, osm: House) -> int:
    """How well a register address `src` fits an OSM building address `osm` on the same street.

    1  same house, same corpus, same литера (a missing литера means the main building, литера А)
    2  same house and corpus; the register row names a литера the OSM tag does not carry
       (OSM has only the bare number), or the register row has none and OSM names a courtyard литера
    0  different houses
    """
    if not _nums_meet(src, osm):
        return 0
    if src.letter != osm.letter:
        return 0
    if not src.any_k and not osm.any_k:
        if src.k != osm.k:
            return 0
    if src.s and osm.s and src.s != osm.s:
        return 0
    ls = src.lit or frozenset('А')
    lo = osm.lit or frozenset('А')
    if ls & lo:
        return 1
    return 2


# ---- free-form address lines (heritage lists, Wikidata) ----------------------------------------------------------

_TYPE_WORDS = '|'.join(sorted((re.escape(w) for w in STREET_TYPES if len(w) > 2), key=len, reverse=True))
_HAS_TYPE = re.compile(r'(?<![а-я])(?:' + _TYPE_WORDS + r'|ул|пр|пл|в\.\s*о|п\.\s*с)(?![а-я])')
_TRAIL_NUM = re.compile(r'^(.*?[а-я.)])[.,]?\s+((?:д\.?\s*)?\d+[а-я]?(?:\s*[-/]\s*\d+[а-я]?)?(?:\s.*)?)$')
_HOUSE_START = re.compile(r'^(?:д(?:ом)?\.?\s*)?\d+[а-я]?(?:\s*[-/]\s*\d+[а-я]?)?(?:\s|$)')


def parse_address_line(text: str):
    """Split a free-form address into [(street_key, House), ...].

    'Невский проспект, 1 / Адмиралтейский проспект, 4'           -> 2 pairs
    'Невский проспект, 3, 3Б'                                     -> 2 pairs on one street
    'Большая Морская улица, 38, набережная р. Мойки, 83'          -> 2 pairs
    'Потёмкинская улица, 2 литеры А, Б, В'                        -> 1 pair with three литеры
    'Кирочная улица, 8 литера И (Фурштатская улица, 7-9)'         -> 2 pairs
    """
    if not text:
        return []
    s = _norm_text(text).translate(LAT2CYR).lower()
    s = re.sub(r'\b\d{6}\b', ' ', s)                                  # postcode
    s = re.sub(r'\bг\.?\s*санкт-петербург\b|\bсанкт-петербург\b|\bспб\b', ' ', s)
    s = s.replace('(', ' / ').replace(')', ' / ').replace(';', ' / ')
    out = []
    for seg in s.split(' / '):
        street = ''
        last = None
        for chunk in seg.split(','):
            c = chunk.strip(' .')
            if not c:
                continue
            is_ordinal_street = bool(re.match(r'^\d+-?(?:я|ая|й|ый|ой)\s', c))
            if _HOUSE_START.match(c + ' ') and not is_ordinal_street:
                if street:
                    h = parse_house(c)
                    if h:
                        out.append((street, h))
                        last = len(out) - 1
                continue
            if re.fullmatch(r'[а-я]\d?', c) and last is not None:     # "... литеры А, Б, В": more литеры
                st, h = out[last]
                if h.lit:
                    out[last] = (st, House(h.n1, h.n2, h.frac, h.letter, h.k, h.s, h.lit | {c.upper()}, h.any_k))
                continue
            mk = _KS.search(c)
            if mk and last is not None and not _HAS_TYPE.search(c):   # "корпуса 1-15"
                st, h = out[last]
                out[last] = (st, House(h.n1, h.n2, h.frac, h.letter, h.k, h.s, h.lit, True))
                continue
            if not _HAS_TYPE.search(c):
                continue
            house_txt = ''
            m = _TRAIL_NUM.match(c)
            if m and _HAS_TYPE.search(m.group(1)):
                c, house_txt = m.group(1), m.group(2)
            key = street_key(c)
            if not key:
                continue
            street = key
            last = None
            if house_txt:
                h = parse_house(house_txt)
                if h:
                    out.append((street, h))
                    last = len(out) - 1
    return out


def parse_gisgkh_address(full: str):
    """'г Санкт-Петербург, ул Тамбовская, д. 70/33, литер А' -> (locality parts, street_key, House) or None."""
    parts = [p.strip() for p in full.split(',')]
    idx = next((i for i, p in enumerate(parts) if re.match(r'^д\.\s*\d', p)), None)
    if idx is None or idx < 1:
        return None
    street = parts[idx - 1]
    locality = parts[1:idx - 1]
    key = street_key(street)
    house = parse_house(', '.join(parts[idx:]))
    if not key or not house:
        return None
    return locality, key, house
