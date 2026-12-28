# Landmark models: authoring guide

Hand-built models of the famous buildings and monuments of the city, drawn in place of the generic OSM
volumes. You write one JavaScript file per landmark; the system (`src/world/landmarks.js`) finds it, hides the
OSM building under it, builds it in a worker at three levels of detail, lights it at night and gives it
collision. The reference model is `src/cities/spb/landmarks/alexander-column.js`; the catalogue of every kit
element is `src/world/landmark/demo/kit-demo.js`. Read both before you start.

Before modelling, read `docs/style/README.md` §2 (what a landmark builder reads), your dossier in
`docs/style/landmarks.md` and life.md §10.2 (floodlighting). Sourced numbers there are not to be changed.

**The rule about the kit.** If you need an element the kit does not have, write it in your own model folder
(`src/cities/<city>/landmarks/<id>/...`) or, if several of your models share it, in
`src/world/landmark/ext/<your task>/...`. Never edit the files of `src/world/landmark/` (kit, material, system)
beyond a small, obvious bug fix, and say so in your report. Other people build on the same kit at the same time.

## 1. The module contract

`src/cities/<city>/landmarks/<id>.js`, `id` exactly as in `manifest.landmarks` / `landmarks-info.json`
(`isaac`, `winter-palace`, ...). Optional helpers go in a folder of the same name next to it
(`src/cities/spb/landmarks/winter-palace/facade.js`) and are imported relatively. A model file and its helpers
are pure: no DOM, no three.js, no `Math.random()`; they run in a worker (and in node for the tests).

```js
export const meta = {
  id: 'alexander-column',            // = the file name
  name: 'Александровская колонна',
  replaces: [-2000648],              // OSM building ids (relations negative): the building AND all its parts go
  at: { e: 2.585, n: 1.475 },        // anchor: planar metres (east, north of the city origin) or { lat, lon }
  facing: 323.5,                     // compass azimuth (0 = N, 90 = E) of local +z = the main front
  ground: 'curb',                    // local y = 0 is: 'curb' (0.15, default), 'road' (0) or a number (world y)
  radius: 24,                        // metres round the anchor that hold the model (for distances and culling)
  height: 47.6,                      // metres
  clear: [                           // optional: street furniture inside circles the model draws itself
    { x: 0, z: 0, r: 14, barriers: true, props: false },   // local centre, radius; barriers: all kinds
    { r: 17, props: ['lamp'] },                              // props: true (all) or a list of prop kinds
    { x: 0, z: -16, r: 9, props: false, walls: true },       // walls: the neighbour's blind party walls become fronts (§6)
  ],
  basin: [[[-14, -2], [14, -2], [14, 12], [-14, 12]]],      // optional: water where the map has land (basin.js, §11.4)
  flood: { color: '#FFF1DC', strength: 1.15 },              // optional night floodlight (life.md §10.2)
  vanes: [{ kind: 'star', x: 0, y: 69, z: 0, span: 3.75 }], // optional: what the wind turns (src/world/vanes.js): a ruby star (y = centre) or `{ kind: 'flag', x, y, z, w, h }` (y = foot)
  studio: { detail: [0, 42.6, 0, 9, 28, 4] },               // optional close-up: target x, y, z, distance, az, el
};

export function build(k, env) {      // k = the kit, env = see below; return the Geo you drew into
  const g = k.geo(env);
  g.mat(k.M.granitePolished);
  g.cyl({ r: 1.8, h: 25 });
  return g;
}

export function collision(c, env) {} // optional, see §8
```

The built site does not load the models at startup. `vite build` runs them (scripts/landmark-start.mjs) and writes the
start table: every `meta` and outline file, the far level and the collision of all models in one file (startFormat.js).
The code of a model comes when its near or mid level is first wanted. For you this means: `meta` is plain data; a model
that looks different on some days of the year at its far level names those days in `meta.seasons` (the far level in the
table is built once a season); nothing in the far level may depend on `quality`. `tests/landmark.start.test.js` checks
all three. The development server has no table: there every module is loaded at startup, so keep it light.
A statue sculpted for this project comes as baked files; its module exports one more function, `sculpts`, and its
`meta` two distances, `nearTo` and `midTo`. See §11. A model that names no `midTo` shows its far level from 50 of its
heights on (plus its radius), where it is some 13 pixels tall: give low and long things (a railing, a group of garden
statues) a true `height`, and a `midTo` of their own if their detail reads from further away. A railing may also name
`farTo` (metres to its centre, like the other two): beyond it nothing of the model is drawn, so it costs no draw call
where it is a few pixels tall (`mikhailovsky-garden-railing.js`: near to 120 m, mid to 260 m, gone past 450 m). A long
railing is cut into models whose spheres lie on it (two halves there), so that the level goes by the railing in view.

`env`: `{ lod: 'near'|'mid'|'far', quality, seed, meta, frame, outline(osmId?), curbHeight, waterLevel, studio }`.
`quality` is the tessellation factor of the settings (0.5 low .. 1 high .. 1.4 ultra): `g.seg()` applies it for
you. `seed` is a stable hash of the id for anything random (`k.mix`, `hash32` from `core/rng.js`).

Model space: **metres, +x right, +y up, +z towards a viewer standing in front of the main front**; triangles
counter-clockwise seen from outside. Every creature and every element faces +z.

## 2. Anchoring a model on the real footprint

1. Put `replaces` and a first guess of `at` (from `manifest.landmarks`, or `tools/dump_area.py`), `facing`.
2. `npm run lm -- <id> --outline` writes `src/cities/<city>/landmarks/<id>.osm.json` (the footprints and heights
   of the building and of its parts, from the baked chunks) and prints the outline **in your local frame**:
   oriented box (centre, size, `rotY`), the edges with their length and the compass direction they face, and
   every part with its heights and box. Commit the `.osm.json` with your model (it is also how the system knows
   the part ids it hides).
3. Move `at` onto the centre you want (often the box centre) and set `facing` to the azimuth of the edge of
   the main front; run `--outline` again: the box should now be centred and square to the axes.
4. In `build`, `env.outline()` (or `env.outline(osmId)`) returns the same outline:
   `{ id, h, mh, ring, holes, box: { cx, cz, w, d, deg, corners }, bounds, edges: [{ a, b, len, deg, normal, mid,
   azimuth }], parts: [...] }`. `ring` is in kit order (left to right seen from outside), so
   `g.facade({ path: o.ring, closed: true, ... })` follows the real walls; an edge's `deg` is the `rotY` of a
   frame whose x runs along the wall and whose z points out: `g.push().at(e.a[0], 0, e.a[1]).rotY(e.deg)`.

Helpers on the kit: `k.offsetPath(path, closed, d)`, `k.planLine(from, to, risalits)`, `k.rectPath(w, d, x, z)`.
`frame.js` exports `toLocal(frame, e, n)`, `toWorld`, `worldToLocal`, `azimuthOf`, `orientedBox`.

## 3. The kit

`k` holds every function below both as `k.box(g, o)` and as a method `g.box(o)`, plus `k.M` (palette),
`k.mat`, `k.KIND`, `k.PATTERN`, `k.hex`, `k.mix`, `k.tint`, `k.withPattern`, `k.ORDERS`, `k.POSES`,
`k.HORSE_POSES`, `k.profiles`, `k.entasis`, `k.eachSegment`, `k.archPoints`, `k.openingOutline`,
`k.domeProfile`, `k.kokoshnikOutline`. All sizes are metres, all angles degrees. `y` is the foot of a thing
unless the entry says "centre". Read the JSDoc in `kit/*.js` for every option; this is the map.

### 3.1 `Geo` (kit/geo.js): drawing state

- Transform stack: `push()`, `pop()`, `with(fn)`, `at(x, y, z)`, `rotY(deg)` (positive turns +z towards +x),
  `rotX(deg)` (tips +y towards +z), `rotZ(deg)`, `scale(sx, sy, sz)` (non-uniform keeps normals right),
  `mirrorX()`, `mirrorZ()`, `aim(dx, dy, dz)` (+y along a direction), `point(x, y, z)`, `local(p)`.
- Material (current until changed, saved by `push`): `mat(m)` (missing fields keep their value),
  `ao(v)` ambient occlusion 0..1, `flood(v)` floodlight weight (1 normal, 2 the brightest thing on the square,
  0 never lit), `litAux(p)` (glass lit at night with probability `p`).
- Level of detail: `g.near / g.mid / g.far` booleans, `g.lod`, `seg(near, mid?, far?, min=3)` segment counts,
  `withLod('mid', fn)` builds `fn` at a coarser level (statues on a roof nobody climbs). Never raises detail.
- Primitives: `vert`, `tri`, `quad(a, b, c, d, uv?)`, `face(pts, { holes, concave, uv })` (any planar polygon).
- Repeats: `const p = g.part((p) => { ... })` draws once, `g.put(p, x, y, z, ry, s)` / `g.stamp(p)` copies
  (windows inside get fresh lit seeds per copy). Use parts for anything drawn more than a dozen times.
- `g.tris` triangles so far; `g.bounds()`.

### 3.2 Materials (mats.js)

A material is data written into the vertices; one shader draws them all (material.js), so a whole model is
one draw call. `k.M`: `plaster(hex)`, `trim`, `yellow`, `rustic(hex, course)`, `ashlar(hex, course)`,
`stone(hex)`, `granitePolished` `#8E4A45`, `graniteRed` `#A0685E`, `granitePink`, `granitePinkBlocks`,
`graniteGrey`, `graniteGreyRough`, `pudost`, `limestone`, `marble`, `marbleOf(hex)`, `brick`, `brickOf(hex)`,
`bronze` `#3B3A33`, `copperDark`, `patina`, `iron`, `roof(hex)`, `roofGrey`, `roofGreen`, `roofRed`,
`statueMarble`, `statueBronze` (statues, §3.7),
`metal(hex)`, `gold` (mirrors sun and sky; floodlit 1.6x), `goldRibs(n)`, `glass`, `lamp` (glows when the street
lamps are on), `glazed(hex)`, `wood(hex)`, `flat(hex)`. Your dossier's hex wins: `M.plaster('#9CC4B4')`.

Make your own: `k.mat(kind, hex, { pattern, param, flood, ao })`. `KIND`: plaster, stone, polished, porous,
marble, bronze, patina, roof, gold, glass, iron, lamp, glazed, wood, brick, flat. `PATTERN` (fine relief drawn
by the shader, fades out with distance so it never shimmers): `flutes` (param = number, round a lathe),
`rustic` (course cm), `ashlar` (course cm; 200 + course: rough blocks, dark open joints, stones of differing tone), `brick` (course mm / 2; 200 + that: wide raked joints), `seams` (spacing cm), `scales` (size cm),
`ribs` (number, round a lathe), `coffers` (size dm), `planks` (width cm), `dentils` (pitch cm), `windows`
(far level, written by `facade`), `photo` (a photograph, written by `g.photo`, §3.9). `k.withPattern(M.plaster('#E8D08C'), 'rustic', 50)`.

### 3.3 Solids (kit/solids.js)

| call | what |
|---|---|
| `box({ w, h, d, x, y, z, open })` | `open`: face letters to leave out: `f` +z, `k` −z, `l`, `r`, `t`, `b` |
| `wedge({ w, h, d, apex, hip, open })` | roof-like prism, ridge along x |
| `prism({ pts: [[x, z]], holes, y0, y1 \| h, top, bottom, sides, smooth })` | plan polygon extruded up |
| `extrude({ pts: [[x, y]], holes, z0, z1 \| depth })` | front-view polygon extruded towards +z |
| `lathe({ profile: [[r, y]], segments, sides, sweep, start, lobes, lobeDepth, twist, paint, capTop, capBottom, x, y, z })` | anything round; `sides: 4` with `r = a·√2` gives square mouldings |
| `cyl({ r, r2, h, segments, sides, caps })`, `ball({ r \| rx, ry, rz, x, y(centre), z })` | |
| `capsule(g, a, b, ra, rb)`, `torus({ R, r, y(centre), half, lobes })`, `tube({ path: [[x, y, z]], r \| radii, closed })` | |
| `sweep({ path: [[x, z]], profile: [[out, up]], closed, y })` | moulding along a plan path (left to right seen from outside) |
| `sweepV({ path: [[x, y]], profile: [[fwd, out]], z })` | moulding in the facade plane (surrounds, raking cornices) |
| `loft({ rings, closed, smooth, capStart, capEnd })` | skin over rings |
| `stairs({ w, n, rise, run, x, y, z })` → `{ top, depth }` | a flight climbing towards −z |
| `stylobate({ w, d, n, rise, run, sides: 'fklr' })` → `{ w, d, y, x, z }` | stepped platform |
| `arch({ w, rise, thick, depth })`, `archPoints(w, rise, n)`, `openingOutline`, `wallOpenings({ w, h, holes, depth, x0, y0, z })` | walls with real holes |
| `vault({ w, rise, z0, z1, y })`, `niche({ w, h, depth, x, y, z })` | |
| `profiles.cornice(h, p)`, `corniceSimple`, `band`, `plinth`, `round`, `architrave` | sections for `sweep` |

### 3.4 Orders (kit/orders.js)

`column({ order, h, d, fluted, taper, mat, capMat, baseMat, base, plinth, rot })` with `order` one of
`tuscan doric greekDoric ionic corinthian composite` (entasis always; Corinthian near has two rows of leaves
and volutes) → `{ d, h, top, abacus }`. `pilaster({ w, proj, half })` on a wall plane.
`entablature({ path | w, closed, y, h, order, proj, depth, dentils, modillions, triglyphs, mat })`.
`pediment({ w, rise, x, y, z, recess, depth, roofMat, type: 'triangle'|'segment' })` → `{ apex, tympanum }`.
`colonnade({ path | w, closed, n | spacing, order, h, d, y, entablature, skip })`: a straight row, or curved
along a longer path: `k.arcPath({ r, n, from, to, x, z })` gives a circle or an arc (degrees from +z towards +x,
listed the right way round), e.g. a drum peristyle `colonnade({ path: k.arcPath({ r: 14, n: 48 }), closed: true,
n: 24, order: 'corinthian', h: 14 })`, or a semicircular colonnade with `from: -90, to: 90`.
`portico({ x, y, z, w, n, depth, order, h, steps, sideColumns, pilasters, entablature, pediment, attic })`.
`arcade({ w, h, n, pier, openH, head, depth, archivolt, imposts, keystones, through })`.
`balustrade({ path | w, closed, y, h, spacing, pedestals, thick })` → `{ posts }` (stand vases on them).

### 3.5 Facades, windows, doors (kit/facade.js, kit/openings.js)

`facade({ path, closed, y, bay, margin, plinth, storeys: [{ h, mat, window, belt }], order | orders, cornice,
parapet, each, segments, trimMat })` composes a whole front: equal bays per straight run, real holes with
windows near, flat windows mid, shader windows far. Returns `{ top, wallTop, levels, segments, posts }`.
`window({ w, h, head, reveal, frame, bars, lit, surround, sill, pediment, keystone, apron, x, y(sill), z })`,
`door({ w, h, head, leaves, panels, transom, x, y, z })`, `oculus({ r, x, y, z })`. `wall({ path, h, y })`,
`roof({ path, y, h, run, inset })`. Glass lights up at night by itself (`lit` = probability).

### 3.6 Domes, spires, Russian forms (kit/domes.js)

`dome({ type: 'hemisphere'|'pointed'|'onion'|'helmet'|'baroque', r, h, bulge, sides, lobes, twist, paint, ribs, top, mat })`
→ `{ top, topR }` (absolute y). `drum({ r, h, n, window, pilasters, columns, cornice, base })` → `{ top }`.
`lantern({ r, h, n, dome, finial, finialH })`. `spire({ r, h, sides, rTop, ball, finial, finialH, bands })`.
`finial(g, 'cross'|'ball'|'angel'|'ship'|'eagle'|'star'|'pike'|fn, { h })`. `cross({ h, type: 'latin'|'orthodox'|'greek'|'trefoil', ball })`.
`tentRoof({ r, h, sides, dormers, finial })`, `kokoshnik({ w, h, x, y, z, type })`, `kokoshnikRing({ r, n, h, rows })`.

### 3.7 Sculpture (kit/sculpture.js)

**Figures.** `figure({ h, pose, detail, female, child, build, dress, robe, overfold, mantle, cloak, armor, coat,
sleeves, face, hair, beard, moustache, headdress, halo, wings, holdR, holdL, support, seat, plinth, seed, finish })`
→ `{ handR, handL, head, top }`. The full option list is the JSDoc of `figure` (kit/figure/api.js; `figure`, `bust`
and `wings` in kit/sculpture.js only delegate to it). The code is in kit/figure/: `api.js` what the kit calls and
the poses, `index.js` the assembly of a figure, `body.js` the skeleton, builds, torso, limbs, hands, feet and
headdresses, `head.js` the carved face, `hair.js` hair, wigs and beards, `drapery.js` the fold system (gown, mantle,
cloak, coat), `garments.js` the wardrobe (`GARMENTS`) and its parts (overfold, cuirass, collar, lapels, cuffs, jabot,
epaulettes), `attributes.js` what the hands hold, `mesh.js` the lofting helpers. Look at `npm run lm -- sculpture-demo`:
a catalogue of calls (a row of figures of different sex, age, dress and pose, among them the statues built to
be compared with photographs: `ABUNDANCE`, `FLORA`, `SATURN`, `APOLLO_BUST`, `MARSHAL`; a back row, a row of
every attribute and headdress, eight heads at colossal size).

