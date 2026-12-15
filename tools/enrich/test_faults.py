"""The nine systematic faults of docs/style/sources.md 5.4, one test (or more) each, on the examples given there.

The inputs are the register texts and tags of those buildings as the caches hold them (2026-12), cut down to what
the rule reads. Run: .venv/bin/python -I -m pytest tools/enrich -q
"""
import json
import os
import sys
from collections import Counter
from types import SimpleNamespace

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from shapely.geometry import box  # noqa: E402

import build  # noqa: E402
import join  # noqa: E402
from vwe_address import House  # noqa: E402
from vwe_dates import facade_phase, parse_heritage, parse_osm_date  # noqa: E402
from vwe_style import style_from_wd  # noqa: E402


def facts(tags, wv=None, wd=None, gkh=None, bid=1):
    """build.sourced_facts on a synthetic building. wv: (name, year, author[, protection]); wd: (year, [p31], [styles])"""
    j, items = {}, {}
    if wv:
        name, year, author = wv[:3]
        j['wv'] = {'score': 5, 'name': name, 'year': year, 'author': author, 'style': '',
                   'protection': wv[3] if len(wv) > 3 else 'Р'}
    if wd:
        y, p31, styles = wd
        items['Q1'] = {'inception': [[y, 9]] if y else None, 'p31': p31, 'style': styles}
        j['wd'] = [{'q': 'Q1', 'via': 'osm tag'}]
    if gkh:
        j['gkh'] = {'year': str(gkh), 'commissioned': '', 'series': ''}
    return build.sourced_facts({'id': bid, 'tags': tags}, j, items, {}, None)


HOUSE = ['Q41176']                       # building
PALACE = ['Q2319498', 'Q16560']          # heritage designation + palace


# ---- 1. a dated rebuild in the author field beats a first-construction year; no yr < 1840 at 5 storeys or more

def test_fault1_rebuild_in_author_beats_wikidata_first_construction():
    # -7034614 Nevsky 30: Wikidata 1759 (Rastrelli's house); the front is Jacot's of 1829-1831
    f = facts({'building:levels': '6'},
              wv=('Дом В.В. Энгельгардта', '1759-1761 гг.', 'арх. Ф.-Б. Растрелли, 1829-1831 гг., арх. П.П. Жако, '
                  '1859 г., 1895 г., арх. Л.Н. Бенуа, 1944-1948 гг., арх. В.А. Каменский, арх. А.А. Лейман'),
              wd=(1759, HOUSE, []))
    assert f['yr'] == 1831 and f['ar'] == 'classicism'
    assert f['architect'].startswith('П. П. Жако')
    # -2873195 Nevsky 44: Wikidata 1778; the front is Hirschowitz's of 1908-1910, 7 floors
    f = facts({'building:levels': '7'},
              wv=('Дом страхового общества «Россия»', '1778 г.', '1858 г., арх. Н.П. Гребёнка, 1908-1910 гг., арх. '
                  'Б.И. Гиршович при участии арх. М.С. Лялевича, ск. В.В. Кузнецов'),
              wd=(1778, HOUSE, []))
    assert f['yr'] == 1910
    # 102157005 Nevsky 18: OSM 1738 and Wikidata 1738; the register: 1812-1816, Stasov
    f = facts({'building:levels': '4', 'start_date': '1738'},
              wv=('Дом К.Б. Котомина', '1 пол. XVIII в., 1812-1816 гг.',
                  'арх. В.П. Стасов, 1978-1981 гг. (воссоздание лоджий), арх. О.И. Минервин'),
              wd=(1738, HOUSE, ['Q170292']))
    assert f['yr'] == 1816 and f['ar'] == 'classicism' and f['architect'] == 'В. П. Стасов'


