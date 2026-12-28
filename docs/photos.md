# Photo surfaces

Some surfaces of the real city cannot be drawn by code: a mosaic, a painted panel, a relief, an old door, a memorial
plaque. For these the game shows a real photograph, straightened and freed of its light, as the colour of a lit surface
(the fourth exception of `CLAUDE.md`, allowed by the owner on 2026-12-27). Everything else stays code.

## Rules

1. **Only a free licence that is written down**: public domain, CC0, CC BY or CC BY-SA, from Wikimedia Commons or the
   owner's own photographs. The packer refuses any other licence and any file whose sha256 is not the recorded one.
   Never a picture of a map service, never a photograph "found on the web".
2. **Only what code cannot draw**: mosaics, painted panels, reliefs, doors, plaques, old signs. Never the whole front of
   an ordinary house.
3. **Never in the first load of a city.** The atlas of a landmark is fetched when the player comes near it (setting
   «Дальность фотоповерхностей», 250 m on "high") and given back when he leaves; nothing of it is asked for before the
   start of the city is over. At most about 400 kB a landmark.
4. **Nothing pops and nothing breaks.** Until the picture is there and when the file cannot be had, the panel shows
   the coarse colours of the same picture, which are part of the model; the photograph fades in over them. With the
   setting «Фотоповерхности» off (it is off on "low") the model is built without its panels and shows what code
   draws there (its stand-in), as before there were photographs: nothing is fetched. The far level of a model (a
   panel is a few pixels there) never has panels either, so the far levels of a city, which are part of its start,
   do not depend on the photographs.
5. **The photograph gives the colour, the game gives the light.** Sun, shade, night, floodlight, fog, rain and snow
   fall on a photo surface as on any wall, so the light of the photograph is taken out when it is packed.
6. **Every source is named**: file, author, licence and page in `scripts/photos/sources.json`, in the table below and
   in `public/data/<city>/photos/index.json`; the authors are credited in the game's help («Управление»).
7. People are not copied from photographs: a panel shows a work of art or a piece of a building, not a passer-by.
8. **Share alike.** An atlas made from a CC BY-SA photograph is an adaptation of it and is offered under the same
   licence (CC BY-SA 4.0 for the files listed below), with the credit of the table. This concerns the files in
   `public/data/<city>/photos/` only.

## The chain

```
Wikimedia Commons ──> .cache/photos/<file>            raw, git-ignored, untrusted: checked by sha256, only read as a picture
scripts/photos/sources.json                           per panel: source, four corners, real size, shape, what it shows
        │  .venv/bin/python -I scripts/pack-photos.py [--city=spb] [--only=<landmark>] [--preview=<dir>] [--check]
        ▼
public/data/<city>/photos/<landmark>.webp             one atlas a landmark, alpha = the shape of each panel
public/data/<city>/photos/index.json                  rectangles, outlines, coarse colours, sources (docs/data-format.md)
        │
        ▼
src/world/landmark/kit/photo.js     g.photo('<panel>')   the panel in the model's one mesh (worker)
src/world/landmark/photos.js        PhotoIndex, PhotoAtlases: the index, the atlases by distance (main thread)
src/world/landmark/material.js      pattern `photo`: albedo from the atlas, sheen of a mosaic, glint of gold smalt
src/world/landmarks.js              `updatePhotos`: which landmark is near, settings, statistics
```

What the packer does to a panel, all in linear light (its header has the details; the geometry is
`scripts/photos/geometry.py`, tested by `tools/tests/test_photo_geometry.py`):

1. **straightens** it: the four `corners` of its bounding rectangle in the photograph become a rectangle of its real
   proportions (`metres`), at most 1024 px on the long side and never finer than the photograph;
2. **takes the light out, gently**: the smooth fall of brightness over the panel (a plane and a bowl fitted to the log
   luminance; half of it removed, never more than 1.25 times), a colour cast only where a patch known to be neutral is
   named, a shaded part only where its outline is drawn by hand. The picture keeps its own colours. Its brightest
   parts are held at an albedo of 0.78, since a photograph is exposed for the eye and a surface must not glow;
3. **cuts** it to its shape (`rect`, `arch`, `horseshoe`, `gable`, `keel`, `round`, `poly`): the mask is the alpha, and
   the colours run on past the edge so that no mip level brings a dark seam in;
4. **measures** it: the mean colour and a grid of at most 8 x 8 colours;
5. packs all panels of a landmark into one atlas (at most 2048 px a side, 8 px between panels) and steps the WebP
   quality down until the file is under 400 kB.

## How to add a panel, in five steps

