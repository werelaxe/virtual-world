import { describe, it, expect, vi } from 'vitest';
import { MeshStandardMaterial, MeshLambertMaterial, ShaderChunk, ShaderLib } from 'three';
import { extendMaterial, getExtensions, cloneExtended, defineChunk, worldPosExt } from '../src/core/shader.js';

/** What three.js hands to onBeforeCompile, for a standard material. */
function fakeShader(lib = 'standard') {
  return { uniforms: {}, vertexShader: ShaderLib[lib].vertexShader, fragmentShader: ShaderLib[lib].fragmentShader };
}

function compile(material, lib) {
  const shader = fakeShader(lib);
  material.onBeforeCompile(shader, null);
  return shader;
}

describe('extendMaterial', () => {
  it('injects code after, before or instead of a chunk and headers before main()', () => {
    const uTint = { value: 0.5 };
    const m = extendMaterial(new MeshStandardMaterial(), {
      id: 'tint',
      uniforms: { uTint },
      defines: { USE_TINT: 1 },
      vertexHeader: 'varying float vTint;',
      vertex: { begin_vertex: 'vTint = position.y;' },
      fragmentHeader: 'uniform float uTint;\nvarying float vTint;',
      fragment: {
        color_fragment: 'diffuseColor.rgb *= uTint;',
        roughnessmap_fragment: { before: '// BEFORE_ROUGH', after: '// AFTER_ROUGH' },
        dithering_fragment: { replace: '// NO_DITHER' },
      },
    });
    const s = compile(m);
    expect(s.uniforms.uTint).toBe(uTint); // by reference
    expect(m.defines.USE_TINT).toBe(1);

    const v = s.vertexShader;
    expect(v.indexOf('varying float vTint;')).toBeLessThan(v.indexOf('void main()'));
    expect(v.indexOf('varying float vTint;')).toBeGreaterThan(-1);
    expect(v.indexOf('vTint = position.y;')).toBeGreaterThan(v.indexOf('#include <begin_vertex>'));
    expect(v.indexOf('vTint = position.y;')).toBeLessThan(v.indexOf('#include <morphtarget_vertex>'));

    const f = s.fragmentShader;
    expect(f.indexOf('uniform float uTint;')).toBeLessThan(f.indexOf('void main()'));
    expect(f.indexOf('diffuseColor.rgb *= uTint;')).toBeGreaterThan(f.indexOf('#include <color_fragment>'));
    expect(f.indexOf('// BEFORE_ROUGH')).toBeLessThan(f.indexOf('#include <roughnessmap_fragment>'));
    expect(f.indexOf('// AFTER_ROUGH')).toBeGreaterThan(f.indexOf('#include <roughnessmap_fragment>'));
    expect(f).not.toContain('#include <dithering_fragment>');
    expect(f).toContain('// NO_DITHER');
  });

  it('stacks extensions in order and merges repeated declarations', () => {
    const m = new MeshStandardMaterial();
    extendMaterial(m, worldPosExt);
    extendMaterial(m, { id: 'a', fragmentHeader: 'varying vec3 vVwWorldPos;\nuniform float uA;', fragment: { color_fragment: '// A' } });
    extendMaterial(m, { id: 'b', fragmentHeader: 'varying   vec3 vVwWorldPos;\nuniform float uB;', fragment: { color_fragment: '// B' } });
    expect(getExtensions(m).map((e) => e.id)).toEqual(['vw-worldpos', 'a', 'b']);
    const f = compile(m).fragmentShader;
    expect(f.match(/varying\s+vec3 vVwWorldPos;/g)).toHaveLength(1);
    expect(f).toContain('uniform float uA;');
    expect(f).toContain('uniform float uB;');
    expect(f.indexOf('// A')).toBeLessThan(f.indexOf('// B'));
    expect(f.indexOf('// A')).toBeGreaterThan(f.indexOf('#include <color_fragment>'));
    const v = compile(m).vertexShader;
    expect(v).toContain('vVwWorldPos = (modelMatrix * vwWorldPos).xyz;');
    expect(v.indexOf('vVwWorldNormal =')).toBeGreaterThan(v.indexOf('#include <defaultnormal_vertex>'));
  });

  it('gives equal stacks the same program key and different stacks different keys', () => {
    const ext = (code) => ({ id: 'wet', fragment: { color_fragment: code } });
    const a = extendMaterial(new MeshStandardMaterial(), ext('// 1'));
    const b = extendMaterial(new MeshStandardMaterial(), ext('// 1'));
    const c = extendMaterial(new MeshStandardMaterial(), ext('// 2'));
    const d = extendMaterial(extendMaterial(new MeshStandardMaterial(), ext('// 1')), { id: 'snow', fragment: { color_fragment: '// s' } });
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    expect(a.customProgramCacheKey()).not.toBe(c.customProgramCacheKey());
    expect(a.customProgramCacheKey()).not.toBe(d.customProgramCacheKey());
    expect(a.customProgramCacheKey()).not.toBe(new MeshStandardMaterial().customProgramCacheKey());
    // different uniform VALUES do not split the program
    const e = extendMaterial(new MeshStandardMaterial(), { ...ext('// 1'), uniforms: { uX: { value: 1 } } });
    const g = extendMaterial(new MeshStandardMaterial(), { ...ext('// 1'), uniforms: { uX: { value: 2 } } });
    expect(e.customProgramCacheKey()).toBe(g.customProgramCacheKey());
  });

  it('replaces an extension with the same id and asks for a rebuild', () => {
    const m = extendMaterial(new MeshStandardMaterial(), { id: 'x', fragment: { color_fragment: '// OLD' } });
    const key = m.customProgramCacheKey();
    const version = m.version;
    extendMaterial(m, { id: 'x', fragment: { color_fragment: '// NEW' } });
    expect(getExtensions(m)).toHaveLength(1);
    expect(m.customProgramCacheKey()).not.toBe(key);
    expect(m.version).toBeGreaterThan(version);
    const f = compile(m).fragmentShader;
    expect(f).toContain('// NEW');
    expect(f).not.toContain('// OLD');
  });

  it('keeps a hand-written onBeforeCompile working (it runs first)', () => {
    const m = new MeshStandardMaterial();
    const order = [];
    m.onBeforeCompile = (shader) => {
      order.push('own');
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n// OWN');
    };
    extendMaterial(m, { id: 'x', fragment: { color_fragment: '// EXT' } });
    const f = compile(m).fragmentShader;
    expect(order).toEqual(['own']);
    expect(f).toContain('// OWN');
    expect(f).toContain('// EXT');
    expect(m.customProgramCacheKey()).toContain('|vw:x:');
  });

  it('warns and carries on when a chunk does not exist or two extensions replace the same chunk', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const m = new MeshLambertMaterial();
    extendMaterial(m, { id: 'p', fragment: { no_such_chunk_xyz: '// NOPE', dithering_fragment: { replace: '// P' } } });
    extendMaterial(m, { id: 'q', fragment: { dithering_fragment: { replace: '// Q' } } });
    const f = compile(m, 'lambert').fragmentShader;
    expect(f).not.toContain('// NOPE');
    expect(f).toContain('// Q');
    expect(f).not.toContain('// P\n');
    expect(warn.mock.calls.map((c) => c[0]).join('\n')).toMatch(/no #include <no_such_chunk_xyz>/);
    expect(warn.mock.calls.map((c) => c[0]).join('\n')).toMatch(/"p" and "q" both replace <dithering_fragment>/);
    warn.mockRestore();
  });

  it('does not let "$" in GLSL be read as a replacement pattern', () => {
    const m = extendMaterial(new MeshStandardMaterial(), { id: 'd', fragment: { color_fragment: "// $& $1 $'" } });
    expect(compile(m).fragmentShader).toContain("// $& $1 $'");
  });

  it('needs an id', () => {
    expect(() => extendMaterial(new MeshStandardMaterial(), {})).toThrow(/needs an id/);
  });
});