```js
// a baroque garden marble: the wet gown shows the legs, a swag of mantle flies on the left, a full horn
g.figure({ h: 1.95, female: true, pose: 'abundance', detail: 'high', face: 'baroque', hair: { style: 'knot', locks: 2 },
  robe: { kind: 'long', cling: 1, deep: 1.25 }, mantle: { wrap: 'swag', over: 'L', fly: 1, cling: 1, folds: 14 },
  sleeves: false, sandals: true, headdress: 'feathers', holdR: 'cornucopia', seed: 3 });
// a bronze emperor of the 18th century, his own profile
g.figure({ h: 3.2, pose: 'command', detail: 'high', dress: 'cuirass', cloak: { style: 'ermine' }, hair: 'curls',
  headdress: 'wreath', face: { type: 'portrait', noseHook: 0.5, jawSq: 0.7, chin: 1.2, cheeks: 0.5 }, holdL: 'sceptre' });
// a fabulist of the 1850s, seated; a general of 1812
g.figure({ h: 2.6, pose: 'seated', seat: 'rock', detail: 'high', dress: 'frock', build: 'stout', face: 'mature', hair: 'short', holdL: { type: 'book', open: true } });
g.figure({ h: 3, detail: 'high', dress: 'greatcoat', face: 'mature', hair: 'balding', beard: 'sideburns', holdR: 'scroll' });
```

- Where the arms, the neck and bare legs grow out of the trunk the skins are joined by `kit/figure/fuse.js`: the vertices
  near the seam move onto the smooth union of the two surfaces and share its normals, so that the shoulder is one flesh
  and not an egg stuck to a box. No triangle is added; mid and far are left alone.
- Body: an eight-head canon with muscles (pectorals, the arch of the ribs, the abdomen, the blades and the
  groove of the spine; deltoid, biceps, forearm; thigh, knee cap, calf, ankle bones), collar bones, hands whose
  fingers close on what they hold (`handR` / `handL`: `'open' | 'hold' | 'fist' | 'point' | 'breast' | 'flat' |
  'up'`), feet with five toes, sandals with straps (`sandals`), shoes or `boots`. `female`, `child` (a putto), and
  `build`: `'normal' | 'heroic' | 'slender' | 'youth' | 'full' | 'stout' | 'old'` or the numbers of `BUILDS`
  (body.js): `{ type: 'stout', belly: 0.6, limb: 1.2 }`.
- Pose: a name from `k.POSES` — `stand contrapposto allegory abundance handOnBreast holdHip holdChest raiseArm
  leanColumn seated striding pointUp blessing orant atlas stride victory trumpet ride command sit drive` — or
  `{ base, armR: [raise, out, elbow] | { to, pole, hand }, legR: [forward, knee, out], lean, twist, bow, look, tilt,
  contra, hips, shoulders, weight }`. Weight on one leg follows from the knees: the straight leg carries it, its
  hip rises and swings out, the shoulders answer, the head comes back over the foot. `tilt` inclines the head to
  the figure's left shoulder. A seated figure keeps its hips at standing height: its feet hang 0.205 h above the
  origin, so sink it by that much to stand them on the plinth (a long gown then meets the ground at the toes);
  `seat: true | 'block' | 'rock' | { type, w, d }` puts a block or a rough rock under it.
- Face (`face`: a name or `{ type, ...numbers }`; head.js `FACE`): `'classical'` (the default: the straight Greek
  profile), `'baroque'` (round, heavy lids, a small full mouth: the garden marbles), `'youth'`, `'mature'`,
  `'old'` (sunken cheeks, furrows), `'matron'`, `'child'`, `'portrait'` (a natural nose, drilled pupils). A
  portrait head takes the sitter's numbers over a type: `noseHook`, `noseProj`, `noseTip`, `noseW`, `brow`,
  `forehead`, `chin`, `cleft`, `jawSq`, `jawW`, `doubleChin`, `jowls`, `cheeks`, `cheekbone`, `nasolabial`, `lips`,
  `mouthW`, `smile`, `eyeOpen`, `eyeDepth`, `lid`, `bags`, `wrinkles` (1 = the classical value, or 0 where the
  classical face has none: see `FACE` and `faceShape` in head.js). A woman's face is softer by itself. The head is carved in full at
  `'medium'` and `'high'`; at `'low'` it is a head with brow, nose and chin, enough for an attic.
- Hair (`hair`: a name or `{ style, locks }`; hair.js `HAIR`): men `'short' | 'curls' | 'balding' | 'queue'`,
  women `'parted' | 'bun' | 'knot'` (an antique knot high on the back of the head) `| 'topknot' | 'roll' | 'locks' |
  'long'`, wigs `'wig'` (rows of side curls and a queue with a bow) and `'allonge'` (full-bottomed, to the
  shoulders), `'bald'`. `locks: 2` lets curls fall on the shoulders. `beard`: `true | 'short' | 'long' | 'forked'
  | 'full' | 'goatee' | 'sideburns'`; `moustache: true`. All of it is carved masses of locks over the skull, not
  a cap.
- Clothes. `dress` names a whole garment (garments.js `GARMENTS`), any option beside it overrides a part:
  `'nude' | 'chiton' | 'tunic' | 'peplos' (overfold, bare arms) | 'wet' | 'himation' | 'philosopher' (a mantle on
  the bare body) | 'hipMantle' (Venus, a river god) | 'toga' | 'chlamys' | 'cuirass' (muscle cuirass, pteryges,
  tunic, sandals) | 'frock' | 'uniform' (standing collar, epaulettes, boots) | 'justaucorps' (the 18th century:
  full skirts, big cuffs, jabot, breeches, buckled shoes) | 'greatcoat' (a uniform with a cape on the shoulders) |
  'ermine' (a robe of state with an ermine cape) | 'cassock' | 'exomis' (a short tunic clasped on one shoulder)
  | 'slipped' (a chiton off one shoulder)`.
