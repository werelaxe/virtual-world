/**
 * The camera of a museum photograph of a bust, and the size of its socle, which nobody published: both are searched together.
 *
 *   node scripts/garden-statues/camera.mjs --size=920,1200 --yaw=-30 --height=0.765 --fl=448,1178 --fr=693,1130 --bl=317,1110 --FL=448,1112 --FR=694,1081 --BL=318,1053 --top=34 --foot=868      (ЛС-7)
 *
 *   --fl --fr --bl --br   the corners of the lowest slab of the socle on the ground as the picture shows them: front left, front right, and the back corner that is seen when the bust is turned (left or right in the picture)
 *   --FL --FR --BL --BR   the same corners at the upper edge of that slab (the slab with the letters)
 *   --foot                the height (py) at which the marble of the breast stands on the socle; --top the height (py) of the top of the head; --height the height of the bust in metres without the socle (statues.js, `h`)
 *   --yaw                 where the photographer stood as the eye tells: 0 in front, + at the figure's left; the plinth tells it: its front edge falls to the side that is nearer. 10 degrees off is still found
 *   --pitch=5.5 --dist=2.85   the museum photographed all of them from about there; the search may leave it by 2 degrees and 0.3 m (--soft=pitch,dist)
 *   --half --slab --socle     from,to of the search in metres: half the width of the slab (0.1,0.145), its height (0.04,0.07), the whole socle (0.19,0.3)
 *
 * Prints the five best answers, the camera in the frame of the bust (y = 0 where the marble stands on the socle); write the first into statues/<name>.js (`CAM`) and the measures into specs.js (`socle`). Three pixels mean is good. More than five: a corner is marked wrong (leave one out after the other), or the yaw has the wrong sign.
 * A bust without a socle in its picture (ЛС-16, ЛС-17) has nothing to search: take photo({ eye: [2.18 * sin(yaw), 0.58, 2.18 * cos(yaw)], yaw, pitch: 5.5, roll: 0, focal: 2.75 * height, size }) and move the eye until the foot and the top of the head stand
 * where they stand in the picture (statues/irony.js).
 */
import { search } from './lib/head/lookout.js';

const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('='))), nums = (k, d) => (arg[k] ? arg[k].split(',').map(Number) : d);
if (!arg.size || !arg.height || !arg.foot) { console.error('camera.mjs --size=w,h --height=m --yaw=deg --fl= --fr= --FL= --FR= [--bl= --BL= --br= --BR=] --foot=py --top=py'); process.exit(1); }
const corners = Object.fromEntries(['fl', 'fr', 'bl', 'br', 'FL', 'FR', 'BL', 'BR'].filter((k) => arg[k]).map((k) => [k, nums(k)])), [sp, sd] = nums('soft', [2, 0.3]);
const list = search({ size: nums('size'), corners, foot: Number(arg.foot), top: arg.top ? Number(arg.top) : null, height: Number(arg.height), yaw: Number(arg.yaw || 0), pitch: Number(arg.pitch || 5.5), dist: Number(arg.dist || 2.85), soft: { pitch: sp, dist: sd }, half: nums('half'), slab: nums('slab'), socle: nums('socle') });
for (const r of list.slice(0, 5)) console.log(`${r.miss.toFixed(2)} px   slab ${(r.half * 2).toFixed(3)} wide, ${r.slab.toFixed(3)} high; socle ${r.socle.toFixed(3)} high   off ${r.cam.off.map((v) => v.toFixed(1)).join(' ')}\n   ${r.cam.text.replace(/eye: \[(\S+) (\S+),/, (_, x, y) => `eye: [${x} ${(Number(y) - r.socle).toFixed(3)},`)}`);
if (list[0].miss > 5) console.log('more than 5 pixels: a corner is marked wrong, or the yaw has the wrong sign');
