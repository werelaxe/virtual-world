"""The ordered list of pipeline stages. Add a stage by appending (name, description, function) here.

Every stage function has the signature `fn(city: City, cache: Cache, log) -> Any`, reads what it needs from
the build cache and writes its own cache layers / tile layer (see `vw.tiles`). `chunks` then merges every
`layer_*.json.gz` it finds, so a new stage only has to write a tile layer to end up in the baked chunks.
"""
from __future__ import annotations

from . import bridges, buildings, chunks, far, features, ground, manifest, nav, overview, streets, synth, water

STAGES = [
    ("water", "water polygons with kind and name (cache: water, piers)", water.run),
    ("streets", "carriageway widths between the mapped pavements, parking rows (cache: streets)", streets.run),
    ("bridges", "bridge decks, axes and profiles (cache: bridges)", bridges.run),
    ("ground", "roadway, land, water and area overlays per tile (cache: roadway, water_final, layer_ground)", ground.run),
    ("buildings", "buildings and parts: heights, roofs, carved passages, wall flags (cache: buildings_resolved, "
                  "passages_info, layer_buildings)", buildings.run),
    ("features", "ways, rails, barriers, props, pois (cache: layer_features)", features.run),
    ("synth", "synthesised props: trees in green areas, street and park lamps (cache: layer_synth)", synth.run),
    ("far", "simplified building volumes for the skyline: public/data/<id>/far.vwz", far.run),
    ("nav", "navigation graphs and transit routes: public/data/<id>/nav.vwz", nav.run),
    ("overview", "top-down picture of the ground: public/data/<id>/overview.png", overview.run),
    ("chunks", "merge all tile layers into public/data/<id>/chunks/*.vwz", chunks.run),
    ("manifest", "write public/data/<id>/manifest.json", manifest.run),
]
STAGE_NAMES = ["extract"] + [s[0] for s in STAGES]
