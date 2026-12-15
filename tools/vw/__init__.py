"""Virtual World data pipeline: OpenStreetMap extract -> baked city chunks.

One module per concern; `tools/build_city.py` runs the stages listed in `vw.stages`.
The baked format is specified in docs/data-format.md.
"""

FORMAT = 1
