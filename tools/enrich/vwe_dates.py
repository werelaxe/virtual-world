"""Dating text -> construction phases -> the year that defines the facade.

Sources date buildings in prose: OSM `start_date` ("C18", "~1730", "1901..1904"), the heritage lists
("кон. XVIII в., 1827 г. (переделка фасада)", "1833-1834 гг." + author "арх. Боссе, 1884-1885 гг., арх. Гешвенд").
`parse_phases()` turns the prose into a list of `Phase`, `parse_heritage()` does the same for a heritage record and
attaches to every phase the people the `author` field names for it, `facade_phase()` picks the phase whose style the
street front most probably shows today (rules in docs/style/sources.md, section 5.3).
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from vwe_people import NAME_RE, people_in_prose

CENT = {'xvii': 17, 'xviii': 18, 'xix': 19, 'xx': 20, 'xxi': 21}


@dataclass
class Phase:
    y0: int
    y1: int
    kind: str = ''        # '' build, 'rebuild', 'extend', 'skip' (restoration, pedestal, design date ...)
    note: str = ''
    people: list = field(default_factory=list)   # vwe_people.Person named for this phase (parse_heritage only)
    century: bool = False  # dated by a part of a century ("сер. XVIII в.", "кон. XIX в."), not by years
    decade: bool = False   # dated by a decade ("1730-е гг.", "1720-1730-е гг."), not by years
    guessed: list = field(default_factory=list)  # people of `people` named before any date: their phase is a guess

    @property
    def architects(self):
        return [p for p in self.people if p.role == 'arch']

    @property
    def technical(self) -> bool:
        """Only engineers, sculptors or craftsmen are named: a structural or decorative job, not a new front."""
        return bool(self.people) and not self.architects

    @property
    def span(self) -> int:
        return self.y1 - self.y0

    @property
    def rep(self) -> int:
        """Representative year: completion for a short building campaign, the middle of a vague period."""
        return self.y1 if self.span <= 8 else (self.y0 + self.y1) // 2

    @property
    def exact(self) -> bool:
        return self.span <= 8


# (fraction of the century) -> (start, end) offsets in years
_QUAL = [
    (r'нач(?:ало|\.)', (0, 15)), (r'сер(?:едина|\.)', (40, 60)), (r'кон(?:ец|\.)', (85, 100)),
    (r'(?:1|i|перв\w*)[-\s]*(?:я\s*)?пол(?:овина|\.)', (0, 50)), (r'(?:2|ii|втор\w*)[-\s]*(?:я\s*)?пол(?:овина|\.)', (50, 100)),
    (r'(?:1|i|перв\w*)[-\s]*(?:я\s*)?четв(?:ерть|\.)', (0, 25)), (r'(?:2|ii|втор\w*)[-\s]*(?:я\s*)?четв(?:ерть|\.)', (25, 50)),
    (r'(?:3|iii|трет\w*)[-\s]*(?:я\s*)?четв(?:ерть|\.)', (50, 75)),
    (r'(?:4|iv|посл\w*\.?|четв[её]рт\w*)[-\s]*(?:я\s*)?четв(?:ерть|\.)', (75, 100)),
    (r'(?:1|i|перв\w*)[-\s]*(?:я\s*)?треть', (0, 33)), (r'(?:2|ii|втор\w*)[-\s]*(?:я\s*)?треть', (33, 67)),
    (r'(?:3|iii|посл\w*\.?|трет\w*)[-\s]*(?:я\s*)?треть', (67, 100)),
]
_QUAL_RE = '(?:' + '|'.join(f'(?P<q{i}>{p})' for i, (p, _) in enumerate(_QUAL)) + ')'
_CENT_RE = re.compile(r'(?:' + _QUAL_RE + r'\s*)?(?<![a-z])(?P<c>xxi|xx|xix|xviii|xvii)(?![a-z])')
_DEC_Q = [(r'нач\.?', (0, 3)), (r'сер\.?', (3, 7)), (r'кон\.?', (7, 9)),
          (r'(?:1|перв\w*)[-\s]*(?:я\s*)?пол\.?', (0, 4)), (r'(?:2|втор\w*)[-\s]*(?:я\s*)?пол\.?', (5, 9))]
_TOKEN = re.compile(r'''
    (?P<decq>(?:нач\.?|сер\.?|кон\.?|(?:1|2|перв\w*|втор\w*)[-\s]*(?:я\s*)?пол\.?)\s*)?
    (?P<y1>1[6-9]\d\d|20[0-2]\d)
    (?P<d1>-?\s?(?:е|х|ые|ых)(?![а-я]))?
    (?:\s*[-–—/]\s*(?P<y2>1[6-9]\d\d|20[0-2]\d|\d\d(?!\d))(?P<d2>-?\s?(?:е|х|ые|ых)(?![а-я]))?)?
''', re.X)

_SKIP = re.compile(r'реставр|воссозд|восстанов|ремонт|перепланир|постамент|надгроб|проект|интерьер|отделк|огра[дж]|'
                   r'реш[её]тк|ворота|памятник|освящ|роспис|иконостас|мемориал|захорон|снес|разобран|утрач|пожар|'
                   r'приспособл|бюст|скульптур|фонтан|сад\b|палисадник')
_REBUILD = re.compile(r'перестро|передел|реконстр|фасад|капитальн\w* перестр|изменен')
_EXTEND = re.compile(r'надстро|расшир|пристро|достро|увелич')


def _century_range(c: int, q):
    base = (c - 1) * 100
    a, b = q if q else (0, 100)
    return base + a, base + b


def parse_phases(text: str):
    """Every dated phase found in `text`, in reading order."""
    return [ph for _, _, ph in _scan(text)]


def parse_heritage(year: str, author: str):
    """Phases of a heritage record, each with the people named for it.

    The lists date the main campaign(s) in `year` and the later ones in `author`, each followed by its people:
    year "1759-1761 гг.", author "арх. Ф.-Б. Растрелли, 1829-1831 гг., арх. П.П. Жако, 1859 г., 1895 г., арх. Л.Н.
    Бенуа". People before the first date of `author` belong to the last phase of `year` (Растрелли -> 1759-1761),
    the others to the date that precedes them (Жако -> 1829-1831, nobody -> 1859, Бенуа -> 1895). People inside
    `year` ("1805-1816 гг., ск. Ж. Камберлен") belong to the date before them.
    """
    ys = _scan(year)
    au = _scan(author)
    for text, spans, lead in ((year, ys, None), (author, au, ys[-1][2] if ys else None)):
        for p in people_in_prose(text):
            before = [ph for a, b, ph in spans if b <= p.start]
            target = before[-1] if before else (lead if lead is not None else (spans[0][2] if spans else None))
            if target is not None:
                target.people.append(p)
                if not before:
                    target.guessed.append(p)
    return [ph for _, _, ph in ys] + [ph for _, _, ph in au]


def _scan(text: str):
    """[(start, end, Phase)] for every dated phase in `text`, in reading order."""
    if not text:
        return []
    s = text.replace('\xa0', ' ').replace('ё', 'е').lower().replace('–', '-').replace('—', '-')
    # the same text with people's names blanked out, for the keyword tests: "арх. Л.Ф. Фонтана" is no fountain
    masked = list(s)
    for m in NAME_RE.finditer(text.replace('\xa0', ' ').replace('–', '-').replace('—', '-')):
        masked[m.start():m.end()] = ' ' * (m.end() - m.start())
    masked = ''.join(masked)
    found = []    # (start, end, y0, y1)
    for m in _CENT_RE.finditer(s):
        q = None
        for i, (_, rng) in enumerate(_QUAL):
            if m.group(f'q{i}'):
                q = rng
                break
        y0, y1 = _century_range(CENT[m.group('c')], q)
        found.append([m.start(), m.end(), y0, y1, 'century'])
    # join "кон. XVIII - нач. XIX вв." into one period
    found.sort()
    merged = []
    for f in found:
        if merged and re.fullmatch(r'\s*(?:в\.?|вв\.?|века)?\s*-\s*', s[merged[-1][1]:f[0]] or 'x'):
            merged[-1][1] = f[1]
            merged[-1][3] = f[3]
        else:
            merged.append(f)
    found = merged
    for m in _TOKEN.finditer(s):
        if any(a <= m.start() < b for a, b, _, _, _ in found):
            continue
        before = s[max(0, m.start() - 12):m.start()]
        if re.search(r'(?:№|n|д\.|дом|кв\.)\s*$', before):
            continue
        y0 = int(m.group('y1'))
        y1 = y0
        if m.group('d1'):
            y1 = y0 + 9
            dq = m.group('decq')
            if dq:
                for pat, (a, b) in _DEC_Q:
                    if re.match(pat, dq.strip()):
                        y0, y1 = y0 + a, y0 + b
                        break
        if m.group('y2'):
            t = m.group('y2')
            e = int(t) if len(t) == 4 else (int(m.group('y1')) // 100) * 100 + int(t)
            if e >= int(m.group('y1')):
                y1 = e + (9 if m.group('d2') else 0)
        found.append([m.start(), m.end(), y0, y1, 'decade' if (m.group('d1') or m.group('d2')) else ''])
    found.sort()
    out = []
    for i, (a, b, y0, y1, vague) in enumerate(found):
        nxt = found[i + 1][0] if i + 1 < len(found) else len(s)
        after = masked[b:min(nxt, b + 70)]
        pm = re.match(r'\s*(?:гг?\.?|в\.?|вв\.?|года?)?\s*\(([^)]*)\)', after)
        note = pm.group(1) if pm else ''
        ctx = note or after[:45]
        pre = masked[max(0, a - 28):a]
        kind = ''
        if _SKIP.search(note) or (not note and _SKIP.search(after[:28])):
            kind = 'skip'
        elif _REBUILD.search(ctx) or _REBUILD.search(pre[-22:]):
            kind = 'rebuild'
        elif _EXTEND.search(ctx) or _EXTEND.search(pre[-22:]):
            kind = 'extend'
        if re.search(r'(?:ранее|до)\s*$', pre):
            y0 = y0 - 20
        out.append((a, b, Phase(y0, y1, kind, re.sub(r'\s+', ' ', note).strip(), century=vague == 'century',
                                 decade=vague == 'decade')))
    return out


_MONUMENTAL = re.compile(r'дворец|собор|церковь|церкви|храм|костел|кирха|мечеть|синагог|часовня|театр|академи|'
                         r'университет|музе[йяею]|вокзал|штаб|биржа|адмиралтейств|сенат|синод|манеж|арсенал|монастыр|лавра|подворье|'
                         r'коллеги|кунсткамер|эрмитаж|замок|библиотек|крепость|гауптвахт|триумфальн|ворота|арка|'
                         r'колокольн|таможн|монетный двор|гостиный двор|казарм')


def facade_phase(phases, name: str = '', protection: str = '', want_years=None, levels=None):
    """The phase that most probably defines today's street front, and whether the choice was unambiguous.

    Returns (Phase, sure: bool) or (None, False). `want_years` = (lo, hi) of a style already known from a source:
    a phase inside it wins. `levels` = storeys of the building today. `protection` is accepted for callers of the
    old rules and no longer used (see rule 8).

    1. Phases marked as restoration, design date, fence, pedestal ... are ignored. A whole-century phrase
       ("XVIII - XIX вв.", "2 пол. XVIII в.": more than 25 years) counts only when the record has nothing finer.
    2. A phase inside the year range of the sourced style wins.
    3. A building first dated after 1917 keeps its first phase. Phases after 1917 on an older building are Soviet
       repairs and additions and do not restyle the front.
    4. One phase before 1918: that one (sure).
    5. An explicit rebuild ("перестройка", "переделка фасада", "реконструкция") before 1918: the last one (sure).
    6. Minor phases do not make a front: a phase whose only named people are engineers, sculptors or craftsmen,
       and a one-year phase that follows a campaign of several years (an alteration: 1912 after 1891-1896). A
       century or decade phrase is no campaign ("сер. XVIII в., 1862 г.": 1862 is the house that stands).
    7. Five storeys or more cannot be an 18th or early 19th century front: the last major phase from 1850 on.
    8. Monumental buildings (palace, church, theatre, museum, station, staff ..., read from the name outside
       brackets: "Дом Волконских (Музей-квартира Пушкина)" is a house that holds a museum) take the first phase
       that names an architect before 1900, else the first dated phase: the palace of Rastrelli stands, the
       later names are a chapel in the court or new interiors (Vorontsov Palace), and an unnamed first phase is a
       building that burnt (Mariinsky: 1847-1849, rebuilt by Cavos in 1859). The choice is sure only when no
       later major phase names an architect; otherwise it is a guess, and an exact OSM or Wikidata year outranks it
       (Beloselsky Palace: Demertsov 1799, rebuilt by Stackenschneider 1847-1848, OSM 1847..1848).
    9. Otherwise the choice is a guess (sure = False): the last major phase before 1918. The register names the
       predecessor on the plot first (Conservatory: the Bolshoi Kamenny theatre of 1775-1783, rebuilt 1891-1896);
       the old rule "a federal monument takes its first phase" is gone (fault 2 of sources.md 5.4).
    """
    ps = [p for p in phases if p.kind != 'skip']
    if not ps:
        return None, False
    if want_years:
        inside = [p for p in ps if want_years[0] <= p.rep <= want_years[1]]
        if inside:
            return inside[-1], True
    first = ps[0]
    if first.rep >= 1918:
        return first, True
    old = [p for p in ps if p.rep < 1918]
    dated = [p for p in old if p.span <= 25] or old
    if len(dated) == 1:
        return dated[0], True
    reb = [p for p in dated if p.kind == 'rebuild' and not p.technical]
    if reb:
        return reb[-1], True
    major = [p for k, p in enumerate(dated) if k == 0 or not _minor(p, dated[:k])]
    if levels and levels >= 5:
        late = [p for p in major if p.rep >= 1850]
        if late:
            return late[-1], len(late) == 1
    if _MONUMENTAL.search(re.sub(r'\([^)]*\)', ' ', (name or '').lower())):   # "(Музей-квартира ...)" is a use
        named = [p for p in dated if p.architects and p.rep < 1900]
        pick = named[0] if named else dated[0]
        rivals = [p for p in major if p.y0 > pick.y1 and p.architects]
        return pick, not rivals
    return major[-1], False


def _minor(p, earlier) -> bool:
    if p.technical:
        return True
    # a one-year phase after a building campaign of several years is an alteration; a century or decade phrase
    # before it ("сер. XVIII в., 1862 г.", "1730-е гг. | 1864 г., арх. Л.Ф. Фонтана") is no campaign: it is the
    # vague date of the first building (second fact check, 5.4)
    return p.span == 0 and any(q.span >= 1 and not (q.century or q.decade) for q in earlier)


def parse_osm_date(v: str):
    """OSM start_date / building:year_built -> (year, exact: bool) or (None, False).

    '1914' '1858-12-05' -> exact; '1901..1904' '1902-1903' -> the end year; '~1730' '1860s' -> approximate;
    'before 1917' / 'after 1917' / 'C18' / 'early C19' -> None (a constraint, not a year: a century-precision date
    must never pick a style, the Bobrinsky Palace "C18" is a front of 1792-1796).
    """
    if not v:
        return None, False
    s = v.strip().lower()
    if re.search(r'before|after|до |после', s):
        return None, False
    m = re.fullmatch(r'(~)?\s*(\d{4})(?:-\d\d(?:-\d\d)?)?', s)
    if m:
        return int(m.group(2)), not m.group(1)
    m = re.fullmatch(r'(~)?\s*(\d{4})\s*(?:\.\.|-|–|/|—)\s*(~)?(\d{4})', s)
    if m:
        a, b = int(m.group(2)), int(m.group(4))
        if b >= a:
            return (b if b - a <= 8 else (a + b) // 2), (b - a <= 8 and not m.group(1))
    m = re.fullmatch(r'(~)?\s*(\d{4})s', s)
    if m:
        return int(m.group(2)) + 5, False
    if _CENTURY.fullmatch(s):
        return None, False            # a century is not a year: see osm_date_constraint()
    m = re.search(r'(1[6-9]\d\d|20[0-2]\d)', s)
    if m:
        return int(m.group(1)), False
    return None, False


_CENTURY = re.compile(r'(?:~\s*)?(early|mid|late)?\s*c(\d\d)')


def osm_date_constraint(v: str):
    """'before 1917' -> (None, 1917); 'after 1917' -> (1918, None); 'C18' -> (1700, 1799); 'late C18;C19' ->
    (1760, 1899); else None."""
    if not v:
        return None
    s = v.strip().lower()
    if re.fullmatch(r'(?:' + _CENTURY.pattern + r'|[\s;.,~-])+', s):        # 'C18', 'late C18;C19', 'C18..C19'
        rng = []
        for m in _CENTURY.finditer(s):
            base = (int(m.group(2)) - 1) * 100
            a, b = {'early': (0, 40), 'mid': (30, 70), 'late': (60, 99), None: (0, 99)}[m.group(1)]
            rng += [base + a, base + b]
        return (min(rng), max(rng))
    m = re.search(r'(before|до)\s*(\d{4})', s)
    if m:
        return (None, int(m.group(2)))
    m = re.search(r'(after|после)\s*(\d{4})', s)
    if m:
        return (int(m.group(2)) + 1, None)
    return None
