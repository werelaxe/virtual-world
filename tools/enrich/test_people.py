"""Tests of the architect field (fault 9 of docs/style/sources.md 5.4). Run: .venv/bin/python -I -m pytest tools/enrich -q"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vwe_people import NameIndex, from_full_name, norm_initials, norm_list, people_in_prose  # noqa: E402


def roles(text):
    return [(p.sur, p.role, p.case) for p in people_in_prose(text)]


def test_roles_sculptors_engineers_restorers_are_not_architects():
    # Wawelberg bank: the two sculptors were listed as architects
    assert roles('арх. М.М. Перетяткович, ск-ры Л.А. Дитрих, В.В. Козлов') == [
        ('Перетяткович', 'arch', 'nom'), ('Дитрих', 'other', 'nom'), ('Козлов', 'other', 'nom')]
    assert roles('инж. М.П. Гвоздецкий')[0][1] == 'other'                     # Moika 12
    assert roles('реставратор И.Н. Бенуа')[0][1] == 'other'                   # Kikin Hall
    assert roles('воен. инж. А.Б. Иванов')[0][1] == 'other'
    assert roles('худ. П.К. Ваулин')[0][1] == 'other'                         # B. Morskaya 35: the ceramicist
    # civil engineers and architect-technicians did design houses
    assert roles('гражд. инж. В.В. Николя')[0][1] == 'arch'
    assert roles('инж.-арх. А.Б. Иванов')[0][1] == 'arch'
    assert roles('арх.-худ. Л.Н. Бенуа')[0][1] == 'arch'


def test_oblique_cases_and_role_carry_over():
    r = roles('арх. С.А. Бржозовский совместно с арх. С.И. Минашем и инж. п.с. Н.С. Островским')
    assert r == [('Бржозовский', 'arch', 'nom'), ('Минашем', 'arch', 'ins'), ('Островским', 'other', 'ins')]
    r = roles('1908-1910 гг., арх. Б.И. Гиршович при участии арх. М.С. Лялевича, ск. В.В. Кузнецов')
    assert r == [('Гиршович', 'arch', 'nom'), ('Лялевича', 'arch', 'gen'), ('Кузнецов', 'other', 'nom')]


def test_a_person_the_building_is_named_after_is_not_its_author():
    r = roles('арх. Н.А. Виташевский (сиротский приют им. М.Г. Петрова)')
    assert r == [('Виташевский', 'arch', 'nom'), ('Петрова', 'other', 'gen')]


def test_nominative_from_the_lists():
    ix = NameIndex()
    for t in ('арх. М.С. Лялевич', 'арх. С.И. Минаш', 'арх. А.Д. Захаров', 'арх. Э.И. Фольрат', 'арх. А.И. фон Гоген'):
        ix.add_text(t)
    got = [ix.nominative(p) for t in ('при участии арх. М.С. Лялевича', 'совместно с арх. С.И. Минашем',
                                      'по проекту арх. А.Д. Захарова', 'совместно с арх. Э.И. Фольратом',
                                      'при участии арх. А.И. фон Гогена')
           for p in people_in_prose(t)]
    assert got == ['М. С. Лялевич', 'С. И. Минаш', 'А. Д. Захаров', 'Э. И. Фольрат', 'А. И. фон Гоген']
    # indeclinable surnames stay as they are
    ix.add_text('арх. Л.Н. Бенуа')
    assert [ix.nominative(p) for p in people_in_prose('при участии арх. Л.Н. Бенуа')] == ['Л. Н. Бенуа']
    # a surname never seen in the nominative falls back to the most likely ending
    assert [ix.nominative(p) for p in people_in_prose('при участии арх. Н.С. Островского')] == ['Н. С. Островский']


def test_one_format():
    assert norm_initials('А.Д.') == 'А. Д.'
    assert norm_initials('Ф.-Б.') == 'Ф.-Б.'
    assert norm_initials('Альб.Н.') == 'Альб. Н.'
    assert from_full_name('Мариан Станиславович Лялевич') == 'М. С. Лялевич'        # Mertens house, OSM tag
    assert from_full_name('Лидваль Фёдор Иванович') == 'Ф. И. Лидваль'
    assert from_full_name('Карл Иванович Росси') == 'К. И. Росси'
    assert from_full_name('Ф.И. Лидваль') == 'Ф. И. Лидваль'
    assert from_full_name('Лидваль Ф.И.') == 'Ф. И. Лидваль'
    assert from_full_name('Жан-Франсуа Тома де Томон') == 'Ж.-Ф. Тома де Томон'
    assert from_full_name('Tchoban Voss Architekten') == 'Tchoban Voss Architekten'   # unknown shapes unchanged
    assert norm_list(['Карл Иванович Росси', 'К.И. Росси', 'И.И. Шарлемань 1-й']) == 'К. И. Росси; И. И. Шарлемань 1-й'
    # an OSM tag that mixes ';' and ',' between names
    assert norm_list(['А. Н. Померанцев', 'И. С. Китнер, В. Ф. Свиньин']) == 'А. Н. Померанцев; И. С. Китнер; В. Ф. Свиньин'
    assert norm_list(['Тацки, Христиан Христианович']) == 'Х. Х. Тацки'
