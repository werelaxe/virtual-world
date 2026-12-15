"""People named by the registers: who is an architect, and one spelling of every name.

The heritage lists write the authors as prose, with roles and Russian grammar:

    "арх. Б.И. Гиршович при участии арх. М.С. Лялевича, ск. В.В. Кузнецов"
    "арх. С.А. Бржозовский совместно с арх. С.И. Минашем и инж. п.с. Н.С. Островским"

`people_in_prose()` finds every name with its role ('arch' or 'other') and its grammatical case ('nom', 'gen',
'ins'); `NameIndex` turns an oblique form back into the nominative using the nominative forms seen elsewhere in the
same lists ("Лялевича" -> "Лялевич" because "арх. М.С. Лялевич" occurs), and `from_full_name()` turns OSM tags and
Wikidata labels ("Мариан Станиславович Лялевич", "Лидваль Фёдор Иванович") into the same format.

Output format of every name: "И. О. Фамилия" (initials with a dot and a space, hyphenated initials kept: "Ф.-Б.
Растрелли", "Дж. Кваренги"; a numeral that tells namesakes apart is kept: "А. А. Михайлов 2-й").

Architects are: арх., арх-ры, архитектор, гражд. инж. (the civil engineers of the Institute of Civil Engineers were
the architects of most apartment houses), инж.-арх., арх.-худ., акад. арх., техник (architect-technicians designed
many apartment houses). Everyone else is not: sculptors (ск.), engineers (инж., воен. инж., инж. п.с.), painters,
mosaicists, ceramicists, gardeners, builders and contractors, restorers.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

_INI = r'(?:[А-ЯЁ][а-яё]{0,3}\.\s?(?:-\s?)?){1,3}'
_PART = r'(?:фон|де|ван|дер|ди|да|дель|ла|ле)'
_SUR = (r'(?:' + _PART + r'\s)?[А-ЯЁ][а-яё]+(?:-[А-ЯЁ]?[а-яё]+)*'
        r'(?:\s' + _PART + r'\s[А-ЯЁ][а-яё]+(?:-[А-ЯЁ]?[а-яё]+)*)?')
NAME_RE = re.compile(r'(?<![А-ЯЁа-яё])(?P<ini>' + _INI + r')\s?(?P<sur>' + _SUR + r')(?P<num>\s[12]-й)?(?![а-яё])')

# Role words, lower case. Architect forms first: "гражд. инж." must win over the bare "инж." inside it.
_ROLE_RE = re.compile(r'''
    (?P<arch>(?:гражд|гр)\.?\s*инж[\w-]*\.?|инж\.?-арх\w*\.?|арх\.?-инж\.?|арх-ры|ар-ры|архитектор\w*
        |арх\.?-(?:худ|строитель)\w*\.?|худ\.?-арх\.?|акад\.?\s*арх\.?|ак\.\s*арх\.?|арх(?![а-я])\.?
        |техн(?![а-я])\.?|техник\w*|ас\.)
   |(?P<other>ск-ры|ск(?![а-я])\.?|скульптор\w*|воен\.?\s*инж[\w.-]*|инж[\w.-]*|строител\w*|худ(?![а-я])\.?
        |художник\w*|живописец|мозаичист\w*|керамист\w*|мастер\w*|садов\w*|каменотес\w*|литейн\w*|чертежн\w*
        |реставратор\w*|ботаник\w*|подрядчик\w*|модельщик\w*|резчик\w*|позолотчик\w*|лепщик\w*)
''', re.X)
_GEN = re.compile(r'при\s+участии|при\s+уч\.|с\s+участием|под\s+наблюдением|под\s+руководством|под\s+надзором|'
                  r'мастерская|по\s+проекту|по\s+чертежам|по\s+эскизу|по\s+рисунку|по\s+замыслу|проекту')
_INS = re.compile(r'(?<![а-я])(?:совместно\s+с|вместе\s+с|со?)(?![а-я])')
_YEAR = re.compile(r'1[6-9]\d\d|20[0-2]\d')
# a person the building is named after or dedicated to: "сиротский приют им. М.Г. Петрова", "в память А.С. Пушкина"
_DEDICATION = re.compile(r'(?:(?<![а-я])им\.|имени|памяти|в\s+память|в\s+честь)\s*$')


@dataclass
class Person:
    ini: str          # initials as written: "Ф.-Б.", "А.Д.", "Дж."
    sur: str          # surname as written (possibly an oblique case): "Лялевича"
    num: str          # "2-й" or ''
    role: str         # 'arch' or 'other'
    case: str         # 'nom', 'gen' or 'ins'
    start: int
    end: int


def norm_initials(ini: str) -> str:
    """'А.Д.' 'А. Д.' -> 'А. Д.'; 'Ф.-Б.' -> 'Ф.-Б.'; 'Альб.Н.' -> 'Альб. Н.'"""
    out = ''
    for p, hy in re.findall(r'([А-ЯЁA-Z][а-яёa-z]{0,3})\.\s*(-)?\s*', ini):
        out += p + ('.-' if hy else '. ')
    return out.strip()


def people_in_prose(text: str):
    """Every person named in a heritage 'author' (or 'year') field, in reading order."""
    if not text:
        return []
    s = text.replace('\xa0', ' ').replace('–', '-').replace('—', '-')
    low = s.lower()
    out = []
    role, case = None, 'nom'
    last = 0
    for m in NAME_RE.finditer(s):
        seg = low[last:m.start()]
        if _DEDICATION.search(seg):              # not a person of the record; the clause goes on after it
            out.append(Person(m.group('ini'), m.group('sur'), (m.group('num') or '').strip(), 'other', 'gen',
                              m.start(), m.end()))
            last = m.end()
            continue
        ys = list(_YEAR.finditer(seg))
        if ys:                                   # a date starts a new clause
            seg = seg[ys[-1].end():]
            role, case = None, 'nom'
        roles = list(_ROLE_RE.finditer(seg))
        conj = re.match(r'[\s,]*и\s', seg) is not None
        if roles:
            role = 'arch' if roles[-1].group('arch') else 'other'
        if _GEN.search(seg):
            case = 'gen'
        elif _INS.search(seg) and not re.search(r'с\s+участием', seg):
            case = 'ins'
        elif roles and not conj:
            case = 'nom'
        out.append(Person(m.group('ini'), m.group('sur'), (m.group('num') or '').strip(), role or 'arch', case,
                          m.start(), m.end()))
        last = m.end()
    return out


# Oblique -> nominative candidates, most likely first.
_GEN_ENDINGS = [('ского', 'ский'), ('цкого', 'цкий'), ('ого', 'ой'), ('ого', 'ий'), ('ой', 'а'), ('ея', 'ей'),
                ('ия', 'ий'), ('я', 'ь'), ('я', 'й'), ('а', '')]
_INS_ENDINGS = [('ским', 'ский'), ('цким', 'цкий'), ('ым', ''), ('ым', 'ый'), ('им', 'ий'), ('ом', ''), ('ем', ''),
                ('ем', 'ь'), ('ем', 'й'), ('ой', 'а'), ('ей', 'я')]


class NameIndex:
    """Nominative surnames seen in nominative position, to undo the case of the others."""

    def __init__(self):
        self.full = set()       # (first initial, surname)
        self.sur = set()

    def add(self, p: Person):
        if p.case == 'nom':
            self.full.add((norm_initials(p.ini)[:1], p.sur))
            self.sur.add(p.sur)

    def add_text(self, text: str):
        for p in people_in_prose(text):
            self.add(p)

    def nominative(self, p: Person) -> str:
        sur = p.sur
        if p.case != 'nom':
            first = norm_initials(p.ini)[:1]
            ends = _GEN_ENDINGS if p.case == 'gen' else _INS_ENDINGS
            head, _, word = sur.rpartition(' ')           # "фон Гогена": the particle does not decline
            head = head + ' ' if head else ''
            cands = [head + word[:-len(a)] + b for a, b in ends if word.endswith(a) and len(word) - len(a) >= 3]
            hit = next((c for c in cands if (first, c) in self.full), None) \
                or next((c for c in cands if c in self.sur), None)
            if hit:
                sur = hit
            elif sur in self.sur:
                pass                              # indeclinable: Бенуа, Руска, Росси
            elif cands:
                sur = cands[0]
        return fmt(p.ini, sur, p.num)


def fmt(ini: str, sur: str, num: str = '') -> str:
    return (norm_initials(ini) + ' ' + sur + (' ' + num if num else '')).strip()


_PATRONYMIC = re.compile(r'(?:вич|вна|ична|инична|ич)$')


def from_full_name(name: str) -> str:
    """One OSM / Wikidata name -> 'И. О. Фамилия'. Unknown shapes (Latin, a firm) come back unchanged."""
    s = re.sub(r'\([^)]*\)', ' ', name.replace('\xa0', ' '))
    s = re.sub(r'\s+', ' ', s).strip(' ,;')
    if not s or not re.search('[А-ЯЁа-яё]', s):
        return s
    m = NAME_RE.fullmatch(s)
    if m:                                                           # "Ф.И. Лидваль"
        return fmt(m.group('ini'), m.group('sur'), (m.group('num') or '').strip())
    m = re.fullmatch(r'(' + _SUR + r'),?\s+(' + _INI + r')', s)    # "Лидваль Ф.И."
    if m:
        return fmt(m.group(2), m.group(1))
    if ',' in s:                                                    # "Тацки, Христиан Христианович"
        sur, given = [x.strip() for x in s.split(',', 1)]
        w = given.split()
        return fmt(' '.join(_ini_of(x) for x in w[:2]), sur)
    w = s.split(' ')
    if len(w) < 2 or not all(re.match(r'[А-ЯЁа-яё-]', x) for x in w):
        return s
    if len(w) >= 3 and _PATRONYMIC.search(w[-1]) and not _PATRONYMIC.search(w[1]):
        # "Лидваль Фёдор Иванович", "Де Рошефор Константин Николаевич": surname first
        return fmt(_ini_of(w[-2]) + ' ' + _ini_of(w[-1]), ' '.join(w[:-2]))
    if len(w) >= 3 and _PATRONYMIC.search(w[1]):
        return fmt(_ini_of(w[0]) + ' ' + _ini_of(w[1]), ' '.join(w[2:]))
    # given names, then the surname; a particle joins the word before it to the surname ("Тома де Томон")
    k = next((i for i, x in enumerate(w) if i >= 1 and re.fullmatch(_PART, x)), None)
    cut = len(w) - 1 if k is None else (k - 1 if k >= 2 else k)
    return fmt(' '.join(_ini_of(x) for x in w[:cut][:3]), ' '.join(w[cut:]))


def _ini_of(word: str) -> str:
    """'Фёдор' -> 'Ф.', 'Жан-Батист' -> 'Ж.-Б.', 'Ф.' -> 'Ф.'"""
    parts = [p for p in word.split('-') if p]
    return '-'.join(p[0].upper() + '.' for p in parts)


def norm_list(names, limit: int = 3) -> str:
    """Several names (already formatted or full) -> 'А. Б. Иванов; В. Г. Петров', duplicates removed."""
    out = []
    for raw in names:
        parts = [x.strip() for x in (raw or '').split(',')]
        if not (len(parts) > 1 and all(NAME_RE.fullmatch(x) for x in parts)):
            parts = [raw]                 # "Тацки, Христиан Христианович" is one name; "И. С. Китнер, В. Ф. Свиньин" two
        for x in parts:
            n = from_full_name(x) if x else ''
            if n and n not in out:
                out.append(n)
    return '; '.join(out[:limit])