def test_fault1_rebuild_with_an_undated_first_name():
    # -1404110 English Emb. 28: "1717 г." in the year field, "1889-1890 г., арх. А.Ф. Красовский" in the author field
    ps = parse_heritage('1717 г.', '1889-1890 г., арх. А.Ф. Красовский')
    assert [(p.y0, p.y1, [a.sur for a in p.architects]) for p in ps] == [(1717, 1717, []), (1889, 1890, ['Красовский'])]
    f = facts({'building:levels': '2', 'start_date': 'C18'},
              wv=('Дом П.П. фон Дервиза', '1717 г.', '1889-1890 г., арх. А.Ф. Красовский', 'Ф'))
    assert f['yr'] == 1890 and f['ar'] == 'eclectic'


def test_fault1_no_year_before_1840_at_five_storeys():
    f = facts({'building:levels': '5'}, gkh=1820)
    assert 'yr' not in f and f['pre1917']
    f = facts({'building:levels': '4'}, gkh=1820)
    assert f['yr'] == 1820


def test_fault1_an_engineer_phase_is_no_front():
    # -1436618 Moika 12: the 1909-1910 phase names an engineer only; the front is of the 1770s-1780s
    f = facts({'start_date': '~1740'},
              wv=('Дом Волконских (Музей-квартира А.С. Пушкина)', '1730-1740-е гг., 1770-1780-е гг., 1909-1910 гг.',
                  'инж. М.П. Гвоздецкий', 'Ф'))
    assert 1770 <= f['yr'] <= 1789 and f['ar'] == 'classicism'
    assert 'architect' not in f


# ---- 2. no "federal monument takes the first phase" when a later phase names an architect

def test_fault2_conservatory_is_the_rebuild():
    ps = parse_heritage('1775-1783 гг.', 'арх. А. Ринальди, 1802 г., арх. Ж.-Ф. Тома де Томон, 1835-1836 гг., '
                        'арх. А.К. Кавос, 1891-1896 гг., гражд. инж. В.В. Николя, 1912 г., арх. Т.Я. Бардт')
    f, _ = facade_phase(ps, 'Консерватория', 'Ф', None, 4)
    assert (f.y0, f.y1) == (1891, 1896)


def test_fault2_palace_with_a_later_architect_is_a_guess_that_another_source_settles():
    # -1588865 Beloselsky Palace: Demertsov 1799, rebuilt by Stackenschneider 1847-1848 (OSM 1847..1848)
    ps = parse_heritage('1799 г.', 'арх. Ф.И. Демерцов, 1847-1848 гг., арх. А.И. Штакеншнейдер, ск. Д.И. Иенсен')
    f, sure = facade_phase(ps, 'Дворец Белосельских-Белозерских', 'Ф', None, 3)
    assert f.y0 == 1799 and not sure
    f = facts({'building:levels': '3', 'start_date': '1847..1848'},
              wv=('Дворец Белосельских-Белозерских', '1799 г.', 'арх. Ф.И. Демерцов, 1847-1848 гг., '
                  'арх. А.И. Штакеншнейдер, ск. Д.И. Иенсен', 'Ф'),
              wd=(1799, PALACE, ['Q911397']))
    assert f['yr'] == 1848 and f['ar'] == 'eclectic'
    # a palace whose later names are interiors keeps its first phase, sure (Winter Palace style)
    ps = parse_heritage('1876-1877 гг.', 'арх. Л.Ф. Фонтана, 1900-1902 гг., арх. А.К. Гаммерштедт')
    assert facade_phase(ps, 'Малый театр', 'Ф', None, 3)[0].y0 == 1876


def test_fault2_a_founding_year_after_1917_does_not_date_an_old_theatre():
    # 33195195 BDT: Wikidata 1919 is the year of the theatre company; the register: 1876-1877, 1900-1902
    f = facts({'building:levels': '3'},
              wv=('Малый театр (театр А.С. Суворина)', '1876-1877 гг.', 'арх. Л.Ф. Фонтана, 1900-1902 гг., '
                  'арх. А.К. Гаммерштедт', 'Ф'),
              wd=(1919, ['Q11812394', 'Q24354'], []))
    assert f['yr'] == 1877 and f['ar'] == 'eclectic'


