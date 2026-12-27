"""The hand-set volumes of the cities (`cities/<id>/volumes.json`): faults that the bake accepts without a word."""
import json
import re

import pytest

from vw.config import ROOT

FILES = sorted((ROOT / "cities").glob("*/volumes.json"))
HEX = re.compile(r"#[0-9a-f]{6}")
FIELDS = {"h", "mh", "rs", "rh", "lv", "nw", "k", "c", "rc", "drop", "church", "split", "add",
          "repaint", "domeRc", "parts"}
CHURCH = {"at", "az", "walls", "rs", "rh", "d", "drum", "dome", "cap", "rc", "domes", "off", "small", "smallDrum",
          "smallDome", "smallRc", "belfry"}


def entries(path):
    return json.loads(path.read_text(encoding="utf-8"))["volumes"].items()


@pytest.mark.parametrize("path", FILES, ids=lambda p: p.parent.name)
def test_fields_and_colours_are_known(path):
    for oid, o in entries(path):
        int(oid)
        assert not {k for k in o if not k.startswith("_")} - FIELDS, oid
        assert not set(o.get("church") or {}) - CHURCH, oid
        for v in (o, o.get("church") or {}, *o.get("add", ()), *o.get("split", ())):
            for key in ("c", "rc"):
                assert key not in v or HEX.fullmatch(v[key]), (oid, v[key])
        assert all(HEX.fullmatch(c) for c in (o.get("repaint") or {}).values()), oid
        assert o.get("parts") in (None, False, "measured"), oid


@pytest.mark.parametrize("path", FILES, ids=lambda p: p.parent.name)
def test_an_added_part_stands_on_the_ground_or_on_the_cornice(path):
    """A part that starts below the cornice of its building is taken for the volume of that ground: the body gets a
    hole under it, and the part hangs in the air (the dome of an apse 1 m too low did that)."""
    for oid, o in entries(path):
        if "h" not in o:
            continue
        cornice = o["h"] - (0 if o.get("rs") == "flat" else o.get("rh", 0))
        for a in o.get("add", ()):
            assert a.get("mh", 0) == 0 or a["mh"] >= cornice - 0.3, (oid, a)
