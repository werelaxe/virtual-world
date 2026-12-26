/**
 * What one sees of the scooter while riding: the model of model.js under a group, the turning bar, wheels and
 * brake levers, the live display, the lamps. At most 8 draw calls, none while nobody rides.
 */
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { AXIS, HEAD, LAMP_AT, LEVERS } from './model.js';
import { SCOOTER } from '../people/rig.js';

function geometry(d) {
  const g = new BufferGeometry();
  for (const k of ['position', 'normal', 'color']) if (d[k]) g.setAttribute(k, new BufferAttribute(d[k], 3));
  if (d.aScMat) g.setAttribute('aScMat', new BufferAttribute(d.aScMat, 4));
  if (d.uv) g.setAttribute('uv', new BufferAttribute(d.uv, 2));
  g.setIndex(new BufferAttribute(d.index, 1));
  g.computeBoundingSphere();
  return g;
}

/** Deterministic little squares in the manner of a square code; it encodes nothing. */
function drawLabel(g, w, h, number) {
  g.fillStyle = '#f3f2ec';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#16171a';
  const n = 21;
  const c = Math.floor((w * 0.86) / n);
  const x0 = Math.round((w - c * n) / 2);
  const y0 = x0;
  let r = (number * 2654435761) >>> 0;
  const corner = (i, j) => (i < 8 && j < 8) || (i > n - 9 && j < 8) || (i < 8 && j > n - 9);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      r = (Math.imul(r ^ (r >>> 15), 2246822519) + 0x6d2b79f5) >>> 0;
      if (!corner(i, j) && (r >>> 11) & 1) g.fillRect(x0 + i * c, y0 + j * c, c, c);
    }
  }
  for (const [i, j] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    g.fillRect(x0 + i * c, y0 + j * c, 7 * c, 7 * c);
    g.fillStyle = '#f3f2ec';
    g.fillRect(x0 + (i + 1) * c, y0 + (j + 1) * c, 5 * c, 5 * c);
    g.fillStyle = '#16171a';
    g.fillRect(x0 + (i + 2) * c, y0 + (j + 2) * c, 3 * c, 3 * c);
  }
  g.font = `700 ${Math.round(w * 0.24)}px Arial, sans-serif`;
  g.textAlign = 'center';
  g.fillText(`${String(number).slice(0, 2)}-${String(number).slice(2)}`, w / 2, w + h * 0.13);
  g.font = `600 ${Math.round(w * 0.1)}px Arial, sans-serif`;
  g.fillText('ПРОКАТ', w / 2, w + h * 0.27);
  g.fillText('только с 18 лет', w / 2, w + h * 0.37);
}

