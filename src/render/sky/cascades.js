/**
 * Cascaded shadow maps for the sun (or the moon), built from plain three.js directional lights.
 *
 * Light 0 is the real light. Lights 1..n-1 have zero intensity and only carry a shadow map; the patched light
 * loop (patches.js) picks, per fragment, the first cascade whose box contains it. Each cascade is a square box
 * in light space around a point near the camera:
 *
 *   cascade   half-size on the street   texel at 2048   refreshed
 *   0         40 m                      4 cm            every frame
 *   1         160 m                     16 cm           every frame
 *   2         640 m                     62 cm           on demand: the player left the middle of its box, the sun
 *                                                       moved, tiles arrived, timer
 *   3         2560 m                    2.5 m           on demand
 *
 * The half-sizes double with every doubling of the height above the ground (from 100 m up), so the detail
 * goes where the eye can see it. Box centres are snapped to whole texels in light space, which keeps shadow edges
 * still while the camera moves and turns.
 *
 * The near boxes lie ahead of the eye and turn with it. The far ones lie round the player: a turn of the head does not
 * move them, and they stay where they are until he is `FAR_SLACK` of their half-size from their middle (a map costs
 * 100-230 draw calls and 1-1.6 M triangles, and used to be drawn again several times in one turn of the head).
 *
 * Budget notes: only the "every frame" cascades cost draw calls each frame; the far ones re-render a few
 * times a minute while walking, at most one of them in a frame, whatever has happened (their old map stays valid
 * where it lies), and cascade 1 then waits for the next frame. By the light of the moon the two near cascades take
 * turns. While the light is too faint to cast a visible shadow (the sun just under the
 * horizon before the moon takes over, about -1.5 to -4 degrees) no map is drawn at all; they are all drawn again
 * in the first frame the light is back. Small things (street furniture, railings, pedestals) mark their meshes
 * with `nearShadowsOnly(mesh)`: they cast into cascade 0 only, where their shadow is more than a few pixels.
 *
 * In a city with hills (src/world/relief.js) the maps are drawn and read in a frame fixed to the city (`RELIEF_FIX` metres above
 * sea), not to the camera, so a far map stays right while the player climbs and the texel grid stands still: the centres are lifted
 * by the ground under the player, the depth range grows by the difference of the ground inside the box.
 */
import { DirectionalLight, Object3D, Vector3 } from 'three';
import { clamp } from '../../core/geo.js';
import { RELIEF_FIX, currentRelief } from '../../world/relief.js';

const UP = new Vector3(0, 1, 0);
const _x = new Vector3();
const _y = new Vector3();
const _z = new Vector3();
const _c = new Vector3();
const _f = new Vector3();
const _span = [0, 0];

/** Tallest thing that must still cast a shadow, metres above the receiver. */
const CASTER_HEIGHT = 140;
/**
 * Below this intensity of light 0 the shadow maps are not drawn (noon sun about 3, the moon 0.2, the sun at the
 * horizon 1.1): what the map would darken is lit by the sky alone anyway (src/render/sky/atmosphere.js).
 */
const FAINT_LIGHT = 0.02;
/** Below this intensity (the moon 0.2) the near cascades are drawn in turns, one a frame. */
const MOON_LIGHT = 0.35;
/** How far the wanted centre of a far cascade may lie from the drawn one, as a share of its half-size. */
const FAR_SLACK = 0.22;
/** Seconds after which a far cascade is drawn again although nothing asked for it (things that moved). */
const FAR_STALE = [6, 20];

/** Shadow camera of cascade 0 (light 0), the only map that `nearShadowsOnly` meshes are drawn into. */
let nearShadowCamera = null;

function skipFarShadow(renderer, object, camera, shadowCamera, geometry) {
  if (nearShadowCamera === null || shadowCamera === nearShadowCamera) return;
  const u = object.userData;
  u._farShadowSkip = true;
  if (object.isInstancedMesh) {
    u._farShadowHeld = object.count;
    object.count = 0; // renderInstances() issues nothing for zero instances
  } else {
    u._farShadowHeld = geometry.drawRange.count;
    geometry.drawRange.count = -1; // a negative range ends renderBufferDirect() before the draw
  }
}

