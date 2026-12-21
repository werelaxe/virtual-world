/**
 * Planar reflection for the water: the scene mirrored in the plane `y = level`, rendered at reduced
 * resolution once per frame, just before the water itself is drawn (from the water mesh's `onBeforeRender`,
 * the way three's `Reflector` does it), so it never lags behind the camera.
 *
 * To keep it affordable the mirrored view shows less than the real one:
 * - tiles farther than `distance` from the camera are hidden, and so are the flat layers of nearer tiles
 *   (ground, area overlays, road markings): seen from under the water plane they face away;
 * - any object with `userData.noWaterReflection = true` is skipped (set it on things that are small, flat or
 *   far from any water: decals, pedestrians, particles, street furniture). It is read on the children of the scene,
 *   on their children, and on the tile layer objects;
 * - a child of the scene with `userData.reflectionCull(x, z, distance, hide)` decides itself which of its parts
 *   are left out: it calls `hide(object)` for each (the landmarks leave out the models beyond `distance`);
 * - shadows are not re-rendered, the existing shadow maps are reused.
 * The sky is part of the picture, so beyond `distance` the water mirrors the real sky.
 */
import { PerspectiveCamera, WebGLRenderTarget, Matrix4, Vector3, Vector4, Plane, LinearFilter, SRGBColorSpace } from 'three';

/** Tile layers that never show in a reflection. */
const FLAT_LAYERS = new Set(['ground', 'areas', 'water', 'roads', 'markings', 'road-markings', 'surfaces']);

const _normal = new Vector3(0, 1, 0);
const _view = new Vector3();
const _target = new Vector3();
const _look = new Vector3();
const _point = new Vector3();
const _rot = new Matrix4();
const _plane = new Plane();
const _clip = new Vector4();
const _q = new Vector4();

export class WaterReflection {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {number} level world y of the mirror plane
   */
  constructor(ctx, level) {
    this.ctx = ctx;
    this.level = level;
    /** Tiles beyond this distance from the camera are left out, metres. */
    this.distance = 400;
    /** Resolution relative to the drawing buffer. */
    this.scale = 0.5;
    this.camera = new PerspectiveCamera();
    this.camera.matrixAutoUpdate = false;
    this.target = new WebGLRenderTarget(4, 4, { depthBuffer: true, stencilBuffer: false, samples: 0 });
    this.target.texture.name = 'water-reflection';
    this.target.texture.colorSpace = SRGBColorSpace;
    this.target.texture.minFilter = LinearFilter;
    this.target.texture.magFilter = LinearFilter;
    this.target.texture.generateMipmaps = false;
    /** World -> reflection texture coordinates (before the perspective divide). */
    this.matrix = new Matrix4();
    /** Draw calls and triangles of the last pass. */
    this.stats = { calls: 0, triangles: 0, tiles: 0 };
    this._hidden = [];
    this._size = new Vector3();
    this._rendering = false;
    this._hide = (tile) => this._filterTile(tile);
    this._cx = 0;
    this._cz = 0;
    this._d2 = 0;
    this._hideOne = (o) => {
      if (!o.visible) return;
      o.visible = false;
      this._hidden.push(o);
    };
  }

  get texture() {
    return this.target.texture;
  }

  _filterTile(tile) {
    const b = tile.bounds;
    const dx = Math.max(b.minX - this._cx, 0, this._cx - b.maxX);
    const dz = Math.max(b.minZ - this._cz, 0, this._cz - b.maxZ);
    const hidden = this._hidden;
    if (dx * dx + dz * dz > this._d2) {
      if (tile.group.visible) {
        tile.group.visible = false;
        hidden.push(tile.group);
      }
      return;
    }
    this.stats.tiles++;
    for (const [id, obj] of tile.objects) {
      if (!obj.visible) continue;
      if (FLAT_LAYERS.has(id) || obj.userData.noWaterReflection || obj.renderOrder >= 100) {
        obj.visible = false;
        hidden.push(obj);
      }
    }
  }