export class ScooterView {
  /** @param {import('../../core/engine.js').Ctx} ctx @param {Object} data parts of `buildScooterModel` */
  constructor(ctx, data) {
    this.ctx = ctx;
    this.root = new Group();
    this.root.name = 'scooter-ridden';
    this.root.rotation.order = 'YXZ';
    this.root.visible = false;
    this.uniforms = { uScTint: { value: new Color(1, 1, 1) }, uScLamp: { value: new Vector3(0, 0, 0) } };
    const mat = (this.material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }));
    mat.userData.lampBody = true;
    mat.name = 'scooter';
    extendMaterial(mat, {
      id: 'scooter',
      uniforms: this.uniforms,
      vertexHeader: 'attribute vec4 aScMat; varying vec4 vScMat;',
      vertex: { begin_vertex: 'vScMat = aScMat;' },
      fragmentHeader: 'uniform vec3 uScTint; uniform vec3 uScLamp; varying vec4 vScMat;',
      fragment: {
        color_fragment: 'diffuseColor.rgb *= mix(vec3(1.0), uScTint, clamp(vScMat.w, 0.0, 1.0));',
        roughnessmap_fragment: 'roughnessFactor = clamp(vScMat.x, 0.05, 1.0);',
        metalnessmap_fragment: 'metalnessFactor = clamp(vScMat.y, 0.0, 1.0);',
        emissivemap_fragment: `totalEmissiveRadiance += vScMat.z > 1.5 ? vec3(1.0, 0.05, 0.03) * uScLamp.y : vScMat.z > 0.5 ? vec3(1.0, 0.95, 0.85) * uScLamp.x : vec3(0.0);`,
      },
    });
    const part = (d, parent, at) => {
      const m = new Mesh(geometry(d), mat);
      m.castShadow = m.receiveShadow = true;
      if (at) m.position.set(at[0], at[1], at[2]);
      parent.add(m);
      return m;
    };
    this.axis = new Vector3(AXIS[0], AXIS[1], AXIS[2]);
    part(data.body, this.root);
    this.steer = new Group();
    this.steer.position.set(HEAD[0], HEAD[1], HEAD[2]);
    this.root.add(this.steer);
    part(data.steer, this.steer);
    this.front = part(data.front, this.steer, [0, SCOOTER.wheelR - HEAD[1], SCOOTER.frontZ - HEAD[2]]);
    this.rear = part(data.rear, this.root, [0, SCOOTER.wheelR, SCOOTER.rearZ]);
    this.leverL = part(data.leverL, this.steer, LEVERS[0]);
    this.leverR = part(data.leverR, this.steer, LEVERS[1]);
    this.lamp = new Vector3(LAMP_AT[0], LAMP_AT[1], LAMP_AT[2]);

    // the display and the sticker
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 180;
    this.g = this.canvas.getContext('2d');
    this.screen = new CanvasTexture(this.canvas);
    this.screen.colorSpace = SRGBColorSpace;
    this.screen.anisotropy = 4;
    this.screenMat = new MeshStandardMaterial({ map: this.screen, emissiveMap: this.screen, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.25, metalness: 0 });
    this.screenMat.userData.lampLight = false;
    this.steer.add(new Mesh(geometry(data.display), this.screenMat));
    this.labelCanvas = document.createElement('canvas');
    this.labelCanvas.width = 128;
    this.labelCanvas.height = 264;
    this.labelTex = new CanvasTexture(this.labelCanvas);
    this.labelTex.colorSpace = SRGBColorSpace;
    this.labelTex.anisotropy = 8;
    this.labelMat = new MeshStandardMaterial({ map: this.labelTex, roughness: 0.6, metalness: 0 });
    this.steer.add(new Mesh(geometry(data.label), this.labelMat));
    this._shown = '';
    this._o = { x: 0, y: 0, z: 0 };
    this._w = new Vector3();
    const LL = ctx.world.lampLight;
    if (LL && typeof LL.apply === 'function') {
      LL.apply(mat);
      LL.apply(this.labelMat);
    }
    this.source = null;
    this._beam = { x: 0, y: 0, z: 0, dx: 0, dy: -0.12, dz: -1, color: 0xfff4e2, intensity: 0, range: 20, angle: 0.5, kind: 'headlight' };
    ctx.scene.add(this.root);
  }

  /** @param {number} tint colour of the fleet @param {number} number of the scooter, 5 digits */
  show(tint, number) {
    this.uniforms.uScTint.value.set(tint);
    drawLabel(this.labelCanvas.getContext('2d'), 128, 264, number);
    this.labelTex.needsUpdate = true;
    this._shown = '';
    this.root.visible = true;
  }

  hide() {
    this.root.visible = false;
    if (this.source) this.source.remove();
    this.source = null;
  }

  /** The display: speed, charge, the limit; drawn again only when a figure changes. */
  _display(kmh, charge, limit, motor, lights) {
    const key = `${kmh}|${charge}|${limit}|${motor}|${lights}`;
    if (key === this._shown) return;
    this._shown = key;
    const g = this.g;
    g.fillStyle = '#05080a';
    g.fillRect(0, 0, 256, 180);
    g.fillStyle = '#eef6f8';
    g.textAlign = 'right';
    g.textBaseline = 'alphabetic';
    g.font = '700 118px Arial, sans-serif';
    g.fillText(String(kmh), 160, 128);
    g.textAlign = 'left';
    g.font = '600 24px Arial, sans-serif';
    g.fillStyle = '#9fb4ba';
    g.fillText('км/ч', 172, 126);
    // the limit as a road sign
    g.lineWidth = 7;
    g.strokeStyle = '#e8413a';
    g.beginPath();
    g.arc(200, 62, 30, 0, Math.PI * 2);
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#eef6f8';
    g.font = '700 30px Arial, sans-serif';
    if (motor) g.fillText(String(limit), 200, 73);
    else g.fillRect(182, 57, 36, 10);
    // charge
    const col = charge > 30 ? '#54d98a' : charge > 12 ? '#f0b93a' : '#e8413a';
    g.strokeStyle = '#9fb4ba';
    g.lineWidth = 3;
    g.strokeRect(20, 146, 62, 22);
    g.fillStyle = '#9fb4ba';
    g.fillRect(83, 152, 5, 10);
    g.fillStyle = col;
    g.fillRect(24, 150, Math.max(3, 54 * (charge / 100)), 14);
    g.textAlign = 'left';
    g.font = '600 24px Arial, sans-serif';
    g.fillText(`${charge}%`, 98, 166);
    if (lights) {
      g.strokeStyle = '#6ab8ff';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(196, 157, 9, -Math.PI / 2, Math.PI / 2);
      g.closePath();
      for (let k = -1; k <= 1; k++) {
        g.moveTo(188, 157 + k * 7);
        g.lineTo(174, 157 + k * 7);
      }
      g.stroke();
    }
    this.screen.needsUpdate = true;
  }

  /** Follow the ride. @param {import('./ride.js').ScooterRide} R @param {{charge: number, limit: number}} st */
  update(R, st) {
    const env = this.ctx.env;
    const o = R.origin(this._o);
    const root = this.root;
    root.position.set(o.x, o.y + R.shake, o.z);
    root.rotation.set(R.pitch, -R.heading, -R.lean);
    this.steer.quaternion.setFromAxisAngle(this.axis, -R.steer);
    this.front.rotation.x = -R.spin;
    this.rear.rotation.x = -R.spin;
    this.leverL.rotation.y = R.brake * 0.3;
    this.leverR.rotation.y = -R.brake * 0.3;
    const lights = (env.lampsOn || 0) > 0.3 || env.night > 0.3;
    const U = this.uniforms.uScLamp.value;
    U.x = lights ? 9 : 0.6;
    U.y = (lights ? 1.6 : 0.15) + (R.brake > 0.05 ? 2.5 : 0);
    this.screenMat.emissiveIntensity = lights ? 0.55 : 1.1;
    this._display(Math.round(Math.abs(R.v) * 3.6), st.charge, st.limit, R.motor, lights);
    root.updateMatrixWorld(true);
    // the beam on the road
    const LL = this.ctx.world.lampLight;
    if (lights && LL && typeof LL.addSource === 'function') {
      const p = this._beam;
      const a = R.heading + R.steer;
      this._w.copy(this.lamp);
      this.steer.localToWorld(this._w);
      p.x = this._w.x + Math.sin(a) * 0.05;
      p.y = this._w.y;
      p.z = this._w.z - Math.cos(a) * 0.05;
      p.dx = Math.sin(a);
      p.dz = -Math.cos(a);
      p.intensity = 0.3;
      if (!this.source) this.source = LL.addSource(p);
      else this.source.set(p);
    } else if (this.source) {
      this.source.remove();
      this.source = null;
    }
  }

  dispose() {
    this.hide();
    this.ctx.scene.remove(this.root);
    this.root.traverse((m) => m.geometry && m.geometry.dispose());
    for (const m of [this.material, this.screenMat, this.labelMat]) m.dispose();
    this.screen.dispose();
    this.labelTex.dispose();
  }
}
