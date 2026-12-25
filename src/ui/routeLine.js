/**
 * The route of the `guide` system on a city plan (the map and the mini-map): the way ahead as a gold line with a dark
 * rim, the way behind left out, a flag at the goal.
 */
import { toScreen } from './mapData.js';

const _p = { x: 0, y: 0 };

/**
 * @param {CanvasRenderingContext2D} g @param {import('./mapData.js').MapView} v
 * @param {Object|null|undefined} guide `ctx.world.guide`
 * @param {{width?: number}} [opts] width of the line, CSS pixels
 */
export function drawRoute(g, v, guide, opts = {}) {
  const line = guide && guide.route ? guide.line : null;
  if (!line) return;
  const w = opts.width || 4;
  const { points, at } = line;
  let k = 0;
  while (k < at.length - 1 && at[k] <= line.along) k++;
  const t = k > 0 && at[k] > at[k - 1] ? (line.along - at[k - 1]) / (at[k] - at[k - 1]) : 0;
  const a = Math.max(0, k - 1);
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  toScreen(v, points[2 * a] + (points[2 * k] - points[2 * a]) * t, points[2 * a + 1] + (points[2 * k + 1] - points[2 * a + 1]) * t, _p);
  g.moveTo(_p.x, _p.y);
  for (; k < at.length; k++) {
    toScreen(v, points[2 * k], points[2 * k + 1], _p);
    g.lineTo(_p.x, _p.y);
  }
  g.lineWidth = w + 2.5;
  g.strokeStyle = 'rgba(22, 24, 44, 0.9)';
  g.stroke();
  g.lineWidth = w;
  g.strokeStyle = '#e9b949';
  g.stroke();
  // the end of the line, then the goal itself (the line may stop at the pavement before it)
  toScreen(v, guide.route.to.x, guide.route.to.z, _p);
  g.beginPath();
  g.arc(_p.x, _p.y, w * 1.5, 0, Math.PI * 2);
  g.fillStyle = '#c8452f';
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = '#fff8ea';
  g.stroke();
  g.restore();
}

/** Turn the eyes of a standing player to where the route goes: it may begin behind the back. @param {{points: Float32Array}|null} route */
export function faceRoute(player, route) {
  if (!route || player.mode !== 'walk' || player.vehicle || player.attachment) return;
  const q = route.points;
  for (let k = 2; k < q.length; k += 2) {
    const dx = q[k] - player.position.x;
    const dz = q[k + 1] - player.position.z;
    if (dx * dx + dz * dz < 36 && k + 2 < q.length) continue;
    player.yaw = Math.atan2(dx, -dz);
    return;
  }
}