- Folds. `robe: { kind: 'long' | 'short', bare, cling, deep, folds, lean, blow, hem, seed }`: `bare: 'R' | 'L'`
  slips the gown off that shoulder (shoulder, arm and breast bare, the turned edge slanting across the chest
  from a clasp on the other shoulder: Flora, Venus, an Amazon, Vulcan in his exomis), `cling` 0..1 pulls the
  cloth to the body (it lies taut on the knee, thigh and breast that push it out and gathers in tubes between:
  wet drapery), `deep` scales the depth of the valleys (1; 1.3 is baroque), `folds` their number (14), `lean` how
  far the crests hang over the valleys (0.75), `blow: { a, w, amount }` blows the hem out. `mantle: true | 'L' | 'R'
  | { over, wrap, vol, hem, folds, deep, pull, cling, twist, fly, arm, armTo, cascade }`: `wrap` is `'diagonal'` (a
  himation: over one shoulder, across to the other hip), `'toga'`, `'hips'` or `'swag'` (slung low across the hips,
  the hem slanting and flying on the `over` side), or an object of its own (`sash()` in `summer-garden/specs.js`: the hip
  cloth of a half-nude statue; its `off: true` keeps the cloth clear of a bare bent thigh); `fly` 0..1 blows the free end out, `arm: 'L' | 'R'` lays the
  end over that forearm, `twist` winds the folds round the body, `pull` 0..1.6 makes the swags of a diagonal
  mantle run down from the shoulder to the far hip instead of sagging evenly (a general's cloak: `pull: 1.3`). `cloak: true | { style: 'back' | 'chlamys' |
  'cape' | 'ermine' | 'shoulder', to, fur, side, fly }` (`'shoulder'`: the end of a mantle thrown over one shoulder
  and upper arm, falling to the hip; with `mantle: { wrap: 'swag' }` the baroque mantle that leaves the breast
  free; it covers a forearm that is folded back against the body, the hand coming out in front). A cloak that
  hangs free of the body is drawn with its inside (surfaces show from one side only), and so is a full mantle
  (`vol` above 1.1) or one over a coat. A mantle is worn over a coat as over a gown: `dress: 'uniform', mantle:
  { wrap: 'diagonal', over: 'L', hem: 0.1, vol: 1.25 }, cloak: { style: 'back', to: 0.1 }` is a general wound in
  his cloak. `overfold: true | { to, deep }` (a peplos), `armor: 'cuirass'`, `coat: { cut:
  'frock' | 'uniform' | 'justaucorps', collar, cuffs, len, open }`, `fur`, `epaulettes`, `sash: 'R' | 'L'`, `star`,
  `sleeves: false`. `seed` varies every fold.
- Headdress: `'diadem' | 'wreath'` (laurel leaves in pairs) `| 'feathers'` (ostrich plumes) `| 'helmet' | 'crown' |
  'veil' | 'cap'`; `halo`, `wings`.
- Attributes (`holdR` / `holdL`, a name or `{ type, h, open, up, ground, ... }`): cross, staff, spear, banner,
  trident, sword, shield, club, torch, trumpet, wreath, flowers, garland, cornucopia (a ribbed horn with apples, a
  pear, grapes over the lip, flowers, ears of wheat and vine leaves; `rise: 0.13` cradles it low by the hip), branch, palm, scroll, book, mirror, scales,
  sceptre, globe, lyre, mask, vessel, urn, jug, amphora, serpent (coiled in the hand, or `on: 'staff'`), sickle,
  sheaf, lionskin (the mask with its mane, the paws and the tail hanging), owl, eagle (`wings: 'closed'` folds
  them, `ground: true` sets it at the feet), putto (a child beside the figure reaching for its hand; `{ type:
  'putto', h, at: [x, y, z], rot: [x, y, z], pose, figure }` carries it: `rot` turns it about its feet at `at`,
  degrees, `pose` is the child's own, `figure` its options). A lowered sword rests its point on the ground.
  `support: 'stump' | 'column'`, `seat: true | 'block' | 'rock'`.
- Make statues differ: subject, sex, age (`face`, `build`, `beard`), pose, dress and its fold numbers, hair,
  headdress, attributes and `seed` per statue. `dress` alone gives one garment to everybody: nine women in one hip
  wrap are nine calls with the same `mantle`.
- `bust({ h, socle, female, face, hair, beard, moustache, headdress, build, drape, clothed, epaulettes, sash,
  star, stumps, look, bow, tilt, detail })`: a bust on a round socle with the same carved head, the arms cut off
  under the round of the shoulders (`stumps: false`: the bare chest block). `drape: true` is a mantle over the
  left shoulder and across the chest (two rolls of twisted pleats); `clothed: true` a gown, `'coat'` a coat with
  lapels and a cravat, `'uniform'` a standing collar, with `epaulettes`, `sash`, `star`.
- Where the cloth lies. Gown sleeves grow out of the bodice over a round shoulder; mantles, cloaks and the
  ends over a shoulder rest on the body as it is (shoulder, upper arm, a folded forearm), so they follow every
  pose; `clothRoll` (drapery.js) is the rolled edge alone, for a model that lays its own cloth.

**Detail and budget.** Triangles near / mid / far of one figure:

| `detail` | nude | gown | gown, mantle, horn | coat | bust with a mantle |
|---|---|---|---|---|---|
| `'low'` (the default) | 830 / 400 / 36 | 700 / 310 / 36 | 910 / 390 / 36 | 950 / 430 / 36 | 580 / 250 / 76 |
| `'medium'` | 4 000 | 4 900–5 150 | 7 800 | 5 500 | 3 800 |
| `'high'` (or `'full'`) | 10 700 / 830 / 36 | 13 800–14 400 / 700 / 36 | 20 700 / 910 / 36 | 12 400 / 950 / 36 | 9 600 / 470 / 76 |

The low step is what it was before the carving (a silhouette for attics, roofs, chariots and reliefs); the mid
level of a high figure is the low figure and far is a 36-triangle silhouette, so a garden of ninety statues costs
its carving only where the walker stands (the twelve Summer Garden groups: 47–160 thousand near each, 75 thousand
mid and 5 700 far all together; before the carving 37–131 thousand near, 71 thousand mid). Of a high figure the
head is about 3 950, the hair 1 650–4 250, a gown 5 000, a mantle 3 000–5 400, the end of a mantle over a shoulder
3 200, a full horn 2 500, the feet 900–1 300. The richest statue of the catalogue (Abundance of the Summer
Garden: gown, swag, shoulder end, horn, feathers) is 26 400 / 980 / 36; a general in a cloak 22 000. A busy model
stays under the 300 000 near cap only with about 15 high figures, so: `'high'` for the statues people walk up to
(a monument, a garden statue), `'medium'` for figures a storey up (5 100–6 500 each),
`'low'` for everything above that.

**Materials.** `M.statueMarble` (warm white Carrara) and `M.statueBronze` (dark green-brown patina). The figure
adds its own finish to the current material: cavity darkening in the folds, the eyes and under the chin, faint
grey weathering on marble, worn highlights on bronze (`finish: false` turns it off). Figures in `M.marble` or
`M.bronze` (older landmarks) keep their base colour and get the same finish.

**The horse** (kit/horse/: `anatomy.js` the proportions and builds, `rig.js` the skeleton and the poses, `body.js`
`head.js` `hair.js` `tack.js` the carving, `api.js` what the kit calls). One horse for the whole city: `g.horse`,
`g.rider`, the chariot teams, `fineHorse` (ext/isaac-admiralty) and `klodtHorse` (ext/nevsky/sculpt.js) all draw
it. Look at `npm run lm -- horse-demo`: builds, poses, tack, levels and riders in two rows.

```js
const K = g.horse({ h: 3.2, build: 'parade', pose: 'pesade', detail: 'high', tail: 'ground', tack: { bridle: true, cloth: 'skin' } });
const R = g.rider({ h: 3.2, pose: 'walk', detail: 'high', tack: true, rider: { detail: 'high', robe: 'coat', pose: 'ride' } });
```

- The horse stands on the origin facing +z, `h` metres at the withers (a living horse 1.6; a monument 2.5–4.5).
  One smooth skin: barrel, withers, back, croup, shoulder, forearm, knee, cannon, fetlock, pastern and hoof; stifle,
  gaskin, hock; a head with cheek, nostrils, lips, eyes under their arches and two ears; mane, forelock and tail.
- `build`: `'parade'` (the default; Falconet, Rastrelli, the chariot teams), `'light'` (a dry thoroughbred: Klodt),
  `'cob'` (massive, short-legged, feathered: Trubetskoy), or numbers over one of them: `{ base: 'light', neckThick:
  1.3, crest: 0.03, quarters: 1.1, muscle: 1.7 }` is a Klodt stallion. The numbers (`legs bone hoof barrel belly chest
  quarters neckLen neckThick crest head nose muscle feather arch tailSet`) are explained at `BUILDS` in anatomy.js.
- `pose`: `'square' | 'stand' | 'brace' | 'walk' | 'trot' | 'prance' | 'levade' | 'pesade' | 'rear'`, or an object
  over a `base`: `pitch` (degrees, nose up), `drop` (the body sunk onto bent hocks, in h), legs, `neck` (raised),
  `arch` (crest rounded, poll brought over), `head` (the face from the vertical: 40 at rest, 0 on the bit), `turn`
  (+ to the horse's left), `tilt`, `mouth` (degrees: 8 champing, 16–24 a rearing horse), `ears` (1 pricked … −1 laid
  back), `flare`. `mouth ears earL earR flare turn` may also stand beside the pose as options of the horse.
- Legs: a free foreleg is `[forearm, cannon, pastern]`, a free hind leg `[thigh, gaskin, cannon, pastern]`, degrees
  from the plumb line (+ forward, `null` = as it falls). A standing leg is `{ z, y, tilt, toe, support }`: where the
  sole is along the horse in h (0.345 in front and −0.38 behind when square); the body sinks until every standing
  hoof reaches. `{ z: 0.45, y: 0.12, support: true }` stands on a rock 0.12 h high. The old two-number legs
  (`HORSE_POSES`) still read: a leg whose old hoof touched the ground stands, the others keep their angles.
- Rearing: `'levade'` (33°), `'pesade'` (36°, hocks deeply bent, hooves under the body: Falconet) and `'rear'` (44°,
  forelegs striking out: Klodt). The hocks bend only when the hind hooves are given as standing legs well under the
  body; the old two-number hind legs keep them nearly straight.
- `mane: 'fall' | 'fly' | 'short' | false | { style, side, len }`, `forelock: false`, `tail: 'hang' | 'stream' |
  'ground' | 'dock' | false | { style, lift, swing, len, to }`. A `'ground'` tail sweeps down behind the hind hooves
  and lies on the ground (`to: [x, y, z]` in metres says where): the third support of a rearing bronze.
- `tack: true` (bridle, cloth, girth) | `'bridle cloth saddle girth breast shoes'` | `{ bridle: true | { reins:
  'neck' | false | [x, y, z] | [[left], [right]] }, cloth: 'cloth' | 'shabrack' | 'skin' | { kind, from, to, drop },
  saddle, girth, breast, shoes }`. Reins end on the neck, at a point (a groom's or rider's fist) or nowhere.
  `reins(g, K, to)` from kit/horse/api.js draws them later, when the hand is known only after the figure is drawn.
- Returns key points in the caller's frame, metres: `seat` (= `saddle`), `seatWidth`, `withers`, `croup`,
  `tailRoot`, `chest`, `shoulders` [L, R], `girth` { top, bottom, left, right }, `poll` (= `head`), `forehead`,
  `nose`, `mouth`, `chin`, `throat`, `bit` [L, R], `eyes`, `headDir` / `headUp` / `headSide`, `backDir`, `up`,
  `hoof` { FL, FR, HL, HR: { sole, fetlock, toe, planted } }, `tail` { root, end }, `pitch`, `h`, and functions
  `body(x, y, z)` (a point given in the standing horse's own h units, carried into the pose: for harness, a hand on
  the neck, a cloth), `surface(u, a)`, `headPoint(l, d, x)`, `section(z)`.
- `rider({ ...horse options, rider: { figure options }, reins: 'L' | 'R' | 'neck' | false })` seats a figure on the
  back: the thighs round the barrel, the feet at the girth, the rein hand holding the reins if the horse is bridled.
  Returns `{ horse: <key points>, rider: { handR, handL, head, top } }`.
- Levels and budget, triangles near / mid / far: `detail: 'low'` (the default) 1 014 / 414 / 60; `'medium'` about
  2 700 / 414 / 60; `'high'` (or `'full'`) about 7 700 / 1 014 / 60. Full tack adds 360, 780 and 1 900. A rider with
  a figure of the same detail: 1 840 / 800 / 96, 7 600 / 800 / 96 and 20 100–24 800 / 1 840–2 230 / 96. `'high'`
  for a monument people walk up to, `'medium'` on a pedestal above head height, `'low'` for attics and chariots.

**The beasts** (kit/beast/). `lion`, `sphinx`, `griffin` and `eagle` in kit/sculpture.js delegate to kit/beast/api.js
(the full option lists are the JSDoc there); `seatedLion`, `wing`, `sphinx` and `body` of ext/south-west/beasts.js
delegate to the same code. The modules: `cat.js` the skeleton and the body of the big cat (trunk with shoulders,
ribs and haunches, legs, paws with toes and claws, tail with its tuft), `head.js` the carved face (three faces:
`'classical'`, `'lioness'`, `'archaic'`), `mane.js` (full in tiers of locks, short, fringe, curls), `wing.js` (rows
of feathers), `sphinx.js` (the bust, the headcloth, the crowns, the beard), `eagle.js`, `mesh.js` (lofts),
`index.js` (assembly), `api.js`. Look at `npm run lm -- beast-demo`.

- Every beast stands on the origin of the current frame, faces +z and takes the current material. **+x is the
  beast's left.** `ball: true | 'R' | 1` puts the ball under the forepaw at +x, `'L' | -1` at −x; `turn` turns the
  head towards +x; `tail: ±1` is the side the tail lies to. A mirrored pair is two calls with opposite signs.
- `lion({ h | total, pose: 'stand' | 'sit' | 'lie', ball, orb, turn, bow, lean, open, mane: true | 'short' | 'fringe'
  | 'curls' | false, volume, comb, curl, face, girth, brawn, headSize, paws: 'crossed', tail, seed, detail })` →
  `{ head, crown, mouth, nose, chin, withers, back, chest, ball, u }`. `h` is the height of the withers of the
  standing beast, `total` the height to the crown of the head in the pose (stand 1.3 h, sit 1.5 h, lie 1.05 h).
  Hang a chain or a cable from `mouth` and stand a lamp on `crown`.
- `sphinx({ l, crown: true | 'tiara', style: 'empire', dress, beard: true | 'broken', plain, tail, detail })` →
  `{ crown, head, top, chest, u }`. Without `style` it is the pharaoh of the University Embankment.
- `griffin({ h | total, wingMat, wing, splay, sweep, wingWide, wingLong, ...lion options })` → the lion's key
  points and `wingTips`.
- `eagle({ h, heads: 1 | 2 | 3, crown, spread, raise, wings: 'half', sweep, on: 'globe' | 'wreath', relief, regalia, look, detail })` →
  `{ top, head, span, tips }`.
- Levels and budget, triangles near / mid / far. Lion `'low'` 1 900–2 200, `'medium'` (the default from 0.6 m)
  6 700–7 000, `'high'` 27 000–27 600 near (with curls 3 100, 10 500 and 20 600); 1 000–1 200 mid and 48 far
  whatever the detail. Pharaoh sphinx 2 600, 7 100 and 15 800 near, 1 650 mid, 60 far; the Empire sphinx the same
  within 200. Winged lion 2 500, 8 500 and 18 800 near, 1 090 mid, 72 far. Imperial eagle with crowns `'tiny'`
  (the default under 0.45 m) 218, `'low'` 1 050, `'medium'` (the default from 1.4 m) 2 900, `'high'` 4 800 near, 218 mid, a box far.
  `'high'` only where a walker comes within a few metres (a bridge pedestal, a pier); `'medium'` on a gate or a
  porch; a beast on a roof or an obelisk takes the default. The mid level does not depend on `detail`: every
  model within two kilometres is drawn at it, so it is kept the same and cheap.
- The face, the teeth, the lids, the strands of the locks and the claws exist at `'high'` only; at `'medium'` the
  mane is fewer, bigger, plain locks; at `'low'` and at the mid level the mane is its rippled sleeve.
- Materials and night. Bronze and cast-iron beasts take a `KIND.patina` material like the other monument bronzes
  (the `bronze` kind shines like glazed pottery on a smooth flank). A floodlight weight belongs in the material
  (`k.mat(kind, hex, { flood })` or `{ ...k.M.granitePink, aux }`): `g.mat` sets the weight, so a `g.flood` before it
  does nothing. Pale pedestals want about half the weight of the statue or they burn white; stone, paint and
  cast iron are washed evenly at night (no modelling), so keep them low (0.2–0.6). A carved beast of granite takes
  `param: 1` on `KIND.stone` or `KIND.polished` (no pattern): the lamps then model it like marble. Old or coarse granite
  is `KIND.stone` with `param: 3`: matt, crystals and black flecks (`param: 2` is a rough boulder: its lattice lies along the
  axes and shows as squares on a flat face or a pedestal). `KIND.polished` on a carved figure looks
  like chocolate in the sun (the CPU viewers do not show that: look at it once in `npm run lm`).
- Several beasts in one model (a bridge, a pair at a porch): `meta.flood = { …, axes: true }`, `const from = g.nv` before
  each beast and `ownLight(g, from)` from `kit/beast/light.js` after it. Without it the lamps of §5 stand round the
  middle of the model and light the backs of beasts that look at each other. Every part in marble, bronze, patina or
  gold needs the call then, lamp columns and plinths included.
- Beasts on a bridge: Bank and Lion Bridge use the pedestals the bridges layer sets at the ends of the deck
  (`ctx.world.bridges.anchors(kind)`). Where the real corners are elsewhere the model builds them itself, wings, quay wall and
  collision included, on the baked outline of the deck and at the height `bridgeDeckHeight` (`core/geo.js`) gives; put the
  name of the bridge into `OWN_CORNERS` of `src/world/embankments/rules.js` then, so that the quay railing runs into your
  stone without a pedestal of its own (`egyptian-bridge.js`).
- **The famous beasts are carved offline.** The kit's beasts are lofts: right for an attic or a gate, but a walker
  who stands a metre from the lions of Lion Bridge sees that nothing in them grows out of anything. Those are pressed
  in "clay" (`scripts/beasts/`, never shipped: `clay.js` signed distances melted into each other and skinned,
  `body.js` muscles and paws, `face.js` / `human.js` heads, `locks.js` a mane of hundreds of separate
  locks, `griffin.js`, `sphinx.js`, `quay.js` what each wears) after photographs, one recipe each in `recipes.js`, and baked by
  `node scripts/pack-beasts.mjs <name>` (three to fifteen minutes) into `src/cities/spb/landmarks/beasts/` as sculpts
  (section 11): `<name>.near|lite|mid.vws`, `<name>.far.js`, and `keys.js` with the key points (`mouth`, `mouthSide`,
  `nose`, `chin`, `brow`, `crown`, `u`, for the griffin the `globe` of its lamp) in the frame of the beast: origin on
  the ground, +z where the body looks, +x its left. A gilded part is a file of its own (`<name>-gold`), so that it can take its
  own material. A model draws them with `drawSculpt` and keeps a kit beast at `detail: 'medium'` as the stand-in. A
  stance measured on a photograph is a table of its own (`stand.js`, named by `seat`), and so is what makes one mane
  differ from the next: `lockSize`, `lockLong`, `curl`, `wave`, `core: 'short'` and `edge` (how far the mane reaches
  down the back, the flank and the breast) are in the header of `locks.js`. A
  mirrored twin is `g.push().scale(-1, 1, 1)` round the same call. To change a beast, change its recipe and bake
  again: the same recipe gives the same bytes. Look at a baked level or a clay before baking with any viewer of
  `.vws`; keep reliefs wider than the triangles of the near level (about 25 mm): barbs of feathers and sharp steps
  finer than that come out torn. A mane of cast iron is flatter than one of marble: `dense` (more roots), `oval` and `faceTop` (how
  close it closes round the face), `fringe` (rows of small curls along the belly), `trim` and `elbow` (where it stops on bare skin); the
  curls of the fringe have a random stream of their own, so changing them does not move the mane. On a big face the grid itself is too coarse for lids and lips: `faceCell` and `dense` in
  the recipe skin the head finer, `human.bold` cuts its lines broader, `human.duct` fills the inner corner of the eye, `human.greek`
  runs the nose into the forehead, `human.full` rounds the cheeks, `human.skullTop` lowers the crown under a flat cap. Paws of granite have
  shallow furrows (`cleft` below 1) or lie closed (`web`). To cut a beast after a photograph, fit its camera first
  (the corners of a plate or a slab of known size, then points seen on both sides of the figure: they must meet), read the
  tables of the pose off the picture and lay the clay over it from the same camera: the first guess by eye had the head of
  the Egyptian Bridge sphinx 0.2 m too high, and with one camera alone its hood stayed a third too narrow until four more pictures were
  fitted with it. A wide flat strip (a head-cloth) is one long piece (`n: 1, smoothPts: false`): cut short, it swells at every joint.
  A stiff cloth is a solid of its own, `C.field(lo, hi, f)` with `f` its signed distance, its outline from tables over the height (`HOOD` in
  `sphinx.js`); run the tables on well inside what it melts into, or the blend ends in a step. Low steps on a wide even skin want triangles of
  their own: `regions` in the recipe (boxes in units of the beast; they take what the head leaves). Where two photographs show the same statue from two
  sides, measure before carving: the sphinx of Amenhotep III had its eyes 0.3 m too high while it was carved by eye.
  `hollow(C, S)` in a recipe cuts into body and legs before the paws are laid down (the flank of that sphinx); set `flow: true`
  for a new beast, or the relief of the trunk steps 3 mm at every joint (the older recipes keep the step, so that they bake
  to the same bytes; checked on `bank-bridge` and `quay-lion`).
  The mid level takes over at about 50 m, where a lion is thirty to seventy pixels tall: 1000 triangles are plenty, and the mid
  levels of all models within two kilometres are drawn together (`landmark.system.test` caps the sum). Mid and far are one
  budget for the whole beast: leave `face.mid` and `face.far` at 0. A head that keeps triangles of its own there takes them from
  the body, and the simplifier folds the legs into a tent (`tests/landmark.beasts.test.js` compares the sections).
- A model of carved beasts names its own distances, `nearTo` and `midTo` in `meta` (45–130 m and 260–620 m, by the size of the beasts;
  where near and mid look alike on a screen of 1080 lines). A pair before a palace is a model of its own for that reason
  (`mikhailovsky-lions.js`, the stair under it in `russian-museum.js`). A long row is two models with one builder and one sculpt of
  12 500 triangles (`bezborodko-lions.js`, `bezborodko-lions-east.js`, `beasts/lionFence.js`: 29 lions on 84 m), so that only the half
  the walker stands at is drawn finely. A beast whose legs are not a pair, or whose head looks square to its body, is pressed by a
  function of its own with the pieces of the kit (`scripts/beasts/laval.js`). What makes the outline of a mid level (the rail of a terrace, gilded
  rosettes) stays in it, in fewer triangles, or the change is seen.
- `src/cities/spb/landmarks/beasts/plinths.js`: what Rossi's cast-iron lions stand on, for the two palaces that have them
  (`castPlinth` with the mark of the foundry, `scrollConsole`).
- `kit/beast/plinth.js`: `reliefBand` (a four-sided moulding of any profile with a relief on its faces) and
  `xumizuo` (the waisted lotus plinth of a Chinese guardian lion); both return nothing but geometry and the height.

**The five equestrian monuments** (the Bronze Horseman on the Thunder Stone, Nicholas I with the four virtues, Peter I at the
Mikhailovsky Castle, Alexander Nevsky, Alexander III in the court of the Marble Palace) are portraits of one original each.
They are modelled in clay by **`scripts/equestrian/`** and baked: the browser only loads the `.vws` files of
`src/cities/<id>/landmarks/<monument>/sculpts/` (section 11). Nothing in `src/` sculpts clay; sculpting them near the player
took 3 to 6 seconds of the shared worker each. The kit horse and rider stay the choice for a chariot team or a small group,
and they stand in here until a file has arrived.
- One file per group, its header says what makes the original unlike any other: `groups/falconet.js`, `groups/thunder-stone.js`,
  `groups/klodt-nicholas.js`, `groups/virtues.js` with `seated.js`, `groups/rastrelli-peter.js`, `groups/nevsky.js`,
  `groups/trubetskoy.js`. Each exports `cast` (the cell in metres, `stretch`, `lift` of the plate), `model(C, params)`, the
  masses of clay with the balls `fine` that are cast in half the cell (faces, hands, bridles), and `trim(g, state)`, the hair,
  straps, cloth and mail laid on as closed meshes. The caster melts every one of them into the clay: one skin, no gaps.
- Look at one: `node scripts/equestrian/bake.mjs falconet --cell=0.014 --png=<file>.png --views=left,front,30/5` (`--zoom=x,y,z,span`
  for a close view, `--keep=` and `--from=` to look again without casting). Bake it: `--out=<file>.vws`, then
  `node scripts/pack-statue.mjs <recipe> --source=<file>.vws`. A virtue is `virtues:faith`. A group takes 5 to 20 minutes.
  `--box=x0,y0,z0,x1,y1,z1` casts only that box, in seconds: use it while one fold or a strap is being tuned.
- The recipes set `"smooth": true` (even triangles, normals fitted to the dense surface at near and lite: without it a flank of a
  horse this big shades like crumpled paper) and `"bounce": 0.3` (bronze throws little light back into its folds, marble 0.75).
- To pose one from a photograph: a side view gives a scale (pixels per metre) and the angles; draw the offline render
  over it and correct `pose` until the silhouettes match. That took the Bronze Horseman from "a rearing horse" to itself.
- `lib/horse.js`: `sculptHorse(C, { h, build, pose, fine, meshEyes })` gives `K` with `headPoint(l, d, x)` (head lengths) and
  `surface(u, angle, off)` (a point of the hide along the trunk); then `maneOf`, `forelockOf`, `tailCore` + `tailOf`, `horseEyes`.
  `lib/rider.js`: `seatRider(C, K, o)` gives `B` with `p(x, y, z)` in heights of the figure, `d(v)`, `arm[s]`, `leg[s]`; then
  `torsoOf`, `armOf`, `legOf`, `footOf`, `wrinkles`, `handOf` (a hand that holds a bar), `drawHead`, `curlsOf`. `lib/dress.js`:
  `cloth` spans a sheet over guide lines that run along the folds, `lockMesh` one lock or tuft, `strap`, `furMesh`.
  `lib/tack.js`: `bridleOf`, `stirrupOf`, `shellOf` (helmets), `boss`, `tassel`.
- What the browser draws itself is in `ext/equestrian/`: `ornament.js` (`tier(g, plan, profile)` runs a moulding round any plan,
  `along` repeats an ornament on it, `reliefOn` a framed bronze relief that follows the wall, `armsTrophy`, `crownedShield`,
  `acanthus`, `festoon`), `relief-scene.js` (`sceneTools(...)`: figures, horses, ships, waves and clouds in low relief),
  `rock.js` (the faces of the Thunder Stone that carry letters, and the plain rock that stands in), `trimmings.js`.
- `finishOf(g, H)` takes the current material when it is made: call it again after `g.mat(...)`.
- *The colour of old bronze* is laid on vertex by vertex after `drawSculpt`: `const from = g.nv; drawSculpt(...); verdigris(g, from,
  { dark, worn, green, edge, run, scale, where })` (`ext/equestrian/verdigris.js`). One hex for the whole cast tints all of it alike,
  and in sunlight a statue of one grey-green turned green all over: the photographs show brown-black metal with turquoise only where
  water stands (`edge`: tops of folds) and runs (`run`: streaks down steep sides), or on parts of their own (`where`, for example
  `alongLine(points, r)`: the snake and the tail of the Bronze Horseman). Draw the cast in
  `KIND.patina`: `KIND.bronze` is bare metal that only mirrors, and so dark a one is a black cut-out in the city. `stained(g, from, hex, amount)`
  runs the green down the marble under it.
- *Ornament cast flat, hung on a curved wall*: `groups/nicholas-ornament.js` casts a trophy, a swag and a cartouche on the plane z = 0;
  `bendOn(g, from, at)` (`ext/equestrian/onwall.js`) carries the vertices from `from` onto the wall `at(u) => { p, n }` (`u` metres along it).
- Options that keep two riders from being brothers, all off by default: `sculptHorse` takes `slide` (a foreleg rooted further
  forward, the shoulder with it), `long` (a longer forearm on one leg), `warp(u, v)` (moves the outline of trunk and neck); `maneOf` takes `follow`
  (curls that ride on the crest); `seatRider` takes `slope` (how far the points of the shoulders fall), `torsoOf` takes `traps` (the
  muscle from neck to shoulder, 0 for a long bare neck), `drawHead` takes `size`, `curlsOf` takes `tip`.
- Before you call a rider done, put the render beside the photograph **at the same view** and look at five things: how much neck is
  bare, where the knee hangs against the belly, how wide the chest is against the waist, how far the lifted foreleg reaches, and
  what the original has that yours lacks (the lion of Strength, the second pan of the scales, a third cord on the breast).
- Budgets: a rider and horse 116 000 to 120 000 triangles near (Nicholas I 64 000, because his pedestal takes 170 000; a virtue 14 000 to 17 000,
  the Thunder Stone 60 000), 7 000 to 8 000 mid, 640 far; a whole monument 159 000 to 298 000 near, 10 000 to 13 500 mid, under
  2 000 far, 0.9 to 1.5 MB of files, 0.1 to 0.5 s of processor time. Alexander III takes 1 800 mid: his level is the palace's and
  begins some 300 m away, where he is 13 pixels tall. The free-standing ones name `nearTo` (78 to 90 m) and `midTo`
  (200 to 240 m, about forty times the height of the group: it is then 20 pixels tall) in `meta`.
- Plain stone with `param: 2` is a boulder of coarse granite (crystals readable from across a square); rock is cut with flat
  facets and sharp edges (`groups/thunder-stone.js`), because smooth noise turns granite into dough.
- Floodlight of a statue at eye level: bronze 0.45–0.8, its granite 0.3–0.45; at 1 the pedestal is a white block, above 1 (an
  aimed spot, section 5) bronze burns pale green. Write the weight into the material, `k.mat(kind, hex, { flood })`: every
  `g.mat()` sets it anew, to 1 when the material names none, so a `g.flood()` before it is lost.

**Other sculpture.** `wings({ h, span, raise, sweep })`, `horse` and `rider` (see *The horse* above), `lion`, `sphinx`,
`griffin` and `eagle` (see *The beasts* above),
`vase({ h, type: 'urn'|'bowl'|'amphora'|'flame' })`, `wreath({ r, thick })`, `garland(g, a, b, sag, r)`,
`trophy({ h, spears, banners, shields, detail })`, `quadriga({ h, horses, spread, pose, figure, attendants, harness })` (kit/chariot/api.js), `relief({ w, h, x, y, z, figures, seed, frame,
depth })`. Flatten a figure into a high relief with `g.push().scale(1, 1, 0.3)`. Statues out of reach:
`g.withLod('mid', () => g.figure(...))`.

### 3.8 Inscriptions and clocks (kit/text.js)

`text({ text, h (capital height), w, align, font: 'serif'|'sans', bold, spacing, mat, x, y(baseline), z })`,
`plaque({ w, h, x, y, z, mat, border, text, textH, textMat })`, `clock({ r, x, y, z, face, ink, numerals, offset, rimMat })`.
The worker reserves a quad; the main thread draws the letters (system fonts, `\n` for lines, pre-reform letters
welcome) and the clock hands (simulated time, every minute) into a small canvas atlas: one extra draw call per
model. Text is near only, and mid when the letters are at least 0.4 m high.

### 3.9 Photo surfaces (kit/photo.js)

A mosaic, a painted panel, a relief, an old door or a plaque that code cannot draw may be a real photograph
(rules, sources and how to add one: **`docs/photos.md`**; only free licences, only such surfaces, never a whole front).
The packer (`scripts/pack-photos.py`) makes one atlas a landmark; the model says where each panel is:

```js
export const meta = { ..., photos: true };       // this model has panels in data/<city>/photos/index.json
                                                 // (a string: the id of another landmark whose atlas it shares)
