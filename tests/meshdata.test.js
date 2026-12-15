import { describe, it, expect } from 'vitest';
import { Group, MeshBasicMaterial } from 'three';
import { geometryFromMeshData, meshFromData, releaseAfterUpload, uploadBytes } from '../src/world/meshdata.js';

/** One quad as a worker would return it. */
function quad() {
  return {
    attributes: {
      position: new Float32Array([0, 0, 0, 1, 0, 0, 1, 0, -1, 0, 0, -1]),
      normal: new Int8Array([0, 127, 0, 0, 127, 0, 0, 127, 0, 0, 127, 0]),
      aSeed: new Float32Array([0.5, 0.5, 0.5, 0.5]),
    },
    index: new Uint16Array([0, 1, 2, 0, 2, 3]),
    count: 4,
    triangles: 2,
    bounds: [0, 0, -1, 1, 0, 0],
  };
}

/** What WebGLAttributes does for every attribute when the geometry is drawn for the first time. */
function upload(geometry) {
  for (const name in geometry.attributes) geometry.attributes[name].onUploadCallback();
  if (geometry.index) geometry.index.onUploadCallback();
}

describe('meshdata', () => {
  it('makes a geometry with bounds, item sizes, normalised integers and its byte size', () => {
    const g = geometryFromMeshData(quad(), { aSeed: 1 });
    expect(g.attributes.position.itemSize).toBe(3);
    expect(g.attributes.normal.normalized).toBe(true);
    expect(g.attributes.position.normalized).toBe(false);
    expect(g.index.count).toBe(6);
    expect(g.boundingBox.min.toArray()).toEqual([0, 0, -1]);
    expect(g.boundingSphere.radius).toBeCloseTo(Math.SQRT2 / 2, 9);
    expect(g.userData.bytes).toBe(48 + 12 + 16 + 12);
    expect(g.userData.triangles).toBe(2);
    const group = new Group();
    group.add(meshFromData(quad(), new MeshBasicMaterial()), meshFromData(quad(), new MeshBasicMaterial()));
    expect(uploadBytes(group)).toBe(2 * 88);
  });

  it('keeps the arrays by default', () => {
    const data = quad();
    const mesh = meshFromData(data, new MeshBasicMaterial(), { slot: 'land', castShadow: true });
    upload(mesh.geometry);
    expect(mesh.geometry.attributes.position.array).toBe(data.attributes.position);
    expect(mesh.userData.materialSlot).toBe('land');
    expect(mesh.castShadow).toBe(true);
    expect(mesh.receiveShadow).toBe(true);
    expect(mesh.matrixAutoUpdate).toBe(false);
  });

  it('with `release` lets go of the arrays once they are uploaded, in the geometry and in the data', () => {
    const data = quad();
    const mesh = meshFromData(data, new MeshBasicMaterial(), { release: true });
    const g = mesh.geometry;
    expect(g.userData.releasesArrays).toBe(true);
    // nothing happens before the upload
    expect(g.attributes.position.array).toBe(data.attributes.position);
    upload(g);
    for (const name in g.attributes) {
      expect(g.attributes[name].array, name).toBe(null);
      expect(data.attributes[name], name).toBe(null);
    }
    expect(g.index.array).toBe(null);
    expect(data.index).toBe(null);
    // what drawing needs afterwards is still there
    expect(g.attributes.position.count).toBe(4);
    expect(g.index.count).toBe(6);
    expect(g.boundingSphere.radius).toBeGreaterThan(0);
    expect(uploadBytes(mesh)).toBe(88);
    g.dispose();
  });

  it('releaseAfterUpload works on any geometry', () => {
    const g = releaseAfterUpload(geometryFromMeshData(quad()));
    upload(g);
    expect(g.attributes.normal.array).toBe(null);
  });
});