function restoreFarShadow(renderer, object, camera, shadowCamera, geometry) {
  const u = object.userData;
  if (!u._farShadowSkip) return;
  u._farShadowSkip = false;
  if (object.isInstancedMesh) object.count = u._farShadowHeld;
  else geometry.drawRange.count = u._farShadowHeld;
}

/**
 * Is a caster big enough to draw into the wide cascades too? The tall or the big ones (masts, clock posts,
 * shelters, walls, obelisks) are; benches, bollards, railing bays and pedestals are not (`nearShadowsOnly`).
 * @param {number[]|undefined} b bounds `[minX, minY, minZ, maxX, maxY, maxZ]`, metres
 */
export function castsFarShadow(b) {
  if (!b) return true;
  const h = b[4] - b[1];
  const w = Math.max(b[3] - b[0], b[5] - b[2]);
  return h >= 2.35 || (h >= 1.9 && w >= 2.4);
}

/**
 * Let a small shadow caster draw into cascade 0 only (the box of 2 x 40 m around the eye on foot, wider in
 * flight), not into the wider maps: beyond cascade 0 the shadow of a bench, a bollard or a railing bay is a few
 * pixels, and every wider map would draw it again (a draw call and its triangles per map and frame).
 * Works on a Mesh (also with an InstancedBufferGeometry) or an InstancedMesh; shadow hooks already set on it
 * still run (before the skip and after the restore). Idempotent.
 * @template {import('three').Mesh} T
 * @param {T} mesh
 * @returns {T}
 */
export function nearShadowsOnly(mesh) {
  if (mesh.userData.nearShadowsOnly) return mesh;
  mesh.userData.nearShadowsOnly = true;
  const before = mesh.onBeforeShadow;
  const after = mesh.onAfterShadow;
  const proto = Object3D.prototype;
  mesh.onBeforeShadow =
    before === proto.onBeforeShadow
      ? skipFarShadow
      : function (renderer, object, camera, shadowCamera, geometry, depthMaterial, group) {
          before.call(this, renderer, object, camera, shadowCamera, geometry, depthMaterial, group);
          skipFarShadow(renderer, object, camera, shadowCamera, geometry);
        };
  mesh.onAfterShadow =
    after === proto.onAfterShadow
      ? restoreFarShadow
      : function (renderer, object, camera, shadowCamera, geometry, depthMaterial, group) {
          restoreFarShadow(renderer, object, camera, shadowCamera, geometry);
          after.call(this, renderer, object, camera, shadowCamera, geometry, depthMaterial, group);
        };
  return mesh;
}

/**
 * @typedef {Object} CascadeOptions
 * @property {number} count 1..4
 * @property {number} mapSize texture size of the two near cascades
 * @property {number} farMapSize texture size of the others
 * @property {number} nearRadius half-size of cascade 0 on the street, metres
 * @property {number} ratio half-size ratio between neighbours
 * @property {number} maxRadius largest half-size, metres
 * @property {number} softness PCF radius of cascade 0, texels
 */

export class Cascades {
  /**
   * @param {import('three').Scene} scene
   * @param {DirectionalLight} sun light 0
   */
  constructor(scene, sun) {
    this.scene = scene;
    this.sun = sun;
    sun.userData.nearCascade = true;
    /** @type {DirectionalLight[]} */
    this.lights = [sun];
    /** @type {Array<{radius: number, cx: number, cy: number, back: number, dir: Vector3, age: number, dirty: boolean, live: boolean}>} */
    this.state = [];
    /** @type {CascadeOptions} */
    this.options = { count: 4, mapSize: 2048, farMapSize: 2048, nearRadius: 40, ratio: 4, maxRadius: 2560, softness: 1.6 };
    this.enabled = false;
    this.scale = 1;
    /** Number of cascade shadow maps rendered in the last frame (for the debug overlay). */
    this.rendered = 0;
    /** Turns of the near cascades by moonlight. */
    this._turn = 0;
    /** Cascade 1 stood back for a far map in the last frame. */
    this._held = false;
    /** The light was too faint for shadows in the last frame: no map was drawn (FAINT_LIGHT). */
    this.faint = false;
    scene.add(sun.target);
    this._makeState(sun);
    nearShadowCamera = sun.shadow.camera;
  }