// in build(), in the frame of the wall (its plane z = 0, facing +z):
const p = g.photo('west-crucifixion', { x: 0, y: 1.5, z: 0.06 });
if (!p) mosaic(g, { ... });                      // no panel, the setting off, the far level: your stand-in, drawn by code
else g.extrude({ pts: frame, holes: [p.outline], z0: 0, z1: 0.2 });   // a frame round its real outline
```

`g.photo(id, { x, y, z, w, h, bend, kind, glint })`: `x` = middle, `y` = foot, `z` = its plane; the size is the real
one of the index unless `w` or `h` is given (the other follows the proportions); `bend` = radius in metres of a wall
curving about an upright axis (positive bulges towards the viewer, negative hollows; the panel keeps its width along
the curve); `kind` and `glint` (0..1, gold smalt) replace what the index says. Returns `{ id, w, h, outline }`
(`outline`: `[[x, y], ...]` in the current frame, counter-clockwise, the shape the picture was cut to) or `null`.
In a mirrored frame (`mirrorX`) the picture is not mirrored.

What you get, without doing anything more:

- the panel is part of the model's one mesh (**no draw call**, 40 to 120 triangles near), cut to its shape;
- its vertices carry a coarse grid of the picture's own colours, so it looks right before the file is there and when
  it cannot be had;
- **`g.photo` returns null at the far level, and at every level while the setting «Фотоповерхности» is off** ("low")
  **or the index has not come yet** (the start of the city): then the model shows your stand-in, so write one that
  can be looked at (a flat one at the far level, or nothing: the wall behind). The system builds the level again
  when the panels may be shown. The far levels are part of the start of the city and never depend on photographs;
- the atlas is fetched when the player is within «Дальность фотоповерхностей» (250 m on "high") and the photograph
  fades in over those colours; it is given back when he leaves. Nothing is fetched during the start of a city;
- it is a lit surface: sun, shade, night, floodlight (`g.flood()` applies as to any wall), fog, rain and snow work.
  A mosaic has a sheen and its gold flashes tessera by tessera (estimate, material.js);
- do not draw relief over it, do not put it on glass (`KIND.glass` is refused), keep it 5 cm off the wall behind.

`buildLandmark` reads the index by itself in Node (tests); in the game the system hands the model's entry to the
worker, and builds the near and mid levels once more when the index arrives after the start. `tests/landmark.photo.test.js` checks every panel of the index of Petersburg.

## 4. Levels of detail and budget

Your `build` runs three times, `env.lod` = `'near'`, `'mid'`, `'far'`. The kit lowers detail by itself
(`g.seg`, no reveals, no balusters, silhouette sculpture); you decide what to leave out with `g.near`, `g.far`.

| level | when (high preset) | budget for one large palace or cathedral | draw calls |
|---|---|---|---|
| near | within `landmarks.detail` (600 m), in view, ≥ 38 px on screen, within the budget (below) | ≤ 300 000 triangles | ≤ 2 (model + text) |
| mid | to `landmarks.mid` (2 km) | about a tenth of near | 1–2 |
| far | to `landmarks.far` (12 km), always kept: the skyline | 1 000–2 000 triangles | 1 |

All landmarks together with Palace Square in view: about 900 000 triangles and 40 draw calls. Smaller monuments
far less (the column: 125 000 / 10 000 / 900).

Distances run from the camera to the model's bounding box as it stands in the city (`boxDistance`), 0 inside it; its
sphere reaches far past the walls of a long building. `meta.nearTo` and `meta.midTo` (11) stay distances to the centre.

The near level is not given by distance alone. A model within `landmarks.detail` is near only when it is in
the camera's view (with a margin; one out of view keeps what it has but is not made near), when its bounding
sphere is at least `landmarks.minSize` pixels in radius on screen (setting «Порог подробных памятников»: low
110, medium 66, high 38, ultra 22 px), and when it fits `landmarks.budget` (setting «Бюджет подробных
памятников», thousands of near triangles in view: low 450, medium 650, high 850, ultra 1500). Over budget, the
models smallest on screen show their mid level; the biggest in view, and any model whose bounding sphere spans
half the screen height or more, is always near. So a model's mid level is
what the player sees of it on a square full of landmarks from 100–600 m, not only beyond 600 m: give it the
right silhouette, colours and cornices. `stats()` has `viewTriangles`, `nearViewTriangles` and `demoted`. The far level must keep the silhouette that identifies the
building from across the river: domes, spires, crosses, the angel's cross. `npm run lm` prints the numbers.

A sculpted statue (§11) has a budget of its own, whatever stands round it: near ≤ 60 000 triangles (≤ 26 000 on the
low and medium presets), mid ≤ 9 000, far ≤ 1 000, and its near level only within `meta.nearTo` metres (11): further
off there are several triangles in a pixel, which costs frames and sparkles.

Shadows: while the near level is on screen, the **mid level throws the shadow** (setting «Упрощённые тени
памятников», on in every preset but ultra), so the shadow maps draw a tenth of the triangles. Keep the mid
level's volumes where the near ones are (same outline, heights, cornices, column axes): a mid volume that
sticks out of the near one shades it wrongly. The mid level also stands in for the near one in every view
other than the player's camera (the mirror image in the water), so your mid level is what the Neva reflects
at close range: give it the right silhouette and colours.

## 5. Night

- Floodlights come on with the street lamps (`env.lampsOn`). `meta.flood = { color, strength }` sets the
  colour (default 3000 K `#FFE2B8`) and strength (1 = an ordinary floodlit facade) of your model per life.md
  §10.2; `g.flood(v)` sets the weight of what follows (gold is 1.6 already; 2 = the brightest thing; 0 = dark:
  roofs, the backs of courtyards). The wash is strongest near the foot and on walls, weakest on what faces
  the sky. A weight above 1 is an aimed spot: it does not fade with height and grows faster than the number
  (2 gives 3.5x), so keep it for what the dossier calls out (the angel, a gilded spire or dome) and give
  what only catches the spill less than 1 (the column's fence eagles have 0.8). Marble, bronze, patina and gilding are modelled by the lamps: lit from outside the model's vertical
  axis and from below, so a statue reads as a body, not a flat cut-out.
- In that light the occlusion of marble, bronze and gilding (`ao`) keeps folds dark. A model of several statues sets
  `meta.flood.axes` and gives the plain marble or bronze of each statue uv = its offset (x, z) from the axis of that
  statue (`ownLight` in `summer-garden/statuary.js`): each is then lit from round itself.
- A lamp at the foot of a statue lights the ground too: `meta.flood.pool = { radius, intensity }` with one entry in
  `meta.anchors` per lamp puts a point source of the flood's colour at each while it is dark (`src/world/landmark/pools.js`,
  through `ctx.world.lampLight`), so that the lawn and the hedge glow with the marble. A lamp higher up (on a bracket over a court) gives its anchor its own
  `pool: { y, radius, intensity }` (`marble-palace.js`). Use `g.flood(v)` below 1 for the
  lowest step, which stands under the lamps' beams.
- A front with reliefs under its cornices names its rows of lamps: `meta.flood.rows = [0, 11.97, 15.5, 23.07]` gives the foot of
  the lit front and the cornices that throw a shadow upwards (local heights, ascending, at most four). The even wash drowns
  carving in its own glow; with rows the light comes from steeply below, undersides burn, what leans back goes dark, and the
  wash starts anew above every cornice. `flood.from` is how far before the wall the ground lamps stand (default 6 m),
  `flood.sides` the share of light for walls that do not face +z (default 1). Lower the weights of plain walls (0.4 to 0.7)
  against columns and carving. `ethnography-museum.js`, `rusca-portico.js`; without `rows` nothing changes.
- Lanterns the model draws itself (`clear` removed the mapped lamps and their light) give light through
  `meta.lamps = [{ x, y, z, I, R }]`: the glass in local metres, intensity and reach as in `light` of `src/world/lamps/catalog.js`
  (a globe of 3.9 m 75 to 100, a candelabrum of five 150). `bank-bridge.js`, `alexander-column.js`.
- The floodlit walls light the street before them by themselves: every outside wall of the outline sidecar over 6 m is a row
  of lamp-map sources (`src/world/landmark/frontLight.js`), as strong as `flood.strength`, cut at the houses around. A model
  without `meta.flood` or without a sidecar lights nothing. In the dusk all floodlight counts for less (`env.lampAdapt`).
- Shop windows (`glass: 'shop'`) whose sill is within 2.4 m of the foot of the model, and lit doors glazed to the floor or
  under a lit transom, throw their light on the pavement by themselves, with the strength, colour and hours of the shops of
  the houses (`src/world/landmark/shopLight.js`; the worker finds them in the finished near and mid mesh). Nothing to declare.
- Window glass of `window`, `door` transoms, `oculus` and `lantern` lights up by itself. `M.lamp` glows.

### Windows by day

By day the glass mirrors the sky, the square or the houses opposite (Fresnel, every casement tilted by a hair) and shows what
hangs behind it, with the functions of the ordinary houses (`src/world/facade/interior.js`); see `glazing.js` (what, no DOM) and
`glass.js` (the shader). In the dusk it keeps the blue of the sky and falls dark with the night; a pane whose lit seed has come up shows its room or its blind in the light of a lamp.

- **What hangs behind the glass** is a use of the building: `palace` (gathered white festoon blinds), `state` (plain white roller
  blinds, most of them down), `room` (tulle, a blind here and there: the default), `church` (dark, a glint), `hall` (stations,
  theatres: bare), `shop` (a lit shop), `none` (ships, lanterns: plain dark glass). The table of `glazing.js` gives every model its
  use and the metres from its front, right, back and left side to the houses opposite (negative = over water); a new model
  brings its own row: `meta.glass = { use: 'state', look: [120, 60, 25, 30], trade: 4 }` (`trade`: facade/trades.js, only for a
  building whose shop windows are all one shop).
- `grille` (`GRILLES` of `glazing.js`, or `meta.glass.grille`): metres between the bars of a gallery's windows. The `state` blinds behind them
  are then pale green and stand in every window (the Benois Wing).
- One window of another kind: `g.window({ ..., glass: 'shop' })`; a run of them: `g.glass('shop')` ... `g.glass()`.
- `window`, `door` and `oculus` need nothing more. A glazed opening of your own: `g.mat(M.glass).pane({ x, y, w, h, z, head,
  bars: [cols, rows], frame: rgb, drawn })` (`bars: [2, TRANSOM]` = two leaves under one transom, one great pane each). The
  pane carries its size and the place in it (`uv`), so the shader knows how high a blind hangs. `drawn: 1` lets the shader draw frame, bars and the arch of the head: use it at the middle level instead of
  geometry; `drawn: 2` only the outer frame. A plain upright `quad` or `face` of `M.glass` between 0.5 and 10 x 15 m becomes a
  pane of its own size by itself (one light = one window: draw a whole window as one sheet, with the bars before it).
- The number of a window, and with it its blind, comes from where the window stands, so near and middle agree as long as both
  put it in the same place. The far level paints the mean of it all (`PATTERN.windows`). The arches of an open
  gallery have no glass: `window: { ..., open: true }` of a `facade` storey paints them there as wall in shade.

## 5a. Snow

Snow is laid by the material on whatever faces up, with the rule and the colour of the ordinary houses
(`src/render/weather/snow.js`): ledges, cornices, sills, steps and flat tops turn white in patches and then closed; marble,
bronze, patina, gilding and stone with param 1 hold a little on the head, the shoulders and the arms. So **what lies flat must
have its normal up**: a ledge drawn as a slanted strip or a step as a texture stays bare. It has no thickness: from the
street a cornice shows it only where its top can be seen. The material does not know a roof overhead: a covered porch gets it too.

## 6. Replacing the generic building

`meta.replaces` lists OSM building ids; their parts (from the `.osm.json`) go too. They disappear from the
near and mid tiles (the tile worker strips them in `tiles.loadChunk`) and from the far skyline (the far system
asks `ctx.world.landmarks.isReplaced(id)`). `meta.clear` circles remove mapped lamps, benches, fences inside
them that your model draws itself; the kind `metro` keeps the entrances of a station in the data (the crowd gathers at them) but draws neither the
stairs nor the letter М there (`ploshchad-vosstaniya-metro.js`). The ground is never cut. A model that is much lower than the house it replaces (a terrace mapped as a
building) leaves its neighbour with a blind party wall: `{ x, z, r, props: false, walls: true }` turns the party walls inside the circle into
fronts with windows (`yelagin-lions.js`).

## 7. Studio and city pictures

```sh
npm run lm -- <id>                          # near, five views: front, three quarters, side, air, detail
npm run lm -- <id> --lod=all --time=22      # one row per level, at night
npm run lm -- <id> --views=front,street --cam=0,2,30,0,15,0 --size=800x500
npm run shot -- --pos=59.9385,30.3161,1.7 --look=0,8 --time=13 --out=.shots/<you>/x.png   # in the city
```

The studio puts the model alone at the world origin (local axes = world axes, +z = south) on neutral ground
with a 1.75 m person for scale, under the real sky. Pictures go to `.shots/landmarks/<id>-<lods>.png`. Look
at them, then check the model in the city from the street, from the air and at night.

`npx vitest run tests/landmark` builds every model of the city at every level and checks it: indices, kinds,
finite positions, the budget of each level, far collision, and that every id in `meta.replaces` is in the
`.osm.json`. Run it before you report; `npm test` runs it too.

## 8. Collision

