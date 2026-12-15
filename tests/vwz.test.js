import { describe, it, expect, vi, afterEach } from 'vitest';
import { gzipSync } from 'node:zlib';
import { isGzip, decodeVwz, fetchVwz, fetchJson } from '../src/core/vwz.js';

const value = { format: 1, ci: -1, cj: 0, tiles: { '-4_0': { i: -4, j: 0, n: 'Нева' } } };
const json = new TextEncoder().encode(JSON.stringify(value));
const gz = new Uint8Array(gzipSync(json));

describe('vwz reader', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('detects the gzip magic bytes', () => {
    expect(isGzip(gz)).toBe(true);
    expect(isGzip(json)).toBe(false);
    expect(isGzip(new Uint8Array(0))).toBe(false);
  });

  it('decodes a gzip stream', async () => {
    expect(await decodeVwz(gz)).toEqual(value);
    expect(await decodeVwz(gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength))).toEqual(value);
  });

  it('falls back to plain JSON when the host already decompressed the file', async () => {
    expect(await decodeVwz(json)).toEqual(value);
  });

  it('reports an HTML answer (missing file on a dev server) clearly, with the URL', async () => {
    const html = new TextEncoder().encode('<!doctype html><html></html>');
    await expect(decodeVwz(html)).rejects.toThrow(/not a vwz file/);
    vi.stubGlobal('fetch', async () => ({ ok: true, status: 200, arrayBuffer: async () => html.buffer }));
    await expect(fetchVwz('https://h/data/spb/chunks/9_9.vwz')).rejects.toThrow(/9_9\.vwz: not a vwz file/);
  });

  it('fetchVwz and fetchJson report HTTP errors', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 404 }));
    await expect(fetchVwz('https://h/x.vwz')).rejects.toThrow('https://h/x.vwz: HTTP 404');
    await expect(fetchJson('https://h/x.json')).rejects.toThrow('https://h/x.json: HTTP 404');
    vi.stubGlobal('fetch', async () => ({ ok: true, status: 200, arrayBuffer: async () => gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength) }));
    expect(await fetchVwz('https://h/x.vwz')).toEqual(value);
  });
});