1. **Find the photograph** on Wikimedia Commons: frontal, sharp, in even light, with a free licence written on its
   page. Download it into `.cache/photos/` (on this machine only with the shared queue script the coordinator names;
   one request at a time, and no other way after a refusal) and note its title, author, licence, page and sha256 as a
   new entry of `sources` in `scripts/photos/sources.json`.
2. **Measure the panel**: the four corners of its bounding rectangle in the pixels of that file (top left, top right,
   bottom right, bottom left) and its real size in metres. A size read off a photograph against something of known
   size is an estimate: say so in `note`.
3. **Describe it** under `cities.<city>.<landmark>.panels.<id>`: `source`, `corners`, `metres`, `shape`, `surface`
   (`mosaic`, `paint`, `relief`, `stone`, `wood`, `metal`), `shows`, and where needed `px`, `glint`, `light`.
4. **Pack**: `.venv/bin/python -I scripts/pack-photos.py --only=<landmark> --preview=.shots/<you>/atlas` and look at the
   preview: straight, cut right, no shadow left, colours as in the photograph. Add the row to the table below.
5. **Use it in the model**: `photos: true` in its `meta`, and where the panel is:

   ```js
   const p = g.photo('<id>', { x: 0, y: 1.5, z: 0.06 });   // middle, foot, plane; real size from the index
   if (!p) drawItByCode(g);                                 // no picture, the setting off, the far level: the stand-in
   else frameRound(p.outline);                              // [[x, y], ...] of the panel in the current frame
   ```

   Then look at it in the studio (`npm run lm -- <landmark> --lod=all`) and in the city by day and at night, and run
   `npx vitest run tests/landmark.photo.test.js`, which checks every panel of the index.

## Sources

