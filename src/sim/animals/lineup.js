/**
 * A row of posed animals for looking at the models: `ctx.world.animals.lineup([...])`.
 * Not part of the simulation: the animals stay where they are put; gaits run on the spot (a treadmill).
 */
import { CAT_POSE, Poser, RAT_POSE } from './pose.js';

/**
 * @typedef {Object} LineupItem
 * @property {'cat'|'rat'} kind
 * @property {number} [look] coat (`COAT`) or rat look index
 * @property {number} x @property {number} y @property {number} z ground under the animal
 * @property {number} [yaw] compass heading, radians
 * @property {string} [pose] cat: stand sit loaf sphinx stretch crouch wash walk trot gallop;
 *   rat: stand situp crouch scurry trot bound swim
 * @property {number} [speed] m/s for a gait (default by pose)
 * @property {number} [lookYaw] @property {number} [lookPitch] head turn, radians
 * @property {number} [ears] 0..1 flattened @property {number} [eyes] 0..1 open @property {number} [scale]
 * @property {number} [seed] 0..1 @property {number} [tailUp] 0..1 @property {number} [sniff] 0..1
 * @property {number} [phase] pins the gait cycle (0..1) for still pictures
 */

const CAT_SPEED = { walk: 0.8, trot: 2, gallop: 8 };
const RAT_SPEED = { scurry: 0.8, trot: 0.8, bound: 2.5 };

export class Lineup {
  constructor() {
    /** @type {Array<{it: LineupItem, poser: Poser}>} */
    this.items = [];
  }

  /** @param {LineupItem[]} items */
  set(items) {
    this.items = (Array.isArray(items) ? items : []).map((it, k) => {
      const kind = it.kind === 'rat' ? 'rat' : 'cat';
      const poser = new Poser(kind, it.seed !== undefined ? it.seed : (k * 0.618) % 1);
      const pose = it.pose || 'stand';
      if (kind === 'cat') {
        const P = { stand: 0, walk: 0, trot: 0, gallop: 0, sit: 1, loaf: 2, sphinx: 3, stretch: 4, crouch: 5, wash: 6 };
        poser.setPosture(P[pose] !== undefined ? P[pose] : CAT_POSE.STAND);
        poser.speed = it.speed !== undefined ? it.speed : CAT_SPEED[pose] || 0;
      } else {
        const P = { stand: 0, scurry: 0, trot: 0, bound: 0, swim: 0, situp: 1, crouch: 2 };
        poser.setPosture(P[pose] !== undefined ? P[pose] : RAT_POSE.STAND);
        poser.speed = it.speed !== undefined ? it.speed : pose === 'swim' ? 0.4 : RAT_SPEED[pose] || 0;
        if (pose === 'swim') poser.swim = 0.045;
        if (pose === 'bound') poser.tailStraight = 1;
      }
      poser.lookYaw = it.lookYaw || 0;
      poser.lookPitch = it.lookPitch || 0;
      poser.ears = it.ears || 0;
      poser.eyes = it.eyes !== undefined ? it.eyes : 1;
      poser.tailUp = it.tailUp || 0;
      poser.sniff = it.sniff !== undefined ? it.sniff : kind === 'rat' ? 1 : 0;
      // settle the smoothing so the pose is right from the first frame
      poser.w.set(poser.wt);
      for (let i = 0; i < 40; i++) poser.step(0.05);
      return { it, poser };
    });
  }

  /**
   * Write the animals into the renderer's buckets.
   * @param {import('./render.js').AnimalRenderer} r
   * @param {number} dt
   */
  write(r, dt) {
    for (const { it, poser } of this.items) {
      const b = r.animals[poser.kind];
      const o = r.take(b);
      if (o < 0) continue;
      poser.step(dt);
      if (it.phase !== undefined) poser.phase = it.phase;
      const y = it.pose === 'swim' ? it.y - 0.045 * (it.scale || 1) : it.y;
      poser.write(b.array, o, it.x, y, it.z, it.yaw || 0, it.look || 0, it.scale || 1);
      const d = r.take(r.decal);
      if (d >= 0 && it.pose !== 'swim') {
        const s = r.decal.array;
        const L = poser.kind === 'cat' ? 0.46 : 0.25;
        s[d] = it.x;
        s[d + 1] = it.y;
        s[d + 2] = it.z;
        s[d + 3] = L * 0.32 * (it.scale || 1);
        s[d + 4] = L * 0.62 * (it.scale || 1);
        s[d + 5] = it.yaw || 0;
        s[d + 6] = 0.5;
        s[d + 7] = 0;
      }
    }
  }
}
