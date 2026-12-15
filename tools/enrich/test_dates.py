"""Tests of the dating-text parser. Run: .venv/bin/python -I -m pytest tools/enrich -q"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vwe_dates import facade_phase, osm_date_constraint, parse_osm_date, parse_phases  # noqa: E402


def yrs(text):
    return [(p.y0, p.y1, p.kind) for p in parse_phases(text)]


def test_plain_years_and_ranges():
    assert yrs('1898 г.') == [(1898, 1898, '')]
    assert yrs('1910-1911 гг.') == [(1910, 1911, '')]
    assert yrs('1833–34 гг.') == [(1833, 1834, '')]
    assert yrs('1760-е гг.') == [(1760, 1769, '')]
    assert yrs('1830-е - 1840-е гг.') == [(1830, 1849, '')]
    assert yrs('кон. 1860-х гг.') == [(1867, 1869, '')]
    assert yrs('нач. 1900-х гг.') == [(1900, 1903, '')]


def test_centuries():
    assert yrs('кон. XVIII в.') == [(1785, 1800, '')]
    assert yrs('нач. XIX в.') == [(1800, 1815, '')]
    assert yrs('сер. XVIII в.') == [(1740, 1760, '')]
    assert yrs('1 пол. XIX в.') == [(1800, 1850, '')]
    assert yrs('2 четв. XIX в.') == [(1825, 1850, '')]
    assert yrs('посл. четв. XVIII в.') == [(1775, 1800, '')]
    assert yrs('кон. XVIII - нач. XIX вв.') == [(1785, 1815, '')]
    assert yrs('XIX в.') == [(1800, 1900, '')]


def test_notes():
    assert yrs('сер. XVIII в., 1827 г. (переделка фасада)') == [(1740, 1760, ''), (1827, 1827, 'rebuild')]
    assert yrs('1802-1804 гг., 1898 г. (перестройка)') == [(1802, 1804, ''), (1898, 1898, 'rebuild')]
    assert yrs('нач. XIX в., 1870 г. (надстройка)') == [(1800, 1815, ''), (1870, 1870, 'extend')]
    assert yrs('1754-1762 гг., 1838-1839 гг. (восстановление после пожара)') == \
        [(1754, 1762, ''), (1838, 1839, 'skip')]
    assert yrs('нач. XVIII в., сер. XVIII в. (постамент)')[1][2] == 'skip'


def test_facade_phase_rules():
    def f(t, **kw):
        ph, sure = facade_phase(parse_phases(t), **kw)
        return ph.rep, sure
    assert f('1898 г.') == (1898, True)
    assert f('1802-1804 гг., 1898 г. (перестройка)') == (1898, True)                 # explicit rebuild wins
    assert f('сер. XVIII в., 1827 г. (переделка фасада)') == (1827, True)
    assert f('1754-1762 гг., 1838-1839 гг. (восстановление после пожара)', name='Зимний дворец') == (1762, True)
    assert f('1900-1902 гг., 1936 г.', name='Доходный дом') == (1902, True)          # Soviet phase does not restyle
    assert f('1934-1936 гг., 1950-е гг.', name='Жилой дом') == (1936, True)
    assert f('кон. XVIII в., 1901-1902 гг.', name='Дом', want_years=(1898, 1914)) == (1902, True)
    assert f('1901-1902 гг., 1790-е гг.', name='Дом', want_years=(1760, 1840)) == (1794, True)
    # ambiguous: two undescribed phases
    assert f('1833-1834 гг.; арх. Г.А. Боссэ, 1884-1885 гг., арх. А.Р. Гешвенд', name='Дом Боссе') == (1885, False)
    # a monumental building keeps the first phase that names an architect (the later names are interiors)
    assert f('1819-1825 гг., 1895-1898 гг.', name='Михайловский дворец') == (1825, True)
    # a predecessor on the plot listed first: the known style or the storeys settle it
    assert f('1762-1768 гг.; 1839-1844 гг., арх. Штакеншнейдер', name='Мариинский дворец',
             want_years=(1841, 1905)) == (1844, True)
    assert f('1832 г., 1911-1913 гг.', name='Доходный дом', levels=7) == (1913, True)
    assert facade_phase(parse_phases('1838-1839 гг. (реставрация)')) == (None, False)


def test_osm_dates():
    assert parse_osm_date('1914') == (1914, True)
    assert parse_osm_date('1858-12-05') == (1858, True)
    assert parse_osm_date('1901..1904') == (1904, True)
    assert parse_osm_date('1902-1903') == (1903, True)
    assert parse_osm_date('~1730') == (1730, False)
    # a century is a constraint, never a year (fault 6 of sources.md 5.4: Bobrinsky Palace "C18" is of 1792-1796)
    assert parse_osm_date('C18') == (None, False)
    assert parse_osm_date('early C19') == (None, False)
    assert osm_date_constraint('C18') == (1700, 1799)
    assert osm_date_constraint('early C19') == (1800, 1840)
    assert osm_date_constraint('late C18;C19') == (1760, 1899)
    assert parse_osm_date('C18..;1836..1840') == (1836, False)        # a real year inside a mixed value still counts
    assert parse_osm_date('1860s') == (1865, False)
    assert parse_osm_date('before 1917') == (None, False)
    assert osm_date_constraint('before 1917') == (None, 1917)
    assert osm_date_constraint('after 1917') == (1918, None)
    assert parse_osm_date('') == (None, False)