# ---- 3. ensembles: the main record to the largest footprint, annex records to small ones

def rec(name, complex_='C1', knid='K', address='Садовая улица, 26', year='1749-1757 гг.'):
    return {'name': name, 'address': address, 'complex': complex_, 'knid': knid, 'knidNew': '', 'year': year,
            'author': '', 'style': '', 'wdid': '', 'protection': 'Ф', 'page': ''}


def test_fault3_annex_names():
    for n in ('Службы (три корпуса)', 'Флигель', 'Дворовый флигель', 'Корпус 2', 'Корпус № 3', 'Ограда', 'Сад',
              'Юго-западный флигель', 'Конюшни'):
        assert join.is_annex(rec(n)), n
    for n in ('Дворец М.И. Воронцова (Пажеский корпус)', 'Корпус Бенуа', 'Министерство внутренних дел',
              'Юго-западный корпус'):
        assert not join.is_annex(rec(n)), n


def test_fault3_main_record_to_the_big_footprint():
    # The rule on a synthetic pair. (In the data, 66519293 is the services themselves: the record's point lies in it.
    # The palace is -1809856, which holds the Maltese chapel record; the landmark table dates both, see below.)
    palace = rec('Дворец М.И. Воронцова (Пажеский корпус)', knid='K1')
    services = rec('Службы (три корпуса)', knid='K2', year='нач. XIX в.')
    largest = {'C1': 6000.0}
    assert join.pick_wikivoyage([(5, services), (4, palace)], 6000.0, largest)['knid'] == 'K1'
    assert join.pick_wikivoyage([(5, palace), (5, services)], 600.0, largest)['knid'] == 'K2'
    # without areas the old ranking holds: the stronger evidence wins
    assert join.pick_wikivoyage([(5, services), (4, palace)])['knid'] == 'K2'


# ---- 4. no heritage record on a new tall building or on another строение

def stub_index(tags, house, area=1000.0):
    return SimpleNamespace(b=[{'tags': tags}], pairs=[[('ул обводного', house)]], geoms=[box(0, 0, 1, area)])


OLD = rec('Измайловские провиантские магазины', complex_='', knid='K9', address='наб. Обводного канала, 169',
          year='1820-1830-е гг.')


def test_fault4_tall_or_new_building_refuses_an_old_record():
    c = Counter()
    # 1411200578 Obvodny 169 с1: 10 floors
    idx = stub_index({'building:levels': '10'}, House(169, s='1'))
    assert join.refuse(idx, OLD, 0, House(169), {}, c)
    idx = stub_index({'building:levels': '4'}, House(169, s='1'))
    assert not join.refuse(idx, OLD, 0, House(169), {}, c)
    # another строение and a housing-register year of the new city
    assert join.refuse(idx, OLD, 0, House(169), {0: 2010}, c)
    assert not join.refuse(idx, OLD, 0, House(169, s='1'), {0: 2010}, c)
    # a record that itself names a phase after 1917 is no old record
    new = dict(OLD, year='1820 г., 1960-е гг.')
    assert not join.refuse(stub_index({'building:levels': '10'}, House(169)), new, 0, House(169), {}, c)
    # 72890361 Sennaya: «Корпус 2» of a market on a large shopping centre
    mall = stub_index({'shop': 'mall', 'building:levels': '4'}, House(4), area=12000.0)
    assert join.refuse(mall, rec('Корпус 2', year='1883 г.'), 0, House(4), {}, c)


# ---- 5. revival words of 1905-1917; no fitting the year to a style word on a several-phase record