  _makeState(light) {
    light.shadow.autoUpdate = true;
    this.state.push({ radius: 0, cx: NaN, cy: NaN, back: 1000, dir: new Vector3(0, 1, 0), age: 0, dirty: true, live: true });
  }

  /**
   * Apply options. Changing `count` adds or removes carrier lights, which recompiles every lit program once.
   * @param {Partial<CascadeOptions> & {enabled?: boolean}} opts
   */
  configure(opts) {
    Object.assign(this.options, opts);
    const o = this.options;
    const enabled = opts.enabled !== undefined ? !!opts.enabled : this.enabled;
    const count = enabled ? clamp(Math.round(o.count), 1, 4) : 1;
    while (this.lights.length < count) {
      const l = new DirectionalLight(0x000000, 0);
      l.name = `sun-cascade-${this.lights.length}`;
      l.castShadow = true;
      // drawn nearly every frame, whatever `shadow.autoUpdate` says in this one (world/facade/shadowCull.js)
      l.userData.nearCascade = this.lights.length < 2;
      l.userData.farCascade = this.lights.length >= 2;
      this.scene.add(l, l.target);
      this.lights.push(l);
      this._makeState(l);
    }
    while (this.lights.length > count) {
      const l = this.lights.pop();
      this.state.pop();
      this.scene.remove(l, l.target);
      if (l.shadow.map) l.shadow.map.dispose();
      l.shadow.map = null;
      l.dispose();
    }
    this.enabled = enabled;
    this.sun.castShadow = enabled;
    for (let i = 0; i < this.lights.length; i++) {
      const sh = this.lights[i].shadow;
      const size = i < 2 ? o.mapSize : o.farMapSize;
      if (sh.mapSize.x !== size) {
        sh.mapSize.set(size, size);
        if (sh.map) {
          sh.map.dispose();
          sh.map = null;
        }
      }
      this.state[i].dirty = true;
      this.state[i].cx = NaN;
    }
  }

  /** Every cascade has a shadow map already (a map never drawn would be bound as an empty texture). */
  _allMapped() {
    for (let i = 0; i < this.lights.length; i++) if (!this.lights[i].shadow.map) return false;
    return true;
  }

  /** Ask for a refresh of the on-demand cascades (new geometry arrived). */
  invalidate() {
    for (let i = 0; i < this.state.length; i++) this.state[i].dirty = true;
  }

  /**
   * Place the cascades for this frame.
   * @param {Vector3} lightDir unit vector towards the light
   * @param {import('three').Camera} camera
   * @param {number} groundY ground height under the camera
   * @param {number} dt seconds
   */
  update(lightDir, camera, groundY, dt) {
    const o = this.options;
    const n = this.lights.length;
    this.rendered = 0;

    // Light 0 always needs a direction, shadows or not.
    _z.copy(lightDir).normalize();
    if (this.enabled && !(this.sun.intensity >= FAINT_LIGHT) && this._allMapped()) {
      // too faint to show a shadow: keep the maps as they are and draw none (FAINT_LIGHT); the light still
      // turns with the sun (the maps keep the matrices they were drawn with)
      this.sun.position.copy(this.sun.target.position).addScaledVector(_z, Math.max(this.state[0].back, 100));
      this.sun.updateMatrixWorld();
      for (let i = 0; i < n; i++) {
        const sh = this.lights[i].shadow;
        sh.autoUpdate = false;
        sh.needsUpdate = false;
        this.state[i].dirty = true;
      }
      this.faint = true;
      return;
    }
    this.faint = false;
    if (!this.enabled) {
      this.sun.position.copy(camera.position).addScaledVector(_z, 1000);
      this.sun.target.position.copy(camera.position);
      this.sun.target.updateMatrixWorld();
      return;
    }
    // Basis of the shadow cameras, exactly as Object3D.lookAt builds it for a camera.
    _x.crossVectors(UP, _z);
    if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0);
    _x.normalize();
    _y.crossVectors(_z, _x);

