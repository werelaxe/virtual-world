/**
 * Horse-drawn carriages (life.md §5): stands, tours, rides. Work in progress: model inspection only.
 */
import { buildHorse } from './carriages/horse.js';
import { HorseGait, POSE } from './carriages/gait.js';
import { HorseBatch } from './carriages/render.js';

let horses = null;
let items = [];

export default {
  id: 'carriages',
  deps: ['tiles'],
  async init(ctx) {
    const model = buildHorse({});
    horses = new HorseBatch(ctx, model, 32, { shadows: true });
    for (const m of horses.meshes) ctx.scene.add(m);
    const ground = (x, z) => (ctx.world.ground ? ctx.world.ground.heightAt(x, z) : 0);
    ctx.world.carriages = {
      /**
       * Pose horses for inspection: `{x, z, yaw, gait: 'stand'|'walk'|'trot', speed, t, coat, flags, look0, look1,
       * seed, animate}`; `t` seconds of the gait before the picture.
       */
      lineup(list) {
        items = [];
        for (const it of list || []) {
          const g = new HorseGait(it.seed !== undefined ? it.seed : 0.37);
          const v = it.gait === 'stand' ? 0 : it.speed || (it.gait === 'trot' ? 3.3 : 1.7);
          const T = it.t !== undefined ? it.t : 6;
          const fx = Math.sin(it.yaw || 0);
          const fz = Math.cos(it.yaw || 0);
          const dt = 1 / 60;
          const n = Math.round(T / dt);
          const x0 = it.x - fx * v * T;
          const z0 = it.z - fz * v * T;
          for (let k = 0; k <= n; k++) {
            const d = v * k * dt;
            g.update(k === 0 ? 0 : dt, x0 + fx * d, z0 + fz * d, it.yaw || 0, v, ground);
          }
          items.push({ it, g, v });
        }
        return items.length;
      },
      horseTriangles: horses.triangles,
    };
  },
  update(dt, ctx) {
    horses.begin();
    for (const { it, g, v } of items) {
      if (it.animate) {
        const fx = Math.sin(it.yaw || 0);
        const fz = Math.cos(it.yaw || 0);
        g.update(dt, g.x + fx * v * dt, g.z + fz * v * dt, it.yaw || 0, v, (x, z) => ctx.world.ground.heightAt(x, z));
      }
      const o = horses.slot();
      if (o < 0) break;
      g.write(horses.data, o, it);
    }
    horses.end();
    void POSE;
  },
  dispose() {
    if (horses) horses.dispose();
    horses = null;
  },
};