def test_fault5_revival_words():
    assert style_from_wd(['Q502163', 'Q1295040'], 1912) == 'neoclassical_revival'    # Wawelberg: neo-Renaissance
    assert style_from_wd(['Q502163'], 1914) == 'neoclassical_revival'                # B. Morskaya 15
    assert style_from_wd(['Q502163'], 1880) == 'eclectic'
    assert style_from_wd(['Q911397'], 1848) == 'eclectic'                            # Beloselsky: neo-Baroque
    # a word that fits no phase of a several-phase record is about another phase (Hotel Europe)
    assert style_from_wd(['Q1295040'], 1875, strict=True) is None


def test_fault5_hotel_europe_year_is_not_fitted_to_modern():
    f = facts({'building:levels': '5'},
              wv=('Здания акционерного общества «Европейская гостиница»', '1823-1825 г.',
                  'арх-ры П.И. Габерцетель, А.И. Постников, 1830-е гг., арх. К.И. Росси, 1873-1875 гг., '
                  'арх. Л.Ф. Фонтана, 1908-1914 гг., арх. Ф.И. Лидваль'),
              wd=(1875, ['Q2319498', 'Q27686'], ['Q1295040']))
    assert f['yr'] == 1875 and f['ar'] == 'eclectic'
    assert f['architect'].startswith('Л. Ф. Фонтана')


def test_fault5_wawelberg():
    f = facts({'building:levels': '5'},
              wv=('Дом М.И. Вавельберга', '1911-1912 гг.', 'арх. М.М. Перетяткович, ск-ры Л.А. Дитрих, В.В. Козлов',
                  'Ф'),
              wd=(1912, HOUSE, ['Q502163', 'Q1295040']))
    assert (f['yr'], f['ar'], f['architect']) == (1912, 'neoclassical_revival', 'М. М. Перетяткович')


# ---- 6. a century gives "before 1917", never a style

def test_fault6_century_is_no_year():
    assert parse_osm_date('C18') == (None, False)
    f = facts({'building:levels': '2', 'start_date': 'C18'})
    assert 'yr' not in f and 'ar' not in f and f['pre1917']
    # -1405159 Bobrinsky Palace: OSM C18 and the register's 1792-1796 (Rusca)
    f = facts({'building:levels': '2', 'start_date': 'C18'},
              wv=('Дворец Бобринских', 'XVIII - XIX вв., сер. XVIII в., 2 пол. XVIII в., кон. XVIII - нач. XIX в., '
                  '1792-1796 гг.', 'арх. Л. Руска, 1822-1825 гг., арх. А.А. Михайлов 2-й, кон. 1960-х - '
                  'нач. 1970-х гг. (воссоздание)', 'Ф'))
    assert 1792 <= f['yr'] <= 1825 and f['ar'] == 'classicism'


# ---- 7. famous houses are in the landmark table

def test_fault7_landmark_table_holds_the_named_houses():
    lm = json.load(open(os.path.join(HERE, 'cities', 'spb_landmarks.json'), encoding='utf-8'))['landmarks']
    by_osm = {}
    for e in lm:
        for o in (e['osm'] if isinstance(e['osm'], list) else [e['osm']]):
            by_osm[o] = e
    assert by_osm[-1574790]['ar'] == 'art_nouveau'                 # the "Tower", Tavricheskaya 35
    assert by_osm[-2873195]['ar'] == 'neoclassical_revival'        # Nevsky 44
    assert by_osm[-1051888]['ar'] == 'eclectic'                    # Hotel Europe
    assert by_osm[233091647]['ar'] == by_osm[-10358434]['ar'] == 'soviet_modernism'   # Hotel Moskva
    assert by_osm[-1453435]['c'] == '#e8d08c'                      # General Staff, east part (was a green guess)
    assert 60146989 not in by_osm                                  # not the Petrischule: the church house, Nevsky 24


# ---- 8. large modern hotels, malls and offices

def modern(tags, area, lv=None):
    return build.Estimator.modern_kind(SimpleNamespace(B=[{'tags': tags, 'area': area}], lvs=[lv]), 0)