    // Height above the ground decides the scale, with hysteresis so that it does not flip at a boundary.
    const h = Math.max(0, camera.position.y - groundY);
    // the maps' frame: height of the ground under the camera above the fixed level (0 in a flat city)
    const relief = currentRelief();
    const hill = relief.on ? relief.h(camera.position.x, camera.position.z) : 0;
    if (relief.on) groundY += hill - RELIEF_FIX;
    let s = this.scale;
    if (h > 100 * s * 1.08 && s < 16) s *= 2;
    else if (h < 50 * s * 0.92 && s > 1) s /= 2;
    if (s !== this.scale) {
      this.scale = s;
      for (let i = 0; i < n; i++) this.state[i].dirty = true;
    }

    // Where the eye looks on the ground: straight ahead on foot, the foot of the view ray in the air.
    camera.getWorldDirection(_f);
    const fy = _f.y;
    const fh = Math.hypot(_f.x, _f.z);
    if (fh > 1e-4) {
      _f.x /= fh;
      _f.z /= fh;
    }
    _f.y = 0;
    const ahead = h > 6 ? h * clamp(fh / Math.max(-fy, 0.3), 0, 2.2) : 0;

    const sinAlt = Math.max(_z.y, 0.03);
    const slope = Math.min(Math.sqrt(1 - sinAlt * sinAlt) / sinAlt, 12); // cot(altitude)
    const towards = Math.min(CASTER_HEIGHT / sinAlt, 4500);

    const moon = this.sun.intensity < MOON_LIGHT;
    this._turn = (this._turn + 1) % 2;
    const wide = Math.max(o.maxRadius, o.nearRadius * s);
    // One far map a frame at most: the one that has waited longest for its turn. (One that was never drawn cannot wait.)
    let far = -1;
    let due = -1;
    for (let i = 2; i < n; i++) {
      const st = this.state[i];
      const light = this.lights[i];
      const radius = Math.min(o.nearRadius * s * Math.pow(o.ratio, i), wide);
      if (radius <= Math.min(o.nearRadius * s * Math.pow(o.ratio, i - 1), wide) * 1.01) continue; // adds nothing (below)
      st.age += dt;
      if (light.userData.redrawShadow) {
        // left without casters that the map before it no longer shows (world/facade/shadowCull.js)
        light.userData.redrawShadow = false;
        st.dirty = true;
      }
      const turned = st.dir.dot(_z) < 0.999996; // the light moved by more than about 0.16 degrees
      const cx = _x.dot(camera.position) + ahead * _x.dot(_f);
      const cy = _y.x * camera.position.x + _y.y * (groundY + Math.min(10, radius * 0.2)) + _y.z * camera.position.z + ahead * _y.dot(_f);
      const slack = Math.max(Math.abs(cx - st.cx), Math.abs(cy - st.cy)) > radius * FAR_SLACK;
      if (!(st.dirty || turned || slack || st.age > FAR_STALE[i - 2] || radius !== st.radius)) continue;
      if (st.age / FAR_STALE[i - 2] > due) {
        due = st.age / FAR_STALE[i - 2];
        far = i;
      }
    }

