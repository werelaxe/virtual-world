# Photo textures

The grain of asphalt, stone, plaster and brick seen from 0.5 to 25 m comes from photographs (allowed by the owner on
2026-12-25, `CLAUDE.md`). Only two libraries may be used, both publish everything under **CC0 1.0** (public domain, no
attribution required): [ambientCG](https://docs.ambientcg.com/license/) and [Poly Haven](https://polyhaven.com/license).

| Layer | Used for | Asset | Library, author | Licence | Side, m |
|---|---|---|---|---|---|
| `asphalt` | roadway, painted lines, wheel tracks | https://ambientcg.com/view?id=Asphalt023S | ambientCG (Lennart Demes) | CC0 1.0 | 1.25 |
| `asphaltFine` | cast asphalt of pavements and yards, repairs, concrete pavers and slabs | https://ambientcg.com/view?id=Asphalt020S | ambientCG (Lennart Demes) | CC0 1.0 | 1.85 |
| `graniteGrey` | slabs, setts, kerbs, steps | colour https://ambientcg.com/view?id=Granite002B, relief https://polyhaven.com/a/granite_tile_03 | ambientCG (Lennart Demes); Poly Haven, Charlotte Baglioni | CC0 1.0 | 0.70 |
| `graniteRed` | pink slabs, the light strips of Palace Square, red granite of plinths | https://polyhaven.com/a/granite_tile_03 | Poly Haven, Charlotte Baglioni | CC0 1.0 | 0.54 |
| `limestone` | old flags of the canals, Pudost stone and limestone plinths | colour https://polyhaven.com/a/sandstone_blocks_08, relief https://polyhaven.com/a/beige_wall_002 | Poly Haven, Rob Tuytel; Dimitrios Savva, Rico Cilliers | CC0 1.0 | 0.70 |
| `plaster` | smooth painted plaster | https://polyhaven.com/a/painted_plaster_wall | Poly Haven, Amal Kumar | CC0 1.0 | 1.20 |
| `plasterRough` | rough, weathered plaster | https://polyhaven.com/a/white_plaster_02 | Poly Haven, Rob Tuytel | CC0 1.0 | 1.00 |
| `brick` | brick walls, joints included (a course of 76 mm) | https://ambientcg.com/view?id=Bricks085 | ambientCG (Lennart Demes) | CC0 1.0 | 2.20 |

The sizes of `graniteGrey` and `brick` are ours (the library gives none, or the course of our brick is meant); the
sha256 of every source picture is in `public/data/textures/index.json`.

## Making the pack

`.venv/bin/python -I scripts/pack-textures.py` downloads what is missing into `.cache/textures/` (never committed),
takes the low-frequency light and colour out, makes cut pieces seamless, brings the mean to 1 and writes
`public/data/textures/` (6.3 MB; at most 9 MB). Its header describes the files. To change a layer edit `LAYERS` there;
names, order and metres are repeated in `src/render/phototex.js`, sources in this table (`tests/phototex.test.js` compares).

## At run time

`src/render/phototex.js`: one array texture of 12 layers (8 x relative colour + roughness, 4 x slopes of two materials),
1024 px and 67 MB on high and ultra, 512 px and 17 MB on medium, nothing on low. Its header shows how a material uses it.