def test_fault8_modern_kinds():
    assert modern({'building': 'retail', 'shop': 'mall'}, 9000.0, 5) == 'mall'                 # Pik, Sennaya
    assert modern({'building': 'hotel', 'tourism': 'hotel'}, 4000.0, 9) == 'large hotel'        # Hotel Moskva
    assert modern({'building': 'office'}, 1200.0, 8).startswith('office')                       # Vladimirsky 23
    assert modern({'building': 'apartments', 'shop': 'mall'}, 9000.0, 6) is None               # a house with shops
    assert modern({'building': 'retail', 'shop': 'mall', 'wikidata': 'Q1'}, 9000.0, 3) is None  # documented: Passage
    assert modern({'building': 'hotel', 'tourism': 'hotel'}, 900.0, 6) is None                 # a small hotel


# ---- 9. the architect field (more in test_people.py)

def test_fault9_architect_field_of_a_record():
    f = facts({}, wv=('Министерство внутренних дел', '1830-1834 гг.', 'арх-ры К.И. Росси, И.И. Шарлемань 1-й, '
                      '1862 г., арх-ры И.И. Горностаев, В.И. Собольщиков', 'Ф'))
    assert f['architect'] == 'К. И. Росси; И. И. Шарлемань 1-й; И. И. Горностаев'
    f = facts({'architect': 'Мариан Станиславович Лялевич'},
              wv=('Торговый дом Мертенса', '1911-1912 гг.', 'арх. М.С. Лялевич, ск. В.В. Кузнецов'))
    assert f['architect'] == 'М. С. Лялевич'


# ---- the second fact check (sources.md 5.4, 145 buildings)

def test_check2_first_phase_when_an_exact_year_and_a_style_word_agree():
    # -349265 Assignation Bank: OSM 1783..1790, Wikidata classicism; Bertels only added a storey in 1903-1904
    f = facts({'building:levels': '3', 'start_date': '1783..1790', 'building:architecture': 'neoclassicism'},
              wv=('Банк', '1783-1790 гг.', 'арх. Д. Кваренги, 1817-1818 гг., арх. Л. Руска, 1865-1869 гг., '
                  'арх.-худ. И.И. Климов, 1903-1904 гг., арх. А.А. Бертельс', 'Ф'),
              wd=(None, HOUSE, ['Q170292']))
    assert (f['yr'], f['yrSrc'], f['ar']) == (1790, 'heritage', 'classicism')
    # without a style word the year inside the first phase still settles nothing (Nevsky 30, fault 1)
    f = facts({'building:levels': '3', 'start_date': '1783..1790'},
              wv=('Банк', '1783-1790 гг.', 'арх. Д. Кваренги, 1903-1904 гг., арх. А.А. Бертельс', 'Ф'))
    assert f['yr'] == 1904


def test_check2_the_inception_inside_a_register_phase():
    # 30352025 Tuchkov Buyan: Wikidata inceptions 1726 and 1763, the register 1763-1772
    j = {'wv': {'score': 5, 'name': '«Тучков буян» (склады пеньки)', 'year': '1763-1772 гг., инж. М.А. Деденев',
                'author': 'арх. А. Ринальди, 1931-1933 гг.', 'style': '', 'protection': 'Ф'},
         'wd': [{'q': 'Q1', 'via': 'osm tag'}]}
    items = {'Q1': {'inception': [[1726, 9], [1763, 9]], 'p31': ['Q41176'], 'style': []}}
    f = build.sourced_facts({'id': 1, 'tags': {'building:levels': '4'}}, j, items, {}, None)
    assert f['yr'] == 1763 and f['ar'] == 'classicism'


def test_check2_a_year_a_generation_before_every_phase_ranks_after_the_register():
    # 79639194 Academy printing house: Wikidata 1727 (the press), the register 1808-1810 (Porto)
    f = facts({'building:levels': '2'},
              wv=('Типография Академии наук', '1808-1810 гг.', 'арх. А. Порто, 1829-1830 гг., арх. Д.Е. Филиппов', 'Ф'),
              wd=(1727, HOUSE, []))
    assert 1808 <= f['yr'] <= 1810 and f['ar'] == 'classicism'