Without a `collision` export the model collides like the generic building did: the walls of every outline it
replaces and walkable roofs. Write `collision(c, env)` when the model does not follow the outline (open
colonnades you can walk through, steps, fences, statues): `c.wall(a, b, y0, y1)` (blocks from the side of the
normal `(-dz, dx)`), `c.ring(pts, y0, y1, { inside })`, `c.floor(pts, y, holes)`, `c.ramp(a, b, c, d)`,
`c.box({ x, z, w, d, deg, y0, y1, top })`, `c.cylinder({ x, z, r, n, y0, y1 })`,
`c.steps({ x, z, w, d, n, rise, run, deg, y })`; `c.osm()` adds the default as well. Local metres, `y` from the
model's ground. A step the walker climbs is at most 0.55 m.

## 9. What not to do

- No `Math.random()`, no `Date`, no DOM, no three.js in a model: it runs in a worker.
- No textures, no downloaded models or fonts. Geometry and the palette only. The one exception: sculpts made for this
  project at the owner's request and baked by our own script (§11); no third-party meshes.
- Do not draw the ground under the model, nor the generic building again; do not move `at` off the real
  footprint to make something fit.
- Do not build a new material or a second mesh for a detail: use a kind, a pattern or a part.
- Do not raise segment counts by hand above `g.seg()` (`segments: 128`): the quality setting must stay in charge.
- Do not edit the kit, the material or the system (see the rule at the top).
- Do not exceed the budget at near to put detail nobody can see: what is above 20 m reads at mid.

## 10. For other systems

`ctx.world.landmarks` (synchronous after the `landmarks` init): `ids`, `replaced` (Set of OSM building and part
ids), `isReplaced(id)`, `zones` (clear circles in planar metres), `get(id)` → `{ meta, frame, x, z, radius,
height, shown, distance, px, inView, demoted, nearTris }`, `toLocal(id, e, n)`, `stats()` (levels built,
triangles and draw calls shown and in view, near triangles in view against the budget, bytes, worker build
time), `studio` (only in the studio). A system that draws OSM volumes from `far.vwz` must
skip `isReplaced(id)`, and should list `after: ['landmarks']` so the set exists when it builds. Worker code can
import `isReplaced` from `src/world/landmark/replace.js` (the `landmark.setup` broadcast fills it in every
worker before any other task).

## 11. Sculpted statues

A figure that the kit cannot carve well enough may be a real sculpt: a dense mesh **made for this project at the owner's
request** and baked by our own script. No third-party meshes: nothing from a model library, no scans, nothing whose
author is somebody else. The colour, the stone finish and the pedestal come from the kit, so that a sculpted statue and
its carved neighbours stay one family.

| part | what it does |
|---|---|
| `scripts/pack-statue.mjs` | bakes a GLB (or an existing level) into the levels; its header is the manual |
| `<model folder>/sculpts/<name>.sculpt.json` | the recipe: height, regions to keep dense, triangles per level, **where the source is kept** |
| `<name>.near.vws`, `.lite.vws`, `.mid.vws` | near on high and ultra, near on low and medium, mid; downloaded when the player comes near |
| `<name>.far.js` | the far level as text, part of the code: nothing is downloaded at start |
| `sculptFormat.js` | the `.vws` format, documented in its header; every length, index and checksum is verified on reading |
| `sculpt.js` | `sculptFiles` (what a level needs) and `drawSculpt` (into a `Geo`, returns `{ level, tris, bounds }` or null) |
| `sculptFiles.js` | the downloads: never at start, never in a worker, never an error; growing pauses after a failure |

The source itself stays out of the repository (it is tens of megabytes); the recipe says who keeps it. The full
sculpt of Ceres is kept by the owner of the project; the recipe also names the densest version in the git history.

**A sculpt can always be missing.** The network may be slow, a host may refuse the file type. So a model never relies on
it: `drawSculpt` answers null and the model draws the kit figure at that level. The system waits 2.5 s for a file, then
shows the figure, and swaps the sculpture in when it arrives; after a failure it asks again in 5 s, 10 s … 5 min while
the player stays near. Hosts that inflate gzip on the way are fine (`openSculpt`).

To ship the next statue of the Summer Garden:

