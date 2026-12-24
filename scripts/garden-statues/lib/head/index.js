/**
 * A portrait head in marble from a photograph: the manual. (How a whole bust is made and put into the garden: src/world/landmark/README.md 11.6; the breast: lib/bust.js.)
 *
 * One master head (master.js: a control net of a grown head, every corner named) is bent to the marks a person reads off the photograph (fit.js finds the camera in the same reckoning), subdivided to a skin, given eyes, ears, chisel strokes and
 * hair, and handed over as a distance field that is cast with the rest of the bust. Marks are read by eye off an enlargement; nothing is taken out of a picture automatically. Examples, easiest first: statues/trajan.js (short hair), camilla.js (waves, a knot),
 * laurel.js (curls, a wreath), suffering.js (bald, open mouth), irony.js (a beard, a cap, a tilted head), laughter.js (a laugh; a study of the head alone);
 * then roman.js (a round young face), august.js, general.js (wreaths), domna.js (a diadem), plenty.js, caesonia.js (piled up hair), bacchus.js (vine and grapes), apollo.js (curls round the face, a crown), elder.js (an old man, a long beard, a soft hat).
 *
 *   const o = person(PERSON, { level: 4 })                     the skin (level 3 to look, 4 to cast)
 *   const seat = seatFrom(CAM, bareLens(o.cams[0], PERSON.photos[0].zoom), { z: -0.1 })   turn, tilt and size of the head on the bust from the two cameras; z: how far forward the ear holes stand, metres
 *   const head = headClay(o, { ...seat, neck: neckOn(pit, seat.k) })                      clay; `pit` = the pit of the neck of the breast; head.field is the distance field, head.to(mm) a place of the head on the bust
 *   closeBoxes(o, head.to), regions(o, head.to, { hair, fringe, more })                   finer cast round eyes, lips, nose; regions of the recipe (bust.mjs does both for you)
 *
 * PERSON
 *   photos: [{ file, box, zoom?, pose, marks, lines, outline, under?, dist?, sigma?, fixed? }]
 *     file, box   the photograph under .shots/w3h-refs/summer-garden, the head in it [x0, y0, x1, y1] in its own pixels. `zoom` [x0, y0, times]: the marks were read off the enlargement that `bust.mjs --mark=x0,y0,x1,y1 --zoom=times` writes; without it
 *                 marks are pixels of the photograph. Everything drawn later (strokes, pens, `aim`) uses the same pixels as the marks.
 *     pose        first guess { yaw, pitch, roll, s: pixels a mm, x, y: the pixel between the ears }. yaw NEGATIVE = the face is turned to the right of the picture; roll POSITIVE = the end of the line of the eyes at the right of the picture is the lower one;
 *                 pitch NEGATIVE = the camera looks from below or the head is thrown back (the tip of the nose goes up in the picture). 15 degrees off is still found; name what is certain in `fixed: ['roll', ...]`.
 *     marks       name: [px, py, sigma?]. `~` is the figure's RIGHT side (at the left of the picture). e1.0 inner, e1.8 outer corner of the eye, e1.4 top, e1.12 bottom of its opening; n5.0 tip of the nose, n6.0 under it, k2 the wing, k3 the foot of the wing,
 *                 n0.0 the root; m1.5 corner of the mouth, m1.0 its middle, m3.0 the bow of the upper lip, m3.10 the lower edge of the red; g7.10 the lowest edge of the chin, g6.10 its front (c4.0 is the throat, not the chin): with one of them alone the lower half of the face stays the master's; e5.2, e5.1, e5.0 the brow where it runs into the nose; '@75,28,-5' top of the ear, '@73,-33,1' its lobe, '@73,-4,3' its hole.
 *     lines       'e1.1-7': [[px, py], ...] a line along named corners in their order: e1.1-7 the edge of the upper lid, e1.9-15 of the lower (from the outer corner back), e5.2-7 the edge of the brow, g8.7-9 the jaw from below the ear to the chin and g9.6 its corner (each half), m1.1-4 and m1.6-9 the two edges of the mouth, m3.0-4 and
 *                 m3.6-10 the red of the lips. Lines tell more than marks: draw both lids, both brows and the lips of both halves.
 *     outline     { jaw | head | skull | neck | hair: [[[px, py], ...]] } where the head ends against the ground or the cloth. `jaw` holds the face up to the ear, `head` face and skull together: draw the far side of a turned head as `head` from the temple down, or the temple behind a good cheek stays centimetres too broad (irony: 13 mm, then 1). A `hair` line lies `under` mm (12) outside the skull, give or take `loose` mm (7): `reach` and `mass` fill what is left. Without the jaw of the far side
 *                 the face comes out too wide; without the skull or the hair the head keeps the height and the breadth of the master.
 *     A second photograph from another side (a dozen marks, two brows, a jaw line) is worth more than any stroke when the first shows the head from the side: suffering.js.
 *     sigma       pixels a mark may be off (1.4)
 *   push          { 'n5.0': [x, y, z] } mm known otherwise (null = free): how far the nose stands out in a photograph from the front, from any other picture or from the eye
 *   before(M), after(M, pos)   openJaw(M, degrees), shape(M, { nose, jaw, neck, brow, lips, chin }) change the master before the bend; rollLips(M, pos, { up, low }) mm that the lips swell, instead of `lips` { up: 0.9, low: 1.8, back: 1.8 } (narrow lips of a man: 0.5, 0.9, 1.4); `full` 0..1 keeps the lower lip high towards the corners, a cushion and no wedge (the young: 1); `clear` mm lays the skin over the upper lip straight, against a moustache of shadow (1.7)
 *   eye, eyeLeft, eyeRight     EYE of person.js: up 2.0 to 2.6 the edge of the upper lid over the ball (less and the eye stares), fold, iris and pupil for engraved eyes
 *   strokes       chisel strokes, drawn in the pixels of the marks (`on`) or in mm (`head`): brow, frown, bags, the fold from nose to mouth, cheek bones, furrows, wrinkles; `fold` groups. neckStrokes({ k, r, apple, pit, clav }) the neck
 *   ear           { flare, lean, roll, size, lobe, free }: SHAPE of ear.js; the ear stands where its three '@' marks say; `free` 0..1 lets the lobe hang free of the cheek; `earLeft: null`, `earRight: null`: an ear that hair or hat hides is left out
 *   drill         [{ head: 'nostril' }, { at: [px, py], r, to }] holes; the nostril has the right place and size by itself. Never drill an inner corner of an eye that the nose hides: the hole lands on the bridge
 *   hair(o)       hair.js. Always first the hair line, read off the photograph: `line = lineOf(o, [[px, py], ...], { rest, other })`; everything that grows takes it as `line`, so that no lock lies on the face. Then the kinds: Roman fringe, cropped, short (`mass` + `rows` + `pen`,
 *                 temple locks `drawn`: trajan); waved with a knot and a fan (`mass` + `drawn` waves + `tuft`: camilla); curls (`mass` to the outline with `reach`, `curls` as relief with the seen ones as `list`, `tress` for what falls on the shoulder: laurel); a wreath (`wreath` as
 *                 relief: trajan; `leaf` as solids through points on the head: laurel); bald: no more than 0.4 mm of unevenness (suffering); a beard: `beardLine`, a `mass` that carries its outline, `curls` and `drawn` locks on it, `hook` or `roll` for what hangs below (irony);
 *                 soft hats, berets, turbans, hoods: `hat` (hat.js), one skin of cloth round the head from the outlines of the photographs (elder); a stiff cap: `cushion` from the outline on the photograph, `roll` for a brim or a twist, `free` and `strand` for what hangs in the air, the locks under the chin and at the temples (irony). `boss` (a snail) only for the curls of a wig.
 *
 * Working order: marks, `bust.mjs <name> --head --marks --views=photo` until the fit misses by about 1 mm (over 1.5, or a line under FAR OFF: a wrong mark; a mean bend over 15 mm: a wrong pose) and the picture beside the photograph is the same person; then strokes; then hair at --cell=3; only then a dense cast. A likeness is lost and won in: the
 * width of the face, the height of the brow over the eye, the distance from nose to mouth, the line of the closed mouth. Change marks before you add strokes. Look at the head from the front, from both sides and from behind in noon light, not only through the camera of the photograph.
 */
export { person, EYE } from './person.js';
export { master, openJaw, shape, clearLip, rollLips, BALL } from './master.js';
export { fit, lens } from './fit.js';
export { chisel, shown, neckStrokes } from './chisel.js';
export * as hair from './hair.js';
export { ear, press, EAR, SHAPE } from './ear.js';
export { headClay, neckOn, seatFrom, turn } from './clay.js';
export { lookout } from './lookout.js';
export { regions, closeBoxes } from './regions.js';
export { hat } from './hat.js';
export { solid, globe } from './solid.js';
/** A camera of the fit in the pixels of the photograph itself, when its marks were read off an enlargement `zoom` = [x0, y0, times]. */
export const bareLens = (cam, zoom = [0, 0, 1]) => { const [x0, y0, z] = zoom; return { ...cam, s: cam.s / z, x: cam.x / z + x0, y: cam.y / z + y0, project(x, y, w, q = [0, 0, 0]) { cam.project(x, y, w, q); q[0] = q[0] / z + x0; q[1] = q[1] / z + y0; return q; } }; };
