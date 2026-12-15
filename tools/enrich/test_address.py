"""Tests of the address normaliser. Run: .venv/bin/python -I -m pytest tools/enrich -q"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vwe_address import (House, house_tier, parse_address_line, parse_gisgkh_address,  # noqa: E402
                         parse_house, street_key)


def test_street_key_same_street_three_spellings():
    assert street_key('улица Марата') == street_key('ул Марата') == street_key('Марата ул.') == 'ul:марата'
    assert street_key('Невский проспект') == street_key('пр-кт Невский') == 'pr:невский'
    assert street_key('набережная реки Фонтанки') == street_key('наб Реки Фонтанки') \
        == street_key('набережная р. Фонтанки') == street_key('наб. реки Фонтанки') == 'nab:фонтанки'
    assert street_key('набережная канала Грибоедова') == street_key('наб Канала Грибоедова') \
        == street_key('наб. кан. Грибоедова')
    assert street_key('набережная Обводного канала') == street_key('наб Обводного канала')


def test_street_key_ordinals_and_islands():
    assert street_key('5-я линия В.О.') == street_key('линия 5-я В.О.') \
        == street_key('5-я линия Васильевского острова') == 'lin:5 во'
    assert street_key('Большой проспект П.С.') == street_key('пр-кт Большой П.С.') \
        == street_key('Большой проспект Петроградской стороны')
    assert street_key('Большой проспект П.С.') != street_key('Большой проспект В.О.')
    assert street_key('13-я Красноармейская улица') == street_key('ул 13-я Красноармейская')
    assert street_key('улица Академика Лебедева') == street_key('ул. Ак. Лебедева')
    assert street_key('переулок Гривцова') != street_key('улица Гривцова')
    assert street_key('Шишмарёвский переулок') == street_key('пер Шишмаревский')


def test_parse_house_osm_forms():
    assert parse_house('12') == House(12)
    assert parse_house('12 литБ') == House(12, lit=frozenset('Б'))
    assert parse_house('12 к3') == House(12, k='3')
    assert parse_house('12 к3 литБ') == House(12, k='3', lit=frozenset('Б'))
    assert parse_house('70/33') == House(70, frac=33)
    assert parse_house('7-9') == House(7, n2=9)
    assert parse_house('7-9-11') == House(7, n2=11)
    assert parse_house('1/23') == House(1, frac=23)
    assert parse_house('3А') == House(3, letter='А')
    assert parse_house('3A') == House(3, letter='А')                 # Latin A
    assert parse_house('5 с2') == House(5, s='2')
    assert parse_house('5 к1 с2') == House(5, k='1', s='2')
    assert parse_house('14А литБ') == House(14, letter='А', lit=frozenset('Б'))
    assert parse_house('литБ') is None


def test_parse_house_register_forms():
    assert parse_house('д. 70/33, литер А') == House(70, frac=33, lit=frozenset('А'))
    assert parse_house('д. 12, к. 3, литер Б') == House(12, k='3', lit=frozenset('Б'))
    assert parse_house('д. 8, стр. 3') == House(8, s='3')
    assert parse_house('д. 5, к. 2, стр. 1') == House(5, k='2', s='1')
    assert parse_house('1-3 литера Р') == House(1, n2=3, lit=frozenset('Р'))
    assert parse_house('9 корпус 2 литера Л') == House(9, k='2', lit=frozenset('Л'))
    assert parse_house('2 литеры А, Б, В') == House(2, lit=frozenset('АБВ'))
    assert parse_house('183Б') == House(183, letter='Б')


def test_house_tier():
    assert house_tier(parse_house('д. 14, литер А'), parse_house('14')) == 1       # bare number == литера А
    assert house_tier(parse_house('д. 14, литер А'), parse_house('14 литА')) == 1
    assert house_tier(parse_house('д. 14, литер Б'), parse_house('14 литБ')) == 1
    assert house_tier(parse_house('д. 14, литер Б'), parse_house('14')) == 2
    assert house_tier(parse_house('14'), parse_house('14 литВ')) == 2
    assert house_tier(parse_house('д. 14, литер А'), parse_house('14 к2')) == 0    # another corpus
    assert house_tier(parse_house('д. 14, литер А'), parse_house('14А')) == 0      # 14А is another house
    assert house_tier(parse_house('д. 70/33, литер А'), parse_house('70')) == 1
    assert house_tier(parse_house('7-9'), parse_house('9')) == 1
    assert house_tier(parse_house('7-11'), parse_house('9')) == 1
    assert house_tier(parse_house('7-11'), parse_house('8')) == 0                  # other side of the street
    assert house_tier(parse_house('15'), parse_house('16')) == 0


def test_parse_address_line():
    a = parse_address_line('Невский проспект, 1 / Адмиралтейский проспект, 4')
    assert [(s, h.n1) for s, h in a] == [('pr:невский', 1), ('pr:адмиралтейский', 4)]
    a = parse_address_line('Невский проспект, 3, 3Б')
    assert [(s, h.base()) for s, h in a] == [('pr:невский', '3'), ('pr:невский', '3Б')]
    a = parse_address_line('Большая Морская улица, 38, набережная р. Мойки, 83')
    assert [(s, h.n1) for s, h in a] == [('ul:большая морская', 38), ('nab:мойки', 83)]
    a = parse_address_line('Потёмкинская улица, 2 литеры А, Б, В')
    assert len(a) == 1 and a[0][1].lit == frozenset('АБВ')
    a = parse_address_line('Кирочная улица, 8 литера И (Фурштатская улица, 7-9)')
    assert [(s, h.n1) for s, h in a] == [('ul:кирочная', 8), ('ul:фурштатская', 7)]
    assert a[0][1].lit == frozenset('И') and a[1][1].n2 == 9
    a = parse_address_line('улица Восстания, 25 / Солдатский переулок. 2')
    assert [(s, h.n1) for s, h in a] == [('ul:восстания', 25), ('per:солдатский', 2)]
    a = parse_address_line('4-я линия Васильевского острова, 5 / Большой проспект Васильевского острова, 15')
    assert [(s, h.n1) for s, h in a] == [('lin:4 во', 5), ('pr:большой во', 15)]
    a = parse_address_line('набережная Обводного канала, 9 корпус 2 литера Л (во дворе комплекса)')
    assert a == [('nab:канала обводного', House(9, k='2', lit=frozenset('Л')))]
    a = parse_address_line('191014, Санкт-Петербург, улица Маяковского, д.15')
    assert [(s, h.n1) for s, h in a] == [('ul:маяковского', 15)]
    a = parse_address_line('г. Санкт-Петербург, Лермонтовский пр., 52')
    assert [(s, h.n1) for s, h in a] == [('pr:лермонтовский', 52)]
    a = parse_address_line('Большой Сампсониевский проспект, 27, Лесной проспект, 20, корпуса 1-15')
    assert [(s, h.n1, h.any_k) for s, h in a] == [('pr:большой сампсониевский', 27, False), ('pr:лесной', 20, True)]
    assert parse_address_line('Невский проспект') == []


def test_parse_gisgkh_address():
    loc, key, h = parse_gisgkh_address('г Санкт-Петербург, ул Тамбовская, д. 70/33, литер А')
    assert loc == [] and key == 'ul:тамбовская' and h == House(70, frac=33, lit=frozenset('А'))
    loc, key, h = parse_gisgkh_address('г Санкт-Петербург, линия 5-я В.О., д. 12, к. 3, литер Б')
    assert key == 'lin:5 во' and h == House(12, k='3', lit=frozenset('Б'))
    loc, key, h = parse_gisgkh_address('г Санкт-Петербург, п Шушары, тер Славянка, ул Галицкая, д. 6, к. 6, литер А')
    assert loc == ['п Шушары', 'тер Славянка'] and key == 'ul:галицкая'
    assert parse_gisgkh_address('г Санкт-Петербург') is None