describe('cloneExtended', () => {
  it('carries the extensions; a plain clone() does not', () => {
    const m = extendMaterial(new MeshStandardMaterial({ color: 0x336699 }), { id: 'x', uniforms: { uX: { value: 3 } }, fragment: { color_fragment: '// X' } });
    const plain = m.clone();
    expect(getExtensions(plain)).toHaveLength(0);
    const copy = cloneExtended(m);
    expect(copy).not.toBe(m);
    expect(copy.color.getHex()).toBe(0x336699);
    expect(getExtensions(copy).map((e) => e.id)).toEqual(['x']);
    expect(copy.customProgramCacheKey()).toBe(m.customProgramCacheKey());
    expect(compile(copy).fragmentShader).toContain('// X');
    // own uniform values for the clone, same program
    const own = { value: 7 };
    extendMaterial(copy, { ...getExtensions(m)[0], uniforms: { uX: own } });
    expect(compile(copy).uniforms.uX).toBe(own);
    expect(compile(m).uniforms.uX.value).toBe(3);
    expect(copy.customProgramCacheKey()).toBe(m.customProgramCacheKey());
  });
});

describe('defineChunk', () => {
  it('registers an include-guarded chunk', () => {
    defineChunk('vw_test_chunk', 'float vwTest() { return 1.0; }');
    expect(ShaderChunk.vw_test_chunk).toMatch(/^#ifndef VW_CHUNK_VW_TEST_CHUNK\n#define VW_CHUNK_VW_TEST_CHUNK\n/);
    expect(ShaderChunk.vw_test_chunk).toContain('float vwTest()');
    expect(ShaderChunk.vw_noise).toContain('float vwFbm2(vec2 p)');
    delete ShaderChunk.vw_test_chunk;
  });
});
