// Memory of the tile layers: the CPU copies of the building and ground meshes are let go once they are on the GPU.
import { describe, it, expect } from 'vitest';
import { releaseArrays } from '../src/world/layers/buildings.js';
import { geometryFromMeshData } from '../src/world/meshdata.js';

/** One quad as the building worker returns it (a facade attribute included). */
function quad() {
  return {
    attributes: {
      position: new Float32Array([0, 0, 0, 1, 0, 0, 1, 0, -1, 0, 0, -1]),
      normal: new Int8Array([0, 127, 0, 0, 127, 0, 0, 127, 0, 0, 127, 0]),
      aTrim: new Uint8Array(16),
    },
    index: new Uint16Array([0, 1, 2, 0, 2, 3]),
    count: 4,
    triangles: 2,
    bounds: [0, 0, -1, 1, 0, 0],
  };
}

/** What three.js WebGLAttributes does with every buffer the first time the geometry is drawn. */
function upload(geometry, only) {
  for (const name in geometry.attributes) if (!only || only.includes(name)) geometry.attributes[name].onUploadCallback();
  if (geometry.index && (!only || only.includes('index'))) geometry.index.onUploadCallback();
}

describe('buildings layer: arrays released after the upload', () => {
  it('drops every array from the geometry and from the worker result, counts and bounds stay', () => {
    const data = quad();
    const g = releaseArrays(geometryFromMeshData(data, { aTrim: 4 }), data);
    expect(g.attributes.position.array).not.toBe(null); // nothing before the upload
    upload(g, ['position', 'normal']);
    expect(data.released).toBeFalsy(); // not all of it yet
    upload(g, ['aTrim', 'index']);
    for (const name of ['position', 'normal', 'aTrim']) {
      expect(g.attributes[name].array).toBe(null);
      expect(data.attributes[name]).toBe(null);
    }
    expect(g.index.array).toBe(null);
    expect(data.index).toBe(null);
    expect(data.released).toBe(true);
    // what drawing, culling and the draw-range tricks read is still there
    expect(g.attributes.position.count).toBe(4);
    expect(g.index.count).toBe(6);
    expect(g.boundingSphere).not.toBe(null);
    expect(g.userData.bytes).toBeGreaterThan(0);
  });

  it('keeps the index when asked (the flat near mesh rewrites it for the relief quarters)', () => {
    const data = quad();
    const g = releaseArrays(geometryFromMeshData(data, { aTrim: 4 }), data, true);
    const index = g.index.array;
    upload(g);
    expect(g.attributes.position.array).toBe(null);
    expect(g.index.array).toBe(index);
    expect(data.index).toBe(index);
    expect(data.released).toBe(true);
    // a rewrite of the index uploads again without losing it
    g.index.array[0] = 3;
    g.index.needsUpdate = true;
    g.index.onUploadCallback();
    expect(g.index.array).toBe(index);
  });
});