def test_check2_postmodern_before_1991_is_soviet_modernism():
    from vwe_style import style_from_osm_tag
    assert style_from_osm_tag('postmodern', 1982, None) == 'soviet_modernism'      # -6702553 Sea Terminal
    assert style_from_osm_tag('postmodern', 2005, None) == 'contemporary'
    assert style_from_osm_tag('postmodern', None, None) == 'contemporary'


def test_check2_more_filler_years_in_the_housing_register():
    for y in (1756, 1777, 1806):
        f = facts({'building:levels': '3'}, gkh=y)
        assert 'yr' not in f and f['pre1917'], y


def test_check2_a_century_phrase_is_no_campaign():
    # -1257266 Schlatter house: «сер. XVIII в., 1862 г.», Kolb's storey; five storeys
    ps = parse_heritage('сер. XVIII в., 1862 г.', 'арх. А.Х. Кольб (надстройка)')
    assert ps[0].century and not ps[1].century
    f = facts({'building:levels': '5'}, wv=('Дом И.И. Шлаттера', 'сер. XVIII в., 1862 г.',
                                             'арх. А.Х. Кольб (надстройка)', 'Ц'), gkh=1860)
    assert f['yr'] == 1862 and f['ar'] == 'eclectic'
    # a century phrase before 1840 on a house of five storeys or more: "before 1917", no year
    f = facts({'building:levels': '5'}, wv=('Жилой дом', 'кон. XVIII в., 1899 г.',
                                             'воен. инж. Н.А. Архангельский', 'В'))
    assert 'yr' not in f and f['pre1917']
    # on a low house it stays the year (a late 18th century house of two storeys)
    f = facts({'building:levels': '2'}, wv=('Жилой дом', 'кон. XVIII в.', '', 'В'))
    assert f['yr'] == 1792 and f['yrSrc'] == 'heritage~'


def test_check2_architect_of_a_front_that_names_nobody():
    # -9907863 Sampsonievsky Cathedral: the 1728-1740 church names nobody; Aplaksin and Lanceray are of 1909
    f = facts({'building:levels': '2', 'start_date': '1728..1733'},
              wv=('Сампсониевский собор', 'XVIII - XIX вв., 1728-1740 гг., 1761 г., 1885 г. (надгробие), '
                  'ск. А.М. Опекушин', 'арх. М.А. Щурупов, 1909 г., гражд. инж. А.П. Аплаксин, арх.-худ. Н.Е. Лансере',
                  'Ф'))
    assert 'architect' not in f


def test_check2_landmark_table():
    lm = json.load(open(os.path.join(HERE, 'cities', 'spb_landmarks.json'), encoding='utf-8'))['landmarks']
    by_osm = {}
    for e in lm:
        for o in (e['osm'] if isinstance(e['osm'], list) else [e['osm']]):
            by_osm[o] = e
    assert by_osm[115428587] is by_osm[-1147588]                               # a segment of Gostiny Dvor
    assert (by_osm[100016301]['yr'], by_osm[100016301]['ar']) == (1829, 'classicism')   # General Staff arches
    assert by_osm[99677590]['yr'] == 1815                                      # Anglican church, Quarenghi
    assert by_osm[222751438]['ar'] == 'contemporary'                           # Alexandrinsky New Stage
    assert by_osm[-1426086]['ar'] == 'classicism'                              # Rumyantsev mansion
    assert by_osm[-1809856]['ar'] == 'baroque' and by_osm[66519293]['ar'] == 'classicism'   # Vorontsov Palace
    assert by_osm[66519293]['n'] == 'Службы Воронцовского дворца'              # not the palace record's name
    f = build.sourced_facts({'id': 1, 'tags': {}}, {}, {}, {}, by_osm[-9907863])
    assert 'architect' not in f                                                # "" = nobody known