  /**
   * Render the mirrored scene. Call from `onBeforeRender` of the water mesh.
   * @param {import('three').WebGLRenderer} renderer
   * @param {import('three').Scene} scene
   * @param {import('three').PerspectiveCamera} camera the camera of the pass being rendered
   * @param {import('three').Object3D} waterMesh hidden during the pass
   */
  render(renderer, scene, camera, waterMesh) {
    if (this._rendering) return;
    const level = this.level;
    const cp = _view.setFromMatrixPosition(camera.matrixWorld);
    if (cp.y <= level + 0.05) return;
    this._rendering = true;

    // Size follows the drawing buffer.
    renderer.getDrawingBufferSize(this._size);
    const w = Math.max(16, Math.round(this._size.x * this.scale));
    const h = Math.max(16, Math.round(this._size.y * this.scale));
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);

    // The mirrored camera (see three/examples/jsm/objects/Reflector.js).
    const vc = this.camera;
    _point.set(cp.x, level, cp.z);
    this._cx = cp.x;
    this._cz = cp.z;
    this._d2 = this.distance * this.distance;
    _rot.extractRotation(camera.matrixWorld);
    _look.set(0, 0, -1).applyMatrix4(_rot).add(cp);
    _target.subVectors(_point, _look).reflect(_normal).negate().add(_point);
    vc.position.subVectors(_point, cp).reflect(_normal).negate().add(_point);
    vc.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_normal);
    vc.lookAt(_target);
    vc.near = camera.near;
    vc.far = camera.far;
    vc.updateMatrix();
    vc.updateMatrixWorld(true);
    vc.projectionMatrix.copy(camera.projectionMatrix);
    vc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);

    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.matrix.multiply(vc.projectionMatrix);
    this.matrix.multiply(vc.matrixWorldInverse);

    // Oblique near plane: nothing below the water (a little lower, so that walls reach the surface) is drawn.
    _point.y = level - 0.06;
    _plane.setFromNormalAndCoplanarPoint(_normal, _point);
    _plane.applyMatrix4(vc.matrixWorldInverse);
    _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    const pe = vc.projectionMatrix.elements;
    _q.x = (Math.sign(_clip.x) + pe[8]) / pe[0];
    _q.y = (Math.sign(_clip.y) + pe[9]) / pe[5];
    _q.z = -1;
    _q.w = (1 + pe[10]) / pe[14];
    _clip.multiplyScalar(2 / _clip.dot(_q));
    pe[2] = _clip.x;
    pe[6] = _clip.y;
    pe[10] = _clip.z + 1;
    pe[14] = _clip.w;
    vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();

    // Leave out what is not worth mirroring.
    const hidden = this._hidden;
    hidden.length = 0;
    this.stats.tiles = 0;
    const tiles = this.ctx.world.tiles;
    if (tiles) tiles.forEach(this._hide);
    const kids = scene.children;
    for (let k = 0; k < kids.length; k++) {
      const o = kids[k];
      if (!o.visible) continue;
      const u = o.userData;
      if (u.noWaterReflection) {
        o.visible = false;
        hidden.push(o);
        continue;
      }
      if (typeof u.reflectionCull === 'function') {
        u.reflectionCull(this._cx, this._cz, this.distance, this._hideOne);
        continue;
      }
      const sub = o.children;
      for (let n = 0; n < sub.length; n++) {
        const c = sub[n];
        if (c.visible && c.userData.noWaterReflection) {
          c.visible = false;
          hidden.push(c);
        }
      }
    }
    const waterWas = waterMesh.visible;
    waterMesh.visible = false;

    const info = renderer.info.render;
    const calls0 = info.calls;
    const tris0 = info.triangles;
    const prevTarget = renderer.getRenderTarget();
    const prevXr = renderer.xr.enabled;
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    try {
      renderer.render(scene, vc);
    } finally {
      renderer.xr.enabled = prevXr;
      renderer.shadowMap.autoUpdate = prevShadow;
      renderer.setRenderTarget(prevTarget);
      const viewport = camera.viewport;
      if (viewport !== undefined) renderer.state.viewport(viewport);
      waterMesh.visible = waterWas;
      for (let k = 0; k < hidden.length; k++) hidden[k].visible = true;
      hidden.length = 0;
      this._rendering = false;
    }
    this.stats.calls = info.calls - calls0;
    this.stats.triangles = info.triangles - tris0;
  }

  dispose() {
    this.target.dispose();
  }
}