1. Write `summer-garden/sculpts/<name>.sculpt.json` (copy `ceres.sculpt.json`): `height` from the dossier, `floor` half
   the top of its pedestal, a `face` region (box in the statue's metres), `source`. A mesh in a frame of its own also
   needs `"fit": { "yaw": 0 }`: it is scaled to `height` and put on its slab, looking along +z.
2. `node scripts/pack-statue.mjs <recipe> --source=<mesh>.glb --cache=<scratch file>`; look at the numbers, tune, run again.
3. In `specs.js` give the position `sculpt: '<name>'`. Keep the rest of the spec: it is the figure that stands in.
4. A sculpted statue is a model of its own, so that its distances and downloads are its own: in `GROUPS`
   (`statuary.js`) move its index out of its group into a new entry `{ key: '<name>', name: '…', ids: [<index>] }`, and
   copy `summer-garden-statues-ceres.js` to `summer-garden-statues-<name>.js` with the name changed.
5. `npx vitest run tests/landmark.baked-statues.test.js tests/summer-garden.statues.test.js` (every recipe is checked),
   then look at it: `npm run lm -- summer-garden-statues-<name> --lod=all --views=front,three,back,detail`, and in the
   city beside its neighbours, by day, at 23:00 and in January.

In another model: `export const sculpts = (q) => sculptFiles('<name>', q, (n) => new URL(`./sculpts/${n}.vws`, import.meta.url))`
(the bundler finds the files by exactly this form), `drawSculpt(g, env, '<name>', { far, height })` in `build`, and
`nearTo`, `midTo` in `meta`.

### 11.1 A sculpt from code: the horse tamers

The source of a sculpt need not be a file at all. The four groups of Anichkov Bridge and the Dioscuri before the Manege
are **clay in code** (`scripts/horse-tamers/`): signed distance fields, polygonised, then packed like any other sculpt.
Nothing heavy is kept: the recipe names the module, and the same module always gives the same mesh.

| part | what it does |
|---|---|
| `lib/sdf.js`, `lib/clay.js` | fields and what flesh is made of: lofts, bones, straps of muscle, veins laid on the skin, wrinkles, locks of hair |
| `lib/horse.js`, `lib/head.js`, `lib/man.js` | a stallion and a naked athlete **posed by points read from a photograph**: the outline of the trunk, the joints |
| `lib/tack.js`, `lib/drape.js`, `lib/antique.js` | bridle, reins, girth; cloth and skins over a body; the Roman cuirass, a chlamys, the marble post under the belly |
| `lib/hair.js` | `mass`: a tail or a mane as one swinging body of hair, covered by flat combed tufts that close to points; `locks`: the curls of a head |
| `lib/settle.js` | cloth hung up and left to fall (a net of points with its true lengths, stopped by the bodies and the ground); its rows go into `sheet` of `drape.js`. Pin what lies on a back: stuff that is only gravity slides smooth |
| `lib/lens.js` | the ball round a face is cast 2.3 times finer than the rest (the group exports `LENS`), without a seam: lids and lips survive a cell of 8 mm. The recipe names the same boxes in `fine`, or the first thinning in `pack-statue.mjs` tears them again |
| `lib/camera.js` | the camera of a photograph: `project(p)` and `at(px, py, x)`, so that a point of the picture becomes a point in space |
| `groups/<name>.js` | one group: `pose()`, `joints()`, `build()`, and `VIEWS`, the photographs it is compared with |
| `study.mjs` | a coarse mesh and a software render, also from the cameras of the photographs: no browser needed |
| `bake.mjs` | the dense mesh (`--cell=0.008`, the group with the long tail 0.0085: 1.6 to 2 million triangles; with the lens a finer cell passes the million vertices a file holds) as a `.vws` for `pack-statue.mjs --source=` |

A horse is lean unless its pose says `heft` (`HEFT` of `lib/horse.js`: Klodt's stallions, their hind legs most); a man takes
`head.visage` (measures of a classical face), `brawn` and `lax`. The riders' monuments (`scripts/equestrian/`) share the horse, so new shapes
are options and the horse without them stays as it was.

The order of work: match the camera of the best photograph, read the joints off it, look at the second and the third
view, only then hair, veins and cloth. A group takes about 5 minutes to bake and 7 to pack.

The cast figures of the bridge railing (`groups/rail-seahorse.js`, `groups/rail-mermaid.js`) are clay too, modelled in the
pixels of a frontal photograph with `lib/cast.js`. `rail.mjs` casts them into `src/world/embankments/anichkovRail.mesh.js`
in two levels; `railings.js` shows the close one (42 000 triangles a bay) within 11 m and the light one (9 400) to 45 m,
cards beyond. Scales are laid on after the thinning, shell by shell: a thinned surface cannot keep a regular pattern.

### 11.2 A sculpt from code: the statues of the garden

Flora, Vertumnus, Pomona, Truth, Sincerity, Architecture, Navigation, Justice and the Nereid of the Summer Garden are clay too (`scripts/garden-statues/`), on the fields and the
polygoniser of 11.1: `node scripts/garden-statues/sculpt.mjs <name> --preview=<file>.png --views=museum,front` shows a
statue while it is made (a cell of 4 mm: a minute or two), `--out=<file>.vws` casts it for `pack-statue.mjs --source=`.

| part | what it does |
|---|---|
| `lib/portrait.js` | **the face for new statues**: `portrait(kind, overrides)` with nine kinds of people (`maiden`, `matron`, `ideal`, `keen`, `youth`, `man`, `elder`, `satyr`, `child`) that differ in outline, profile, brow and mouth; nose, wings, lips and chin are bodies of their own, not a relief |
| `lib/anatomy.js`, `lib/body.js` | feet, limbs between given joints, trunk, shoulders, breast, navel; `hold`, a hand closed round a bar or a bunch of cloth; `digit`, one finger with its joints, pads and nail, for a hand drawn from a photograph |
| `lib/face.js`, `lib/visage.js` | the faces of the older statues, heights over an egg: all of them come out as sisters. Only `ear`, `nipple` and the like are still wanted |
| `lib/photo.js`, `match.mjs` | the camera of a photograph from marks on it; from there a pixel becomes a point on the body, at a depth, or on two photographs a point in space; `headFrom`, the stand and the measures of a head |
| `lib/mantle.js`, `lib/shell.js` | heavy cloth: `mantle` (a sheet with a thickness that lies off the body, its edges and laps drawn over the photograph), `net` (a free piece from rows of points), `fall` (a few wide unequal laps of a hanging curtain, all open to one side) |
| `lib/hair.js`, `lib/sweep.js`, `lib/cloth.js` | `waved`, hair as one mass with its waves cut into it (how a head of the baroque is carved); `tress`, a loose lock like a flat ribbon; `snail`, `loop`, `ringlet`, `plait`, `combed`; a band swept along a line; a hanging cloth, its hem, deep and shallow folds, a sash |
| `lib/flowers.js`, `lib/plants.js`, `lib/plinth.js` | roses, the open `ringFlower`, `anemone` and `bud`, fruit, grapes, vine leaves, tree stumps; the worn slab with the carved name |
| `lib/sheet.js` | paper: a leaf by its rim in space, laid over the body, and a roll with its open spiral end (plans, charts); `outline`, the distance to a closed line |
| `lib/cast.js` | the dense mesh in two sizes of cell: 2.8 to 3.2 mm (`--cell=`; the file holds a million vertices), and half of it above `FINE` (eyelids and lips are two millimetres wide). `closer` cuts the cast finer still in the boxes of `CLOSE` and lays it on the clay again: eyes and lips, a hand, a hilt, the thin end of a fold |
| `draft.mjs`, `boxes.mjs` | the cloth in ten seconds while its lines are drawn, beside the same part of the photograph (`--rect`, `--scale`); the boxes of a recipe and of `CLOSE` drawn over the cast |
| `statues/<name>.js` | one statue: its joints and cloth in metres, read off a metric grid laid on the museum photograph and a frontal one; `VIEWS` holds the cameras of the photographs. Two photographs with cameras 60 to 70 degrees apart give every joint in depth as well (Truth) |

The recipe of such a sculpt names its module as the `source`, so nothing heavy is kept. Its `regions` must not overlap
(the later one would thin the earlier); a face keeps its lids and lips when it is cut into rows, `brow`, `eyes`, `nose`,
`mouth`, `chin`, with most of the triangles in the second and the fourth. What lies in no region has its own share too: give
the regions about 43 000 of the 60 000 of a nude, and look at `the rest` in the line that the packer prints for each level.

**What survives the packing: `"crisp": 0.06`.** Put it into every new recipe whose source is a clean cast. The thinning then weighs the turn
of the surface twenty times as much as before and works in frames of 0.32 m (over a whole statue its 32-bit sums are noise below half a
millimetre). At the same 60 000 triangles eyelids stay lines, laps of cloth keep their lips, planes stay plain, and `lite` with 26 000 looks better
than `near` did without it. The older statues are packed without; each would gain by a new cast and pack, their clay needs no change.

**Eyes and lips.** They are frayed in three places, and each has its cure. *In the cast*: a lid is 2.7 mm wide, the lattice of a head 1.65 mm; export
`CLOSE = [{ box, rounds: 2 }, …]` from the statue, a box round both eyes and one round the lips (and one of one round for the tip of the
nose), and `sculpt.mjs` cuts the cast finer there (some 65 000 vertices more, so watch the million). *In the first pass of the packer*, from two
millions to 600 000: tight boxes round each eye (some 50 x 35 mm: lids, fold and both corners), the lips and a carved name, first in `regions` and named
in `"fine"`, go through it untouched. *In the last pass*: 1 600 to 2 000 triangles for an eye and for the lips, then the rows `brow`, `eyes`,
`nose`, `mouth`, `chin` with 900 to 1 700 each, so that no polygon shows on a cheek or a chin; the hair over the forehead has a region of its own
(3 500), for that is where a walker looks after the eyes. A name wants 250 to 450 triangles a letter, in a box that holds the whole height of the
letters and stays below the toes. The boxes are in the frame of the finished cast, after a last `move` of the statue onto its slab: 3 cm
beside the eye they protect the cheek. Look at the packed face with a light from the side, next to the cast (`justice.sculpt.json`, `flora.sculpt.json`).

**The regions of a draped figure.** Left to `the rest`, folds take the triangles and skin goes hungry: the bare trunk of Justice had got 927, her
navel became a hole with six corners, a nipple vanished, Flora's breast went flat. Every recipe starts from this list; small boxes stand
before the larger one they lie in, and `boxes.mjs` shows whether they sit where they should.

| region | box | near / lite / mid |
|---|---|---|
| `left-eye`, `right-eye`, `lips` (also in `fine`) | 50 x 40 mm, both corners inside with 3 mm to spare | 1 900 / 1 250 / 200 each |
| `brow`, `eyes`, `nose`, `mouth`, `chin` | rows across the face | 1 000 to 1 700 / 400 to 800 / 100 to 190 |
| `fringe`, `hair` (or `wreath`) | the hair over the forehead; all the rest of it | 3 500 / 1 500 / 300; 7 000 / 2 800 / 1 100 |
| `navel`, a `nipple` each | 30 to 40 mm | 600 / 200; 260 / 110 |
| `torso` | bare breast, shoulders and belly | 3 000 to 3 500 / 1 100 / - |
| every hand on its own (`fist`, `right-hand`) | the hand and a palm's breadth of what it holds | 2 800 to 4 300 / 1 100 to 1 800 / 330 to 550 |
| what is held (`hilt`, `flowers`, `posy`) | **all** of it: a box that ends in the middle of a lion's chin cuts it off | 6 800 / 2 600 / 700 |
| `name` (also in `fine`) | the carved letters, whole height, below the toes | 250 to 450 a letter |
| `legs`, when they are bare | both shins and knees, below the cloth and above the feet | 4 200 / 1 500; a knee was a polygon without it |
| `the rest` | cloth, slab, feet | 16 000 and more, or the planes of the cloth break up |

#### A draped marble, step by step

Justice (`statues/justice.js`, with her marks in `statues/justice.marks.json`) and the back of Flora are made this way.
All carved cloth is a handful of forms. Nine tenths of it is the **lap**: a broad plane ends in a lip that hangs over, there is
a black line under the lip, and the next plane comes out from beneath it. It is a saw, not a wave. The rest: a soft **ridge**
that dies at both ends, a short sharp **dart** where two pulls meet, the thick turned **hem** that shows the inside of the
cloth and zigzags where laps run out over it, and the **gather**, where laps run together on a fist, a belt or a hip.
Under every free edge there is air. Few folds, wide, deep, of unequal size: a pleat under 10 mm turns into facets at 60 000 triangles.

| step | with | look for | time |
|---|---|---|---|
| 1. Cameras: mark the corners of the slab and a dozen sharp points on two or three photographs | `node scripts/garden-statues/match.mjs <marks>.json` prints the `photo()` lines, the slab and the points in space. A bust: mark the rim of its round socle (`socle`) and say where one photographer stood (`yaw`); with neither it refuses | a mean error of 1 to 2 px; one mark off by more is a wrong mark | 10 min |
| 2. The nude under the cloth, joints from the same points (`meetAll` for a point on two pictures) | `trunk`, `leg`, `arm`, `shoulders`, `breast` (calls in `statues/_example.js`); `MUSEUM.view()` in `VIEWS` renders from the camera of the photograph | outline on outline with the photograph; the last sections of `trunk` run out to a point inside the neck (a flat end draws a ring round it); `dimples: 0` for a knee that bends, or it gets a crater | 10 min |
| 3. The hull: the body in a few cones, and clay where the cloth stands off it | `union(0.05, offset(limb, 0.013), cone(…))` | it stands off the body by **half the deepest fold**. A sheet is pushed out of what it lies `against`: lying on the body it loses every valley | |
| 4. One `mantle()` for every separate sheet; its edges and laps drawn in pixels | `mantle(wrap(hull, { axis }), { photo, against: body, top, bottom, lines, hem, belly: 0.12, close: 0.0075 })`; **`draft.mjs` after every change**, 10 to 15 s | see "How to draw a lap" below | 8 to 12 rounds, 25 min |
| 5. Sheets over sheets: the turned edge, the end that wells over the fist, the heap on the slab | `net(rows)` for a free piece, `add(main.field, [[sleeve.field, 0.002]])` with a join of 1 to 3 mm | the join must not fill the black line under the upper sheet | 15 min |
| 6. Hands | on a hilt or a staff: `hold({ wrist, at, dir, r, side, back, carved: true })`; laid on cloth: four `digit(points, radii, { out })` whose joints are read off the photograph, no two alike (`joints` does the same inside `hold`); a fist seen from the palm: `handLeft()` of `flora.js`, every joint a pixel of the photograph and a depth | the fingers stand prouder than what they sink into, or they drown; a guard, a ribbed grip and a pommel are bodies of their own, sharp where metal is sharp | 4 rounds of 11 s to 3 of 45 s |
| 7. The head: marks of the face on the same photographs | `headFrom([[MUSEUM, { eyeL: [x, y], … }]])` gives place, turn, size and the measures; `portrait('matron', { high, wide, eye, nose, mouth, chin })`: choose the kind by the outline and the nose first, a mixture is `['maiden', 'keen', 0.3]` | the head beside the photograph at 1.6 mm, and **beside the heads that stand already**: covered hair, could it be the same sitter? A lid needs `lid: 0.0027` and more, the lower lip is fuller than one thinks | 10 rounds of 3 to 50 s |
| 8. Hair | one mass first (a cap joined softly to the swellings at the sides), then `waved(mass, { flow, deep })` twice: the crown towards the knot, the sides in waves; loose locks with `tress`, **stone behind them down to the neck** | it grows out of the crown; from the side no roll hangs on the head like a handle, no lock hangs in the air | 6 rounds of 20 to 50 s |
| 9. The sides and the back, where there is no photograph | **the laps of the photograph carried on past its outline**: the same `lines` go on as `{ t: degrees round the axis, y: height }` round the hip and over the back; only then `...fall({ t, y, n: 3, seed, h: 0.026, r, hold, spread: 2.6 })` for what hangs. Try four values of `seed` and take the best | a lap rises again towards the point where the cloth hangs; one that ends at the outline of the photograph looks like a tongue. Keep `fall` out of the degrees where the photograph shows the inside of the same curtain. Look from 80, 125, 180, 230, 265 and 310 degrees | 3 rounds, 20 min |
| 10. Cast, look, pack, wire | `export const CLOSED = true` (deep laps leave pinholes otherwise), `--cell=3.3` to `3.5`; `"folds": 1` in the recipe (normals and shade of the packed file are fitted to the dense cast), `"crisp": 0.06`, the regions above; the five steps of §11 | the cast first, whole, from four sides and the head from both: a fault found after the packing costs all of it again. Then the packed statue beside the cast | cast 2 to 6 min, pack 3.5, wiring and tests 10 |

**How to draw a lap.** These are the faults a judge found in the first two statues, and what makes each.

- *A row of knuckles, puffed cushions*: the lap begins or ends with a height. `h` goes `[0, …, 0]` along the line and rises over three points or so; only where the line runs out over a hem or round the body it may keep some.
- *A strip like a bone, a "zip" of teeth*: two laps whose lips face each other, or two lines nearer than one and a half times the height of the fold. End one of them earlier, or let both open the same way.
- *Teeth along a hem or under a lip*: a gap narrower than a cell of the cast. `close: 0.0075` (twice the cell and a little) fills it from the bottom with a round floor; where the gap must stay thin, put a box into `CLOSE`.
- *A ladder of rungs between two folds*: a lap on cloth that stands edge on to the hull (a roll that climbs to a hand, the turn at the belly). There draw a `dart`: a crease does not hang over. And start every fold that comes from under an arm with a height of 0.
- *A plane like a board that ends in a slit*: `belly: 0.12` lets it swell towards its lip and die out in a dale. A bare plane wider than a hand wants one `ridge`, a facet that crosses it, as the photograph shows.
- *Even flutes on the back*: `fall` draws three or four folds of unequal width for a curtain, no more; it is no substitute for the laps that come round from the front.
- `y` of `{ t, y }` is the height on the axis of the wrap, not of the cloth: on a leaning axis they differ. A closed `top` or `bottom` runs on through its first point (it had a corner there once).
- Fine pleats (a sleeve, a shift) two or three steps wide: `rounds: 1`, a smaller `step`. An edge that climbs steeply across the grid: `sleek: 10`.

**What `CLOSE` costs.** A file holds 1 048 576 vertices; one round in a box adds three times what lies in it. Measured at 3.5 mm: both eyes and lips in two rounds
60 000, a hilt with its hand 45 000, a hand on cloth 17 000, a breast 2 000, the band of a neckline 26 000, a fist with its posy 27 000, waves of hair all round the head 260 000 (too many: only
those beside the face). `sculpt.mjs` counts before it writes; with more boxes take 3.5 mm for the rest instead of 3.3.

`statues/_example.js` is a whole draped figure in sixty lines to copy from: nude, skirt with a swag, a long pull and a `fall`, head, slab, and the exports the tools want (`build`, `sheets`, `VIEWS`, `BOUNDS`,
`CLOSED`, `FINE`, `CLOSE`). Its shortest form of a sheet:

```js
const lap = (points, h, up, o = {}) => ({ lap: points, h, up, ends: [0, 0], ...o });
const skirt = mantle(wrap(hull, { axis: [[0, 1.06, 0], [0, 0.05, -0.02]], reach: 0.45, cell: 0.008, soft: 6 }), {
  photo: MUSEUM, against: body, belly: 0.12, close: 0.0075, hem: { bottom: { r: 0.007, turn: 150 } },
  top: [[330, 556], [400, 590], [470, 548], { t: 120, y: 1.06 }, { t: 240, y: 1.07 }], bottom: [[300, 1010], [400, 1080], [500, 1100], { t: 120, y: 0.075 }, { t: 240, y: 0.09 }],
  lines: [lap([[325, 600], [370, 655], [430, 672], [490, 640], [520, 590]], [0, 0.018, 0.026, 0.019, 0], [0, -1]), ...fall({ t: [115, 250], y: [1.0, 0.075], n: 4, seed: 2, h: 0.03, r: 0.18, hold: 110, spread: 2.2 })],
});
return add(body, [[skirt.field, 0.003]]);
```

Look at the cloth in `draft.mjs`, at 1.6 mm for the head only, at the whole from eight sides before the cast. `lib/shell.js` makes any open mesh into clay with a thickness, if a cloth does not fit `mantle()`.
The times are those of Justice, by an agent on a machine with ten others on it (load 30): the whole clay stood after an hour, some
40 minutes went into corrections after the first cast had been looked at (sides, back, face), and she was cast and packed again.
The packed file is the limit: at 60 000 triangles strands of hair under 5 mm and
letters under 25 mm go soft, whatever the clay says. Give hair, hands and a hilt regions of their own. Hair combed back from a forehead is
many low strands that start as points in the skin (17 of 8 mm for Justice): few thick ones look like fingers laid on it.

### 11.3 A sculpt from code: the chariot groups

The chariots of the General Staff arch, the Narva Gate and the Alexandrinsky Theatre, with the warriors, trophies, geniuses
and statues of those fronts, are clay as well (`scripts/chariots/`), on the fields, the stallion and the nudes of 11.1 and 11.2.

| part | what it does |
|---|---|
| `lib/steed.js` | a horse posed **in the words of the kit horse** (`pitch`, `FL`, `neck`, `head`, `turn`): the photographs show a team from the front and from below, so there is no side view to read joints from; breast straps, girths, manes, tails |
| `lib/lady.js`, `lib/soldier.js` | a draped woman (pleats as a height over a tube of cloth, the leg pressing through; wings, wreaths, palms) and a man in Roman or Old Russian armour |
| `lib/parts.js`, `lib/arms.js` | cars, the standard, spears; shields with reliefs, helmets, cuirasses, flying Glories |
| `groups/<staff, narva, apollo>.js` | every part of one monument, `STAGE` (who stands where) and `VIEWS` (the cameras of the photographs) |
| `cast.mjs`, `stage.mjs` | look at one part while it is made; the whole group beside its photograph |
| `bake.mjs` | all of it: cast (cell 14 to 19 mm), recipe, `pack-statue.mjs`; `--pack` alone tunes the levels. Writes the points of the harness into `sculpts/points.js` |

A group is **not one sculpt**: a horse is baked once and stands twice, the second time as its mirror image, each with its own
turn (`src/cities/spb/landmarks/chariots/layout.js`). The files stay small, and the reins, chains and the pole, which belong
to all of them, are drawn by the model between the points of the horses (`chariots/draw.js`). A building with much
sculpture is several models: the walls, the group on the roof, the figures of the front, each under 300 000 triangles with
distances of its own. The pedestals are built by the wall model to the numbers of the same `layout.js`.
The copper of the Narva Gate and its figures gets its tones from `chariots/weather.js`: `plated` lays a wall out of sheets,
`weathered` darkens what sees little sky, bleaches what lies open and hangs dirty runs under the ledges.

### 11.4 Later beasts: lions, Shi-Tsza, eagles, reliefs

The first beasts were pressed from capsules (`recipes.js`, §3.7). Where a walker stands before the face that was not enough; these are fields
on the polygoniser of 11.1, cast by `scripts/chariots/cast.mjs` and thinned by `pack-statue.mjs`:

| part | what it does |
|---|---|
| `scripts/beasts/lions/` | `medici.js` the Medici lions of the Mikhailovsky and Yelagin palaces and of the Palace Pier, `bridge.js` the lions of Lion Bridge; `face.js` a lion's face from measures (brow, lids, muzzle, lip line, teeth), `hair.js` a mane of tapering locks in ranks. `look-face.js` shows a head in half a minute; `bake.mjs <name>` writes the levels and the key points in `keys.js` |
| `scripts/beasts/shi-tsza.js` | the guardians of Petrovskaya Embankment, `shi-tsza-bake.mjs`; the characters on their pedestals are strokes (`kit/beast/han.js`) |
| `scripts/beasts/eagles.js`, `trinity.js` | the bronze eagles of the Alexander Column, Singer House, the Rumyantsev obelisk and Trinity Bridge, with every feather, and the ship's prows and arms of the obelisks; `eagles-bake.mjs` |
| `scripts/palace-column/` | the four flat reliefs of the Alexander Column: figures and trophies as heights over a plate, from the panels in `panels/` |

A caller keeps the beast of the kit as its stand-in: `if (!drawSculpt(g, env, 'column-eagle', { far })) g.eagle({ … })`.
Bronze gets verdigris in its folds; a monument that is kept waxed asks for `drawSculpt(…, { brown: true })` (`Finish.brown` for the parts of the kit).

**The far level sets the size.** The system ranks a model, and looks whether houses hide it, by the box of its *far* level. A model of
details whose far level is only a stub (the reliefs of the Alexander Column: the column itself draws them from afar) must
still span what the near level spans, or it counts as tiny or hidden and never gets near. The software viewers do not show this.

**The kit eagle** (`kit/beast/eagle.js`) has broad blunt feathers in three or four clear rows, scales on the breast, feathered neck and thighs. `wing({ rows })`
of `wing.js` takes the rows as a table, the quills first: `[from, to, count, length, width, angle at the shoulder, at the tip, segments]` (`ROWS`).

**A basin.** The ground of the city is level and a model cannot cut it. `meta.basin` (rings in the frame of the model) turns the land
inside into river before any system reads the tile: ground height, swimming, water, embankment and railings all follow. The model
owns what stands in it: the walls round the opening, their parapet, the stair, the collision (`palace-pier/stair.js`).

### 11.6 A bust, step by step

A bust is all face, seen from 1.5 to 3 m at the height of the eyes. Fourteen are done, each file `scripts/garden-statues/statues/<name>.js`: `trajan`, `camilla`, `suffering`, `laurel`, `irony`, and with the second round `august`, `general`, `roman` (armour and mantles),
`domna`, `caesonia`, `plenty` (women with loose hair), `elder`, `apollo`, `bacchus` (beard, crown, grapes); of ЛС-13 there is a study of the head (`laughter.js`). Sheets of all, photograph beside ours: `.shots/busts/<name>.png`.
The manuals are the headers of `scripts/garden-statues/lib/head/index.js` (a head from marks on a photograph), `lib/head/hair.js` and `lib/bust.js` (breast, cloth, cut); `bust.mjs` is the only viewer needed. No browser before the last step.

| step | what | with |
|---|---|---|
| 1 camera | mark the corners of the lowest slab of the socle on `mainfoto`, below and above, the height of the foot of the marble and of the top of the head: `node scripts/garden-statues/camera.mjs --size= --height= --yaw= --fl= --fr= --FL= --FR= --foot= --top=`. Nobody published the size of a socle, so it is searched together with the camera (a second, 3 pixels are good); it prints the line for `CAM` and the measures for `socle`. The search starts from pitch 5.5 and 2.85 m, where the museum stood each time, and is held there softly: without that it runs to a camera at half the distance that fits as well and is wrong. `yaw` 0 for most, −28 to −30 for ЛС-7 and ЛС-17. No socle in the picture (the old men on pillars): the header of the command says what to do | `camera.mjs` |
| 2 marks | an enlargement with `bust.mjs <name> --mark=x0,y0,x1,y1 --zoom=3` (two opposite corners); corners of eyes and mouth, wings and tip of the nose, chin, ears as marks; lids, brows, lips and the jaw line as lines, both halves; **the skull or the hair as an outline (`skull`, `hair`) and the temples**, or the head comes out as narrow or as high as the master's. A head that the photograph shows from the side gets a **second photograph** (`foto_1`, `foto_2`: a dozen marks do): from one picture nobody knows how far the far cheek, the brow and the chin stand out, and the front view is a guess | `PERSON.photos` |
| 3 head | `--head --marks --views=photo,0,50`: seconds a round. The fit prints what it misses in millimetres of the head: 0.7 to 1.1 mm is what these have, more than 1.5 mm or a line under FAR OFF is a wrong mark; `mean bend` over 15 mm: the pose is wrong or the skull is missing. Then compare with the photograph: width of the face, brow over eye, nose to mouth, line of the mouth. Then the strokes, brow and frown first; look at every one under `--light=noon` from the front as well | `person`, `chisel` |
| 4 hair | `--cell=3 --views=photo,50`: a minute a round. First the hair line off the photograph (`lineOf`, both temples: it makes half of the likeness), then the mass, then the locks that one sees, drawn as they lie (`drawn`, `curls` with a `list`), then the rest in their kind. **Nothing may lie in front of the hair line**: `aim` and `curls` take it as `line` and leave out what would hang on the face. Beard: `beardLine`; hat: `cushion`, with its outline marked all round | `hair.*` |
| 5 breast | `torso` with its pit of the neck where the photograph has it; `silhouette` from the outline of the bust; `sideCut`, `planCut`, `bowl` and, when the camera looks from the side, `frontCut`; then the cloth (`mantle`, `swathe`, `tunic`, `cuirass`, `knot`) and the back (`hang` or `hollow`). Pixels of an enlargement must be turned back before they go to `CAM` (`Q` in `irony.js`) | `lib/bust.js` |
| 6 cast | coarse first: `--cell=5 --light=noon --views=photo,0/3/1.1/0/0.42/0,-90/3/1.1/0/0.42/0,90/3/1.1/0/0.42/0,180/3/1.1/0/0.42/0`. **Front, both sides and back in noon light, always**: the photograph shows one side, people walk round. Look for arms that end in flat slabs, hollow flanks, a sawn underside, pleats like a shell. **Then the head close by from ±60 and ±90** (`60/3/0.42/0/0.5/0`: `yaw/pitch/span/x/y/z`): locks that were drawn on the photograph and landed on the wrong depth stand out there as horns, black slits show there, and from the front both are invisible. Then `--final=.shots/<you>/<name>.vws --cell=2.6 --threads=2` with the same views: about 0.5 million vertices | `lib/cast.js` |
| 7 recipe | `--recipe --height=<the height the cast printed>` writes `sculpts/<name>.sculpt.json`; shares of hair and breast from `RECIPE` of the module, the boxes of eyes, lips, nose from the head itself. It warns when less than 7 000 (near) or 1 900 (mid) triangles are left for breast and cloth: then the folds vanish at the change of level; take from hair and fringe. In `lite` hair and breast regions give way by themselves until the body has 3 600 (with 2 400 the whole mantle of ЛС-63 was gone while `mid` still had it): look at `lite` too, it is the near view on low and medium | `lib/head/regions.js` |
| 8 pack | `node scripts/pack-statue.mjs src/cities/spb/landmarks/summer-garden/sculpts/<name>.sculpt.json --source=<vws>`: near 32 000, lite 14 000, mid 4 500 triangles, far 160 as code (the recipe asks for a little less: the packer may end some triangles over). Look at the packed near, lite and mid level: `bust.mjs <name> --from=…/sculpts/<name>.mid.vws` | §11 |
| 9 wire | in `specs.js`, in the line of the bust: `sculpt: '<name>'`, `socle: { h, w, plinth, cap, waist, text }` in metres and shares of `w` (`socle: false`: none), `cap: 'roll' \| 'step' \| 'slope'` for the moulding of the granite block under it, `flutes: true` for the short fluted pillars of the old men; and a model file `summer-garden-statues-<name>.js` like Trajan's. **That is all**: `GROUPS` of `statuary.js` and the tests read `specs.js` | `summer-garden/socle.js` |

**Several authors at once.** Everything of a bust is in files of its own but its one line in `specs.js`: change that line with a small edit, never rewrite the file. A fault of the library is told to whoever keeps it (all busts already packed stay as they are; packed again
they would change with it), not patched around in ten busts. When the last bust of an alley has its model (alley `b` is only busts: 45, 50, 57, 59), its file `summer-garden-statues-b.js` goes.

**Budget.** 32 000 / 14 000 / 4 500 / 160 triangles, all files about 0.28 MB, so that 48 of them stay below 14 MB. Do not raise the far level: a bust is 29 pixels tall where it begins, and it is drawn for every bust of the garden from everywhere in the centre
(with 90 the neck is a stick, 500 were one to a pixel). `BUST_RANGE` in `statuary.js`
changes near to mid at 8 m and mid to far at 20 m (times the preset).
The recipe of a bust carries `even: true` (`bust.mjs` writes it): the packer then leans normals that a coarse triangle turned away back to their neighbours, or the mid level shows black triangles beside straps and hems. A recipe without the key packs as it always did.
A cast is dense where nobody sees it unless the recipe says otherwise: half of the near triangles belong to the head, a quarter of them to eyes, lips and nose.

**Time** of one agent, measured on these: marks to a face one knows again 5 to 10 minutes, hair 5 to 10, breast and cloth 10 to 20, wiring and test 3. A coarse cast takes 1 to 2 minutes on a free machine and 3 to 5 when eight agents share it,
the final cast 3 and 7 to 13, packing 1 and 4: run them in the background and mark the next head meanwhile. Two rounds through step 6 are normal, three for a beard or a hat.

**What the next ones need: which file has it, and what went wrong there first**

| wanted | how | look at |
|---|---|---|
| **cuirass** (ЛС-4, 37, 51, 82, 83, 87) | The plate is the breast itself, grown and cut by the lines of the photograph: `intersect(offset(flesh, 0.0036), silhouette(CAM, polygon, [0, 0.25, 0.08], 0, { round: 0 }), 0.001)`. Its neck edge comes off the picture, not from `cuirass({ neck })`. Borders, meander, straps: `trim(plate, points of CAM.onto)` **on the finished plate**; a strap begins behind the shoulder, over 4 mm it is a board; a meander wants cells of 3.4 mm or less or it closes when packed. `CAM.onto` answers `null` for a pixel that misses: filter | `august` (square neck, broad worked shoulder straps), `roman` (scalloped collar, leather sleeve) |
| **heavy mantle, a fan of folds, a knot or a brooch** | A sheet whose height grows from the pin to the edge (8 to 25 or 30 mm, `lib/relief.js`), clay under its free edge; a great knot is five fat rolls over one another with `crease` between them. Arms get falls of cloth too: laps by side coordinates `{ t, y }` (`t` 90 her left arm, 180 the back, 270 the right arm), or they are smooth boxes from the side | `august`, `general`; falls on the arms: `domna`, `plenty` |
| **diadem** (none left; also for bands with a jewel) | `diadem()`: a sheet bent round the head, thickest at its rim, its ornament thin cords (1.3 mm) a third sunk in. Hair is combed over its lower edge, or it stands on the head like a lid | `domna` |
| **crown with rays, standing leaves** (ЛС-21, 34) | `leaf` through three points or more in the air (`free`), `out: face` for those over the forehead, one stem round the head that carries them; a region of its own in the recipe (2 300 near) | `apollo` |
| **wreath of laurel or grapes** (ЛС-35, 37, 43, 84, 87) | Laurel lies: broad thin leaves with `{ bent: true }` on the hair in two rows, clay (`limb`) in the gap between wreath and temple. Vine: `blade` with teeth, ribs and a cup, each with a tilt of its own; grapes are egg-shaped, 18 mm, each bunch round a core of clay, never strung on the outside; a heavy bunch by the ear hangs from a stem of clay as thick as itself | `general`; `bacchus` |
| **long beard** (ЛС-14, 34, 69, 90) | Not relief. Limbs from both ears down the jaw, a heap of soft limbs from the chin to the breast, on it 25 to 30 locks drawn one by one as they lie (`strand`, each with a full core), a few drilled holes. A lock starts where hair is: **print the depth of its points once**; a first point that falls on the cheek or the hat 40 mm in front of the second makes a horn | `elder` |
| **soft hat, beret, turban** (ЛС-13, 14, 39, 40, 89, 90) | `hat` (`lib/head/hat.js`): one height field round the head from the outlines of one or two photographs, edge line, puff, folds as strokes. `cushion` made a tyre of the same beret. The ear that the hat hides: `earLeft: null` | `elder` |
| **curls** (ЛС-19, 30, 32, 36, 38, 50, 86, 88) | One fat turn of a full lock (half width 0.4 of the radius) round a small drilled eye, closed behind. A thin band wound twice is a paper scroll | `apollo` (at the face), `caesonia` (all over) |
| **long loose hair on the shoulder** (ЛС-4, 21, 32, 39) | A core as wide as the outline in the photograph, laid on the breast, then the bands on it one by one off an enlargement, ending in drilled curls; `tress` with many short locks melts to a lump | `apollo`, `domna` |

**Traps**

- `~` is the figure's right side, at the left of the picture. The yaw of a fit is negative when the face turns to the right of the picture.
- Without the outline of the far cheek the face comes out too wide (draw it as `outline: { head }` from the temple down: `jaw` holds only what lies before the ear, and ЛС-16 was 13 mm too broad at the temple with it); without the lines of both lids it stares.
- Hair that falls from a turned head on the shoulder: build it on the breast (`tress`, its root from `head.to(mm)`, the rest from `CAM.onto`), in the frame of the head it swings past the shoulder. Hair that comes out from under a cap or a cloth, bunches under a beard: solids (`strand` through `free`), drawn in the photograph one by one; relief hides under the cap and a face without them looks like a mask in a hood.
- A corner of an eye that the nose hides must be neither marked nor drilled: the hole lands on the bridge.
- The skin of the neck ends at y = −226 mm; nothing may be cut deep below −196, or the end folds and tears a slit into the breast.
- The photograph shows one side. A bust photographed from the side needs `frontCut`, or the hidden side stands out like a sack; every bust needs `planCut`, or its arms end in flat slabs (`{ rear: true }` when only the back stands out like a board: Trajan).
- Big soft shapes of cloth (a sack of a cloak, a puffed sleeve, a shoulder in a mantle) are bodies: `limb` through points on the breast (`CAM.onto`), joined with 0.005 to 0.015, the creases drawn into them with `furrow`. `swathe` is for folds and edges; a sack made of its rolls looks like coils of rope (ЛС-16).
- Folds of the back show only if the flesh ends in front of them (`before(z)`). Behind a thin `mantle` they come from `backCloth`; `hang` alone cuts slits into the sheet.
- A pixel under the chin falls on the neck. A beard is a `mass` with `beardLine` first (it carries the outline), locks lie on that mass (`G: B`); what hangs free of the head (the great lock under the chin, the end of a cap) is a solid: `strand` or `roll` through `free`, which takes a pixel at a depth you name.
- Curls on the face, or glued on a cheek: a curl was drawn without the hair line. Curls like marbles: `boss` all over the head; use `curls` (relief) and single `hook`s. Hooks like rings of wire: too thin, or standing off the hair; `thick` 0.7 and deeper.
- Leaves like planks: `leaf` wants three points or more that follow the head.
- The nose is the first thing one sees wrong: a nostril drilled through the tip, a shadow like a moustache under it. The master and `drill: [{ head: 'nostril' }]` have it right now; do not give radii of your own, and do not push `n5.0` out for a face seen from the front.
- A shaved or bald head wants no hair relief at all, only 0.4 mm of unevenness: strokes read as a scaly cap, single nicks as scars (ЛС-17).
- Curls far from the forehead go to lumps when `hair` holds them all: give the side people see a region of its own (`curls` of the laurel).
- The shares of all regions together stay below 85 percent of a level (11 900 of the 14 000), or the packer goes over the budget.
- A thin sheet (`mantle`) wants clay right under it, or the cut opens holes beside the neck.
- Triangles of two overlapping regions of a recipe belong to the first: small boxes first.
- Judge a face under even light and under `--light=side`; a mask looks right under even light.
- **A face that is broad and dull below**: the chin was marked once. `g7.10` is the lowest edge, `g6.10` its front, `g8.7` to `g9.6` the jaw from the ear to the chin, both halves: with those marks the likeness came in one round for all nine.
- A brow is a wide soft crest with a hollow under it (points `e5.2`, `e5.1`, `e5.0` lead it into the nose), not a thin stroke: that is a worried or a painted brow. A lower lip that runs out to a wedge: `lips: { full: 1 }`.
- **Black slits** where thin cloth leaves the body or a lock nearly touches the neck: `mortar(f, boxes)` before `worked`, a box for every black line, 2 cm wider than the line looks: a pocket goes on under the skin beyond it, and where that skin is thinner than a cell the cast has a black hole. Look for black spots at eight sides of the packed bust. Whatever is laid on the breast later with `CAM.onto` is laid on the breast *without* the mortar.
- The hair line of the side that the camera hardly sees is a guess: take that of the other side mirrored. One wrong point at the far temple hung a flap over the forehead of ЛС-64. `lineOf` leaves out a point that makes a notch and says so: move that pixel off the edge of the head.
- A moustache of shadow on a smooth face: the strip of skin between the edge of the red (`m3`) and the ring above it (`m4`) stands before the line from `m3` to `m5` beside the corners, faces down and lies dark under the noon sun. `lips: { clear: 1.7 }` lays it straight and brings the edge of the red forward (ЛС-63). A `cheek` stroke that ends beside the corner of the mouth, `m` and `nl` strokes there deepen it: keep the cheek two fingers off the corner. Judge the mouth in `--light=noon`, the light of the photograph hides it.
- A lock that hangs free is seen from behind too: a bare core looks like an arm. Wind strands round it (`apollo.js`, `wind`).
- A photograph gives the place of a lock, not its depth. On the far side of a head put locks by azimuth and height (`hair.lock`) or on the skin.
- The underside of the bust behind is hollowed out: `bowl`. Without it the back hem is sawn off straight.
- The mid level (8 to 20 m) loses borders, lapels and brooches first. Each wants a region with a mid share (90 to 450) of its own.
- The renders are cached by path in some viewers: write every picture to a new name.

**The 48 busts of the garden.** The words on head and shoulders were taken from small pictures: they help to choose an example, **the photographs decide** (ЛС-19 stood here with a cap and a fringe; it is a veil and a panther's skin). Look at all of them, large,
before the first mark. ЛС number of the museum; `#` the index in `specs.js`, `statues.js`; what is on the head and on the shoulders (left and right are the figure's);
folder of the photographs under `.shots/w3h-refs/summer-garden/` and how many (`mainfoto` is the one to measure); lettering of the socle; height of the marble in metres;
the example to begin from, head; breast.

| ЛС | # | name | head | hair | shoulders | photographs | socle | h | begin from |
|---|---|---|---|---|---|---|---|---|---|
| 4 | 67 | Женщина в панцире (Амазонка) | f, turned up to left | long wavy hair loose on the shoulders | cuirass with scale armour at the lower edge; mantle over the shoulders knotted at the chest | `ls04-zhenschina-v-pancire-amazonka` 1 | – | 0.69 | camilla + lock of apollo; august |
| 7 | 87 | Траян | m, frontal | short cropped fringe, clean-shaven | tunic and paludamentum draped from the L shoulder | `ls07-trayan` 3 | TRAIANO | 0.765 | DONE trajan |
| 10 | 85 | Римский император Август | m, frontal, slight turn to left | short hair, young, clean-shaven | cuirass with a mantle knotted at the R shoulder | `ls10-rimskiy-imperator-avgust` 3 | AVGVSTO | 0.67 | DONE august |
| 13 | 52 | «Старик» ( «Смех»?) | m, slightly to right, laughing, mouth open | soft beret tilted to left, short beard | open collar, mantle with buttons | `ls13-starik-smeh` 3 | – | 0.8 | HEAD BEGUN laughter; a shirt with a frill, `swathe` |
| 14 | 53 | «Старик» («Внимание»?) | m, slightly to right, mouth open, frowning | soft turban-like cap, long beard | shirt; cloak knotted at the chest with a big knot at left | `ls14-starik-vnimanie` 3 | – | 0.74 | elder, `openJaw`; `knot` |
| 15 | 79 | Двуликий Янус | m, frontal (two faces) | short curly hair; a clean-shaven face and a bearded face back to back | small herm-like chest | `ls15-dvulikiy-yanus` 3 | – | 0.56 | trajan + irony; `torso` |
| 16 | 46 | Старик (Ирония?) | m, slightly tilted, sly smile | soft beret with a flap, curly beard | heavy cloak gathered at the chest, chest bare | `ls16-starik-ironiya` 3 | – | 0.745 | DONE irony |
| 17 | 47 | «Старик» (Страдание) | m, tilted up to left, mouth open | bald, gaunt | emaciated chest with ribs showing; cloak off the shoulders | `ls17-starik-stradanie` 3 | – | 0.715 | DONE suffering |
| 19 | 27 | Агриппина | f, turned to right, near profile | curly hair under a cloth laid over the head: gathered in a bunch behind her left ear, one end down along her right cheek onto the shoulder | an animal's skin round the shoulders, its paws knotted on the breast, ragged edge with spots; a mantle below | `ls19-agrippina` 3 | AGRIPPINA | 0.735 | caesonia + `hat`, `free`; `swathe` + `knot` |
| 20 | 9 | Вакх | m, turned to left, smiling | rich wreath of vine leaves and grapes | nude shoulders, drapery across the chest | `ls20-vakh` 3 | – | 0.55 | DONE bacchus |
| 21 | 66 | День | f, frontal | long curly locks; crown of short rays | drapery across, one breast bare | `ls21-den` 2 | – | 0.72 | apollo; camilla |
| 22 | 14 | Юноша в лавровом венке / Аполлон | m, turned sharply to left, looking up | laurel wreath on curly hair | nude chest; mantle knotted at the R shoulder | `ls22-yunosha-v-lavrovom-venke` 3 | – | 0.76 | DONE laurel |
| 30 | 15 | Благородство | f, frontal, slightly to right | short curls | mantle draped from the shoulders | `ls30-blagorodstvo` 3 | – | 0.685 | caesonia; plenty |
| 31 | 28 | Женщина в драпировке | f, turned to right in profile | hair in a low knot | drapery of dark grey-blue veined marble, white head and neck | `ls31-zhenschina-v-drapirovke` 3 | – | 0.6 | domna; plenty |
| 32 | 50 | Женщина с локонами | f, turned and tilted to left | curls with small flowers, long locks on the shoulders | breasts bare, mantle across below | `ls32-zhenschina-s-lokonami` 3 | – | 0.74 | caesonia + lock of domna; plenty |
| 33 | 37 | Камилла | f, turned to right | hair piled into a tall topknot with a ribbon | mantle slipping, L breast bare | `ls33-kamilla` 3 | CAMILLA | 0.74 | DONE camilla |
| 34 | 20 | Старик в короне | m, turned to left | open crown, long beard | bare chest; cloak gathered on the L shoulder with a knot | `ls34-starik-v-korone` 1 | – | 0.75 | elder + crown of apollo; suffering + `knot` |
| 35 | 74 | Римский император | m, turned to left | laurel wreath, short hair, young | tunic, toga folds from the L shoulder | `ls35-rimskiy-imperator` 1 | – | 0.65 | general; general |
| 36 | 21 | Женщина с драгоценной цепью | f, frontal | tight curls | gown with a heavy jewelled chain across the chest in two loops, brooches on the sleeves | `ls36-zhenschina-s-dragocennoy-cepyu` 3 | – | 0.72 | caesonia; `tunic` + chain of caesonia |
| 37 | 26 | Римлянин / Нерон (?) | m, frontal | laurel wreath; heavy, frowning face | cuirass with shoulder lappets and a gorgoneion, paludamentum over the L shoulder | `ls37-rimlyanin` 3 | – | 0.75 | general; august |
| 38 | 5 | Женщина в плаще / Курфюрстина Бранденбургская | f, frontal | ringlet curls of the 1690s with a jewel | broad mantle swirling round the shoulders | `ls38-zhenschina-v-plasche` 3 | – | 0.61 | caesonia; plenty |
| 39 | 84 | Женщина в восточном уборе | f, turned to left and down | tall folded cap (turban) with a brooch, long locks | chemise slipping, one breast bare | `ls39-zhenschina-v-vostochnom-ubore` 1 | – | 0.63 | domna + `hat`; domna |
| 40 | 3 | Амазонка Ипполита | f, looking up | helmet-like cap or head cloth | L breast bare; round boss (shield or orb) in front of the chest | `ls40-amazonka-ippolita` 1 | – | 0.66 | camilla + `hat`; plenty |
| 41 | 19 | Юноша | m, turned to left | short curly hair | mantle knotted at the R shoulder, chest half bare | `ls41-yunosha` 3 | – | 0.66 | laurel; bacchus |
| 42 | 65 | Женщина в диадеме (Юлия Домна) | f, turned to left, slight down tilt | tall crescent diadem over waved hair | chemise with an embroidered edge, breasts partly bare, mantle across in deep loops | `ls42-zhenschina-v-diademe-yuliya-domna` 3 | – | 0.75 | DONE domna |
| 43 | 71 | Александр Македонский | m, turned to left | crested Attic helmet with a laurel band | heavy mantle wrapped round the shoulders | `ls43-aleksandr-makedonskiy` 3 | – | 0.775 | general + `cushion`; general |
| 50 | 69 | Мария Казимира | f, frontal | short tight curls | 17th-century gown with a lace collar, bows, puffed sleeves and a fur-lined mantle | `ls50-mariya-kazimira` 2 | – | 0.86 | caesonia; `tunic`, `knot` |
| 51 | 75 | Ян Собеский | m, frontal, slightly to right | cropped hair, moustache | ornate scale cuirass, fur-trimmed cloak, ribbon | `ls51-yan-sobeskiy` 2 | – | 0.8 | trajan; august |
| 52 | 73 | Юноша (Аполлон?) | m, turned to right | hair knotted on top | mantle wrapped round, chest half bare | `ls52-yunosha-apollon` 3 | – | 0.7 | camilla; laurel |
| 53 | 72 | Римский полководец | m, turned to left | laurel wreath; lean, older face | tunic and paludamentum pinned with a round brooch at the L shoulder | `ls53-rimskiy-polkovodec` 3 | JULIO CESARE | 0.81 | DONE general |
| 54 | 29 | Неизвестная женщина / Портрет молодой женщины | f, garden copy: turned to right in profile (museum photo: frontal) | museum: hair parted with a band; garden copy (Commons): hair bound in a cloth like a turban | tunic and mantle pinned at the shoulders, mantle wrapped across and over the R shoulder | `ls54-neizvestnaya-zhenschina` 3 | – | 0.77 | camilla; `tunic`, mantle |
| 55 | 57 | Римлянин | m, frontal | short curled (bowl-cut) hair, young | cuirass with a scalloped collar, mantle over the L shoulder | `ls55-rimlyanin` 1 | – | 0.74 | DONE roman |
| 62 | 64 | Цезония | f, turned to right and down | curly hair with a loose lock, earring | mantle with one breast bare, jewelled chain (baldric) across the chest, brooch | `ls62-cezoniya` 3 | CAESONIA | 0.72 | DONE caesonia |
| 63 | 13 | Аполлон | m, frontal | long curly hair, laurel crown with rays | mantle with a brooch | `ls63-apollon` 3 | APOLLO | 0.76 | DONE apollo |
| 64 | 45 | Изобилие | f, turned to left | hair swept up into a tall crest | mantle, R breast bare | `ls64-izobilie` 3 | COPIA | 0.75 | DONE plenty |
| 69 | 2 | Военачальник | m, turned to left | plumed crested helmet with cheek pieces, beard | bare chest, mantle knotted at the chest | `ls69-voenachalnik` 3 | – | 0.81 | elder + `cushion`; suffering |
| 80 | 44 | «Старик» | m, frontal, earnest | soft flat beret, long wavy beard | buttoned coat with a cloak | `ls80-starik` 3 | – | 0.72 | DONE elder |
| 81 | 40 | Весна | f, turned to left | hair knotted with a flower | broad mantle wrapped across the bust from the R shoulder | `ls81-vesna` 1 | – | 0.7 | camilla; mantle |
| 82 | 12 | Герцог Бранденбургский | m, frontal | long curly full-bottomed periwig | plate armour, lace jabot, sash | `ls82-gercog-brandenburgskiy` 2 | – | 0.63 | laurel (periwig); august |
| 83 | 59 | Вельможа | m, frontal | 18th-century wig with side rolls | mantle over armour or a coat | `ls83-velmozha` 2 | – | 0.65 | laurel (side rolls); august |
| 84 | 68 | Римский император | m, turned to left | laurel wreath; gaunt face | tunic with toga folds, ornamented shoulder strap | `ls84-rimskiy-imperator` 2 | – | 0.66 | general; general |
| 85 | 8 | Молодая женщина | f, slightly to right | hair in a knot | drapery of pink-ochre veined marble, white head and neck | `ls85-molodaya-zhenschina` 3 | – | 0.685 | camilla; mantle |
| 86 | 16 | Молодая женщина | f, frontal | hair piled high in curls with a topknot | chemise with a gathered neckline and a mantle across | `ls86-molodaya-zhenschina` 3 | – | 0.72 | plenty; `tunic` |
| 87 | 76 | Римский император / Септимий Север (?) | m, bent down to right | short curly fringe, laurel wreath | cuirass with a square neck panel, mantle | `ls87-rimskiy-imperator` 1 | – | 0.69 | general; august |
| 88 | 38 | День | f, turned to left and tilted | curly hair piled up | chemise slipped, both breasts bare | `ls88-den` 3 | – | 0.76 | caesonia; domna |
| 89 | 10 | Коринна | f, turned to right | hair wrapped in a cloth cap with a band | mantle wrapped across the shoulders, square sleeve end at right | `ls89-korinna` 3 | – | 0.58 | camilla + `hat`; mantle |
| 90 | 56 | «Демокрит» | m, bent | cloth hood over the head, long tangled beard | cloak knotted at the chest | `ls90-demokrit` 2 | – | 0.575 | elder + `hat`; `knot` |
| 91 | 58 | Молодая женщина | f, turned to left and up | hair up with a band | gown with puffed shoulders, mantle across | `ls91-molodaya-zhenschina` 1 | – | 0.67 | camilla; mantle |

`cuirass` as it comes from the library (cut square or round, with a border) is a beginning; the plates of ЛС-10 and ЛС-55 were cut by the photograph as told above, and what is told of one man alone (a gorgon, scales, a lace collar) is drawn on top. Hair that falls on the shoulder is `tress` (`short: 1` curls one over the other: ЛС-22; without it long locks, wanted by ЛС-4, ЛС-21, ЛС-32). Not tried at all: a helmet with a crest (`cushion` for the bowl, `free` + `strand` for the plume).
ЛС-13 still wants his beard (`beardLine`) and the ear that the hat folds down.

### 11.7 High reliefs and portraits: Krylov and Pushkin

`scripts/monuments/krylov/{front,right,back,left}.js` are four walls of beasts in the round, 2.2 m wide each, `scripts/monuments/krylov.js` and `pushkin.js` the men.

- **A relief is modelled in the pixels of a frontal photograph.** Every side has a `CAM` `{ x0, yc, s, d, vc }` (middle of the wall in pixels, pixels to a metre, how
  far the photographer stood) and a pen `q(x, y, w)`: the point that the pixel shows, `w` metres out of the wall
  (the perspective of the photographer is taken out by the pen: `d` tells how far away he stood).
- **A side is a file.** Its recipe has no `fit`: metres and origin (the middle of the foot of the wall) stay those of the clay, the model turns it by 90° a side.
  53 500 triangles a side (a share of its own for every head, 11.12) leave edges of 2 cm; what is smaller lives in the normals, so leaves are 5 mm thick and larger than nature. Cell 6 mm: 1 M vertices is the end of the caster.
- **Library:** `scripts/monuments/lib/fauna.js` has heads (`bearHead`, `sheepHead`, `lionHead`, `birdHead`, `monkeyHead`, `longHead` …), coats (`shag`, `wool`), `leaf`, `sprigs`,
  `grapes`; `lib/letters.js` raised Roman capitals; `lib/match.mjs` finds the camera of a photograph from marks for a figure that stands high over it.
- **Lines on a face go in last.** `S` in `headLocal` lays a stroke on the surface as it is at that moment; a furrow measured on the bare skull and cut after the cheeks
  have grown runs under the skin and leaves a tunnel.

### 11.8 A crowd round one core: the monument to Catherine II

Ten persons, three ornaments and the stone of one monument (`scripts/monuments/catherine.js`, model `catherine-monument.js`):

| part | what it does |
|---|---|
| `scripts/monuments/catherine/poses.js` | joints of the nine and the **cameras of the photographs**, both solved from points marked in several pictures; `cast.mjs <part> --photo=m126;p49` draws a clay through the same lens as the photograph |
| `scripts/monuments/lib/court.js` | a man of the 18th century dressed: waistcoat with skirts, open coat with braid, tails, breeches with a band, stockings or boots, sash, stars, jabot, wig (`rolls`, `queue`, `drawn`, `strands`); everything follows the skeleton, so a seated and a standing man use the same words |
| `scripts/monuments/lib/gown.js`, `ornament.js` | Dashkova and the empress with her train; bracket, garland, cartouche |
| `scripts/monuments/catherine/bake.mjs` | cast, rays, levels; `--pack <part>` alone tunes the triangles |

The figures share one frame (z = out of the axis at the azimuth of the man, y = 0 on the bronze ring), so the model only turns each file to its
azimuth. **Look at the whole through the lens of a photograph before the last bake**: single figures were right one by one, but only the
view from behind showed that the empress's train falls over the cornice and covers the back of the core.
The four lanterns that the map has round the monument are cleared (`meta.clear`) and drawn as the real candelabra with light of their own (`meta.lamps`).

### 11.9 Captains on pedestals: Suvorov, Kutuzov, Barclay, Lenin, the seated Peter, Saint Vladimir

`scripts/monuments/{suvorov,suvorov-genii,kutuzov,barclay,lenin,peter-shemyakin,peter-hands,saint-vladimir}.js`, one module a cast; levels beside the models
`suvorov-monument.js`, `kazan/parts.js`, `finlyandsky-lenin.js`, `peter-shemyakin.js`. Bake: `scripts/monuments/cast.sh <module> <recipe.sculpt.json> <cell mm>` (dense mesh and rays stay
in `.cache/monuments/`, so `pack-statue.mjs` alone tunes the triangles).

- **The camera first, the clay second.** `lib/fit.mjs <marks>.json` finds the cameras of photographs from points of a rough figure (their places only guessed), `lib/solve.mjs` the same for a
  statue seen from far below. The marks are committed (`*.marks.json`). With `VIEWS` made of these cameras (`cut(P, x0, y0, x1, y1)`) `sculpt.mjs --preview` draws the clay in the very crop of the photograph,
  and a joint is moved by pixels, not by taste. One frontal photograph is enough for a figure in a niche (`P(px, py, z)` in `saint-vladimir.js`), its depths are then a guess.
- **`lib/general.js`** dresses a general of 1812: `collar` with oak leaves, `stock`, `epaulette`, `star`, `crossOf`, `boot`, `baton`, `staff`, `eagle`, `heap` of banners; and small tools: `onto`
  (point of the skin along a ray), `roundOf`, `pleat`, `ribs`, `net` (rows of points to a sheet). `lib/recipe.mjs <module>` prints the boxes of the face for a recipe.
- **A part of another colour is a cast of its own.** The hands of Peter are rubbed to gold: `peter-hands.js` casts them a hair larger than the hands of the figure, the model draws them in another kind.
  A gradual tint (knees, lap) goes over the colours after `drawSculpt`: `first = g.nv` before, `g.pos` and `g.col` after (`rub()` in `peter-shemyakin.js`). The kind `patina` greens what lies deep: counter it in the tint.
- **Traps of the fields.** One `limb` round a sharp bend (a seated knee) leaves a step along its bisector: two limbs and `union(0.02, …)`. A nose shorter than the library's needs its knots further apart.
  A front cloth with u to his left, v down needs `side: -1` in `sheet`. Folds as `exp(-|d|^1.75)` read as cloth, `^1.25` as wire.
- **Mid level.** 8 000 to 12 000 triangles for a whole monument; a saint in a niche 360, no more than the kit figure he replaces, for the triangles shown round Palace Square stand at their limit.

### 11.10 Sculpture on roofs: judged from the square

Figures over 60 m away are outlines first. `scripts/monuments/roof/` (parts in `parts.mjs`, `node scripts/monuments/roof/bake.mjs <name|prefix->`) makes
those of the Winter Palace, St Isaac's, the Admiralty tower and the Exchange; the files lie in `<work>/sculpts/`.

- `scripts/monuments/lib/saint.js`: `saint({ pose, dress, mantle, hair, beard, head, legs, arms, props, seed })` returns `{ f, b }`, a draped figure of
  1.8 m in one call; poses stand, step, sit, kneel, adore, bow, lie. `lib/roof.js` has the cloth (`hanging`, `roll`, `clad`), shields, staffs, slabs.
- Few distinct figures, turned and mirrored; the list keeps neighbours unlike. Give each an outline of its own: an arm thrown up, a spear, a shield, a bent head.
- Budget by pixels: 700-1200 triangles for a statue seen at 80 m, 12 000 for a pediment of 18 figures, 100-150 for its far level. The heads keep their
  share (`marks`): a figure moved into a scene must move its marks too (`place` in pediments.js), or the thinning eats the wrong head.
- High relief in a pediment: whole figures flattened to 0.62 of their depth, a second row in low relief behind to close the gaps, everything cut at the floor.
- The sculpture is a model of its own (`isaac-sculpture.js`, `admiralty-sculpture.js`, `winter-palace-roof-*.js`) so that only what is near is dense. The
  places live in one small file (`isaac/roof.js`, `admiralty/tower.js`) that the building reads too, for its plinths. The mid level is drawn twice more
  than one thinks (shadow, other views): keep it under a sixth of the near one.

### 11.11 Stone giants: the atlantes, the rivers of the Rostral Columns, the nymphs of the Admiralty

`scripts/monuments/atlas.js` (one giant, ten times), `river/{volga,neva,dnieper,volkhov}.js`, `siren.js`, `rostrum.js`, `nymphs.js` with `nymphs/`, `gate.js`.

- `scripts/monuments/lib/river.js` is for a figure drawn over a photograph: `sketch` lays strokes of cloth, hair and muscle on the body where the picture has
  them (`cam.reach` for far cameras), `face(kind, o)` gives measured heads. `nymphs/base.js` holds the same for women: `woman()`, `fold`, `pit`, `dale`.
- **Two equal casts in one picture are a ruler.** The camera of the whole gate was found from the two groups of nymphs, already known in clay from close
  views; every other measure of the wall followed, and showed pedestals almost twice as tall as the kit had. Do this before building the stand.
- The measures of a front live in one small file (`atlantes/plan.js`, `rostral-columns/plan.js`, `admiralty/gate.js`), read by the building, by the sculpture
  before it and by the tests. The sculpture is a model of its own with its own `nearTo` (56 to 62 m).
- Two like models at far places are one factory: `rostral-columns/rivers.js`, called by `rostral-rivers-north.js` and `-south.js`.
- Pedestals of blocks: every block a quad with a shade of its own, a dark core 12 mm behind for the joints (`pedestal` in `admiralty-nymphs.js`).
- Low relief over an arch: things of a metre, modelled upright, flattened to half their depth and set by angle and radius (`on` in `gate.js`).
- Cloth pushed off a body by a clearance loses its folds: give torso cloth `clear: -0.01` and a slimmer trunk under it.

### 11.12 After the review: what made the monuments look like their originals

- **A head in a relief needs triangles of its own.** Thinned with everything else, a bear among three thousand leaves kept two hundred: a cone with two
  dents. `put()` of `lib/fauna.js` notes every head it sets (`HEADS`), `krylov/regions.mjs front|right|back|left` writes a `head-*` region for each into the
  recipe, sized by kind. Run it after any head has moved, before the bake.
- **Cloth from two photographs** (`mantle(F)` in `kutuzov.js`): one draped net (`garden-statues/lib/mantle.js`), its folds traced as laps on two pictures. Laps
  of two pictures may not cross: the kerfs cut the cloth into scraps. Trace the upper folds from one picture, the long ones from the other, and stop each set
  where the other begins.
- **An edge that climbs steeply** (`y - edge(x)`) is a field that grows faster than distance: divide it by its slope (`steep` in `kutuzov.js`), else the caster
  skips cells and the hem comes out in teeth.
- `lib/bronze.js` is for the bearded men in bronze: `beard`, `brows`, `lockHair`, `scrolls` and `volute` for ornament, `bark`, `plinth`. **`ownHands`**: `hand()` of
  `horse-tamers/lib/man.js` puts the thumb on the wrong side; ask for the other side, as `lib/bronze.js`, `lib/court.js` and `lib/gown.js` do.
- **Crumbs.** A blend of many fields can have a second zero in the air. List the connected pieces of the near file; anything over forty triangles that is not a
  part of the work is a pebble hanging before the statue (one hung before the altar of Suvorov). `tests/landmark.monuments-fix.test.js` looks for them.
- **Night.** Gilding on pale granite needs contrast from the stone, not more light on the gold: the pink stone of Suvorov takes 0.34, the gilding 0.72, both in the
  material (`k.mat(..., { flood })`).
- **A bed of flowers** (`bed()` in `catherine-monument/garden.js`): a low uneven cushion in patches of leaf and flower colour, and over it eight
  thousand heads of one small triangle (4 to 6 cm) tilted up and outwards. What failed: heads that lie flat are lines from the path; large
  folded heads (15 cm) look like scraps of paper; colours alone, blended over the mass, look like tents of cloth. From closer than three
  metres the triangles still show: a bed drawn by the grass system would be better. The planting changes with `env.dayOfYear`.
- Small letters: `g.text` keeps a line at 1.45 of the height of the capitals and has no option for it; a plate with several sizes takes one call for each size
  (`words` in `peter-shemyakin.js`).