    let prevRadius = 0;
    for (let i = 0; i < n; i++) {
      const light = this.lights[i];
      const st = this.state[i];
      const sh = light.shadow;
      const everyFrame = i < 2;
      const radius = Math.min(o.nearRadius * s * Math.pow(o.ratio, i), wide);
      // A cascade no wider than the one before it adds nothing: leave it as it is (still valid where it lies).
      st.live = radius > prevRadius * 1.01;
      prevRadius = Math.max(prevRadius, radius);
      if (!st.live && !Number.isNaN(st.cx)) {
        sh.autoUpdate = false;
        continue;
      }
      const size = sh.mapSize.x;
      const texel = (2 * radius) / size;
      const shift = i === 0 ? 0.55 : i === 1 ? 0.45 : 0;
      _c.set(camera.position.x, groundY + Math.min(10, radius * 0.2), camera.position.z);
      _c.addScaledVector(_f, ahead + radius * shift);
      const cx = Math.round(_c.dot(_x) / texel) * texel;
      const cy = Math.round(_c.dot(_y) / texel) * texel;
      const cz = _c.dot(_z);

      // Cascade 1 gives its place in the frame to a far map; by the light of the moon the near two take turns.
      let redraw = !sh.map || Number.isNaN(st.cx);
      if (!redraw) {
        if (!everyFrame) redraw = i === far;
        else if (moon) redraw = this._turn === i;
        else redraw = i === 0 || far < 0 || this._held;
        if (i === 1) this._held = !redraw; // never two frames in a row
      }
      sh.autoUpdate = everyFrame && redraw;
      if (!redraw) continue;

      {
        // Depth range: receivers in the box lie up to radius * cot(altitude) before and behind the centre,
        // casters up to CASTER_HEIGHT / sin(altitude) nearer the light.
        const cam = sh.camera;
        let back = radius * slope + towards + 60;
        let far = back + radius * slope + radius + 60;
        if (relief.on) {
          // a hill `d` metres higher than the centre lies `d / sin(altitude)` nearer the light; in steps, so that the range stays
          relief.range(_c.x, _c.z, Math.min(radius / sinAlt, 3000), _span);
          const up = (Math.ceil(Math.max(0, _span[1] - hill) / 10) * 10) / sinAlt;
          back += up;
          far += up + (Math.ceil(Math.max(0, hill - _span[0]) / 10) * 10) / sinAlt;
        }
        if (cam.right !== radius || Math.abs(cam.far - far) > 0.5) {
          cam.left = -radius;
          cam.right = radius;
          cam.top = radius;
          cam.bottom = -radius;
          cam.near = 1;
          cam.far = far;
          cam.updateProjectionMatrix();
        }
        st.back = back;
        // Biases in the units three expects: depth as a share of the range, normal offset in metres.
        const soft = Math.max(1, o.softness * (i === 0 ? 1 : i === 1 ? 0.85 : 0.7));
        sh.radius = soft;
        sh.bias = -(texel * (0.6 + 0.5 * soft)) / (far - 1);
        sh.normalBias = texel * (0.8 + 0.4 * soft);
      }
      st.radius = radius;
      st.cx = cx;
      st.cy = cy;
      st.dir.copy(_z);
      st.age = 0;
      st.dirty = false;

      _c.set(0, 0, 0).addScaledVector(_x, cx).addScaledVector(_y, cy).addScaledVector(_z, cz);
      light.target.position.copy(_c);
      light.position.copy(_c).addScaledVector(_z, st.back);
      light.target.updateMatrixWorld();
      light.updateMatrixWorld();
      if (!everyFrame) sh.needsUpdate = true;
      this.rendered++;
    }
  }

  dispose() {
    for (let i = this.lights.length - 1; i >= 1; i--) {
      const l = this.lights[i];
      this.scene.remove(l, l.target);
      if (l.shadow.map) l.shadow.map.dispose();
      l.dispose();
    }
    this.lights.length = 1;
    this.state.length = 1;
    this.scene.remove(this.sun.target);
    if (nearShadowCamera === this.sun.shadow.camera) nearShadowCamera = null;
  }
}