| Landmark | Panel | Shows | Photograph (Wikimedia Commons) | Author | Licence | Real size, m |
|---|---|---|---|---|---|---|
| `savior-on-blood` | `west-crucifixion` | the mosaic Crucifixion in its carved frame on the west face of the bell tower, over the canal | [Cathedral Of The Resurrection. Mosaic Of The Crucifixion.jpg](https://commons.wikimedia.org/wiki/File:Cathedral_Of_The_Resurrection._Mosaic_Of_The_Crucifixion.jpg) | Александр Байдуков | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 3.6 x 4.1 [E] |
| `savior-on-blood` | `porch-nw-crucifixion` | the mosaic "Crucifixion" in the gable of the north porch, west face | [Mosaic panel Crucifixion of the North-Western tympanum.jpg](https://commons.wikimedia.org/wiki/File:Mosaic_panel_Crucifixion_of_the_North-Western_tympanum.jpg) | Александр Байдуков | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 3.05 x 2.8 [E] |
| `savior-on-blood` | `porch-sw-deposition` | the mosaic "Removal from the Cross" in the gable of the south porch, west face | [Mosaic panel Removal from the cross of the South-Western tympanum.jpg](https://commons.wikimedia.org/wiki/File:Mosaic_panel_Removal_from_the_cross_of_the_South-Western_tympanum.jpg) | Александр Байдуков | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 3.05 x 2.8 [E] |
| `savior-on-blood` | `porch-n-carrying` | the mosaic "Carrying of the Cross" in the gable of the north porch, north face (seen from the north-west, straightened) | [Northern and North-Western tympana of the porches.jpg](https://commons.wikimedia.org/wiki/File:Northern_and_North-Western_tympana_of_the_porches.jpg) | Александр Байдуков | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 3.05 x 2.8 [E] |
| `savior-on-blood` | `tower-n-deesis` | the gold-ground Deesis among the coats of arms on the north face of the bell tower (the same photograph; its foot is hidden by the cresting of the porch roof) | [Northern and North-Western tympana of the porches.jpg](https://commons.wikimedia.org/wiki/File:Northern_and_North-Western_tympana_of_the_porches.jpg) | Александр Байдуков | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 4.6 x 3.5 [E] |
| `savior-on-blood` | `porch-s-descent` | the mosaic "Descent into Hell" in the gable of the south porch, south face | [Cathedral Of The Resurrection. Mosaic panel of the pedimented kokoshnik of the southern facade.jpg](https://commons.wikimedia.org/wiki/File:Cathedral_Of_The_Resurrection._Mosaic_panel_of_the_pedimented_kokoshnik_of_the_southern_facade.jpg) | Александр Байдуков | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 3.05 x 2.8 [E] |
| `savior-on-blood` | `south-glory` | the mosaic "Christ in Glory" in the keel pediment of the south front (a small part of a general view, 245 px wide: reads from 30 m and more, soft close by) | [Auferstehungskirche (Sankt Petersburg).JPG](https://commons.wikimedia.org/wiki/File:Auferstehungskirche_(Sankt_Petersburg).JPG) | Je-str | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | 9.8 x 4.0 [E] |
| `kazan` | `north-portal` | the north doors behind the portico: the bronze copy of Ghiberti's Gates of Paradise in its carved stone portal with the cornice | [Main gates of Kazan Cathedral 01 by shakko.jpg](https://commons.wikimedia.org/wiki/File:Main_gates_of_Kazan_Cathedral_01_by_shakko.jpg) | Shakko | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 3.39 x 7.14 [E] |
| `kazan` | `moses` | the relief of the attic of the east passage of the colonnade, "Moses brings water out of the rock" (I. Martos, 1806); it is drawn by the model `kazan-colonnade-east`, which shares this atlas | [Kazan cathedral relief - Moses and miracle of the spring by I.Martos (1806) by shakko 02.jpg](https://commons.wikimedia.org/wiki/File:Kazan_cathedral_relief_-_Moses_and_miracle_of_the_spring_by_I.Martos_(1806)_by_shakko_02.jpg) | Shakko | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | 11.7 x 1.5 [E] |
| `kazan` | `shepherds` | the square relief "The Adoration of the Shepherds" (F. Gordeev) of the north front, over the niche left of the doors | [Kazan cathedral - Adoration of the shepherds.jpg](https://commons.wikimedia.org/wiki/File:Kazan_cathedral_-_Adoration_of_the_shepherds.jpg) | Shesmax | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | 2.4 x 2.4 [E] |
| `kazan` | `magi` | the square relief "The Adoration of the Magi" (F. Gordeev) of the north front, over the niche right of the doors | [Kazan cathedral - Adoration of the Magi - 2.jpg](https://commons.wikimedia.org/wiki/File:Kazan_cathedral_-_Adoration_of_the_Magi_-_2.jpg) | Shesmax | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | 2.4 x 2.4 [E] |
| `kazan` | `flight` | the square relief "The Flight into Egypt" (F. Gordeev) of the north front, over the niche of the west pier | [Kazan cathedral - Flight into Egypt 2.jpg](https://commons.wikimedia.org/wiki/File:Kazan_cathedral_-_Flight_into_Egypt_2.jpg) | Shesmax | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | 2.4 x 2.4 [E] |
| `singer` | `band-1`, `band-2`, `band-3` | the gold mosaic band with the red letters «КОМПАНІЯ ЗИНГЕРЪ» on the bowed parapet of the corner balcony, in three pieces (left, middle, right), each straightened by itself; the same three pieces are drawn on the straight parapets of the two risalit balconies, which carry the same band | [Надпись на Доме Зингер.jpg](https://commons.wikimedia.org/wiki/File:%D0%9D%D0%B0%D0%B4%D0%BF%D0%B8%D1%81%D1%8C_%D0%BD%D0%B0_%D0%94%D0%BE%D0%BC%D0%B5_%D0%97%D0%B8%D0%BD%D0%B3%D0%B5%D1%80.jpg) | Irenzya | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | 3 x 1.73 x 0.56 [E] |

The photographs of A. Baydukov were taken on 2020-10-10, the general view of Je-str on 2016-05-12; the changes made to
them are the ones of "The chain" above (straightened, light evened out, cut to shape, scaled, packed as WebP). The
sizes are estimates [E]: the Crucifixion was measured against the railing in front of it and the courses of the
granite; the tympana against the arch below them and, since 2026-12-27, against the whole porch in general views
(3.05 x 2.8 m, before 3.6 x 3.3); the Deesis against the squares of the coats of arms beside it; the pediment mosaic
against the height of the church (81 m).

Which scene is where was settled by these photographs: the Carrying of the Cross is on the north gable of the north
porch, the Descent into Hell on the south gable of the south porch.

Not found with a free licence, and therefore figures drawn by code (stand-ins): the mosaic of the north pediment
("The Resurrection"), the panel on the south face of the bell tower that answers the Deesis (its subject is not
verified), the icons in the kokoshniks of the bell tower, of the porches and over the side bays, the coats of arms of
the bell tower, the mosaic of the east gable.

**Kazan Cathedral** (wave p2, 2026-12-27). The photograph of the doors is of the 2010s, the attic relief of 2013,
the three reliefs of F. Gordeev of 2008-01-31. Those three were taken at night under the yellow floodlight of the
colonnade: no neutral patch could take that cast out, so the packer gives them the colour of the stone itself and
keeps only their light and dark (`light.tone`, new with these panels); the light of the lamps from below stays in
them and reads as relief. Two trolleybus wires crossed the attic relief: they are painted over from the rows above
and below (`light.heal`, also new). Sizes [E]: the doors were cast from the plaster moulds of Ghiberti's gates
(5.06 x 2.87 m without the frame), which gives the portal 3.4 x 7.1 m; the attic relief was measured against the
pilasters under it (1.3 m); the square reliefs are fitted to the niches under them, their true size is not known.
Which relief hangs over which niche is an estimate too (the order of the story, from the east).

Not found with a free licence, and therefore figures drawn by code (stand-ins): the relief of the west attic ("The
brazen serpent", I. Prokofiev), the fourth square relief of the north front ("The Annunciation"), the reliefs of
the attic of the body and over the doors and niches of the west and south fronts, the two bronze angels with a vase
over the north doors (kit figures).

**Singer House** (wave p2, 2026-12-28). The photograph of the band was taken on 2011-09-16 from the pavement, under
an overcast sky. The band follows the bow of the corner, so one rectangle cannot straighten it: it is cut into three
pieces at the thirds of its length and each piece has its own four corners; the model lays them along the bow again
(the corner) or side by side (the risalits). Three wires of the trolleybus cross the band: they are painted over
(`light.heal`); a short dark trace of one is left beside the last letter. Sizes [E]: the band is 5.2 m long on the
bow of radius 3.6 m and 0.56 m high (the letters stand about 0.4 m), measured against the courses of the granite.
The parapets of the risalits are narrower (3.7 m), so the same band is drawn smaller there.

Looked at and not packed: the corner door (a photograph of Ludushka, CC BY-SA 3.0: an oblique close view in sunset
light that holds only a part of the door; the door is drawn by code), and two photographs of Wolfgang Moroder (CC BY-SA
3.0: the bronze cartouche «ДОМ КНИГИ» over the entrance, and the figures of the tower): their author asks to be told
when they are used, so they wait for the owner's word; the cartouche and the figures are drawn by code.

## Numbers

| | |
|---|---|
| `savior-on-blood.webp` | 1275 x 1691 px, 397 kB (397 066 bytes), seven panels: the Crucifixion at 203 px a metre, the west tympana at 168, the outer tympana at 120 to 126, the Deesis at 97, the pediment mosaic at 25 (all the photograph holds) |
| `kazan.webp` | 1040 x 1459 px, 388 kB (388 240 bytes), five panels: the portal with the doors at 117 px a metre, the attic relief at 88, the three square reliefs at 187 |
| `singer.webp` | 434 x 453 px, 77 kB (77 022 bytes), three panels of the name band at 241 px a metre (all the photograph holds) |
| `index.json` | 15.8 kB (8.8 kB before the Kazan Cathedral, 13.5 kB before the Singer House), fetched once, after the start of the city |
| on the graphics card | 11.2 MB (Savior on the Blood), 7.9 MB (Kazan Cathedral) and 1.0 MB (Singer House) with mip levels (uncompressed RGBA), each only while the player is within the distance of the setting (kept to 1.2 times that distance, given back 4 s after) |
| draw calls | none added: a panel is part of the one mesh of its model; one more sampler in the landmark shader (13 of 16) |
| first load of the city | no file of `photos/`: neither the index nor an atlas is asked for until the engine has been idle for 6 s after the start, or 30 s after its first whole second of calm for a player who walks on at once (`tests/landmark.photo.system.test.js`). The code of the feature is about 14 kB minified |

## At run time

- Settings (Графика): «Фотоповерхности» `landmarks.photos` (off on "low"), «Дальность фотоповерхностей»
  `landmarks.photoDistance` (150 / 200 / 250 / 400 m by preset). Turning the first one off or on builds the near and
  mid levels of the models concerned once more (in a worker; the level on screen stays until the new one is ready).
- At the start of a city the near and mid levels are built without panels (the index is not there yet); when the
  engine has been idle for 6 s (or 30 s after its first second of calm, whichever comes first) the index is fetched once and those levels are built again with their panels.
- The file is fetched with low priority and decoded off the main thread (`createImageBitmap`); its upload is the only
  work a frame does for it. The engine counts as busy while it is on its way or fading in (0.6 s), so screenshots wait.
- A missing or damaged file leaves the coarse colours and is asked for again after 20 s, then 40 s, ... up to 10 min.
- `ctx.world.landmarks.stats().photos`: `{ atlases, bytes, loading, loaded, failed, freed }`;
  `ctx.world.landmarks.photoCredits()`: `{ authors, licences }` for the help.
- A mosaic (`surface: "mosaic"`) is shaded as glazed smalt: a broad sheen, and where the picture is golden (red over
  green over hardly any blue) half a metal whose tesserae, 14 mm apart, each tilt a little, so that the gold flashes as
  the player walks past. `glint` 0..1 sets how strongly; all of it is an estimate [E], tuned on the Savior on Blood.
