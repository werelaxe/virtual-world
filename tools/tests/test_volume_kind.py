"""The kind that sizes a building's volume: an untyped building with amenity=toilets is a one-storey pavilion."""
from vw.buildings import _volume_kind
from vw.heights import read_tags, resolve_volume

STYLE = {"levelHeight": {"historic": 3.9, "modern": 2.9, "default": 3.3},
         "defaultLevels": {"yes": 4, "apartments": 5, "garage": 1, "church": 4},
         "defaultRoof": {"historic": "hipped", "modern": "flat"}, "historicMaxLevels": 7}


def test_volume_kind_follows_the_amenity_only_for_untyped_buildings():
    assert _volume_kind({"k": "yes", "tags": {"building": "yes", "amenity": "toilets"}}) == "toilets"
    assert _volume_kind({"k": "yes", "tags": {"building": "yes"}}) == "yes"
    assert _volume_kind({"k": "yes", "tags": {"building": "yes", "amenity": "cafe"}}) == "yes"
    assert _volume_kind({"k": "apartments", "tags": {"building": "apartments", "amenity": "toilets"}}) == "apartments"


def test_untagged_public_toilet_on_senate_square_is_one_storey():
    # way 684995898: building=yes, amenity=toilets, 188 m2, no height or levels: it rose to 18.5 m as an untyped house
    tags = {"building": "yes", "amenity": "toilets"}
    b = {"k": "yes", "tags": tags}
    args = dict(depth=12.0, area=188.0, compact=True, oid=684995898, is_part=False)
    vol = resolve_volume(read_tags(tags), _volume_kind(b), "historic", STYLE, **args)
    assert vol["lv"] == 1
    assert vol["h"] < 5.0
    house = resolve_volume(read_tags(tags), "yes", "historic", STYLE, **args)
    assert house["lv"] >= 3


def test_tagged_levels_still_win():
    tags = {"building": "yes", "amenity": "toilets", "building:levels": "2"}
    vol = resolve_volume(read_tags(tags), _volume_kind({"k": "yes", "tags": tags}), "historic", STYLE,
                         depth=12.0, area=188.0, compact=True, oid=1, is_part=False)
    assert vol["lv"] == 2
