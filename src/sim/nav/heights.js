/**
 * Surface heights for the navigation graphs: the ground of `ctx.world.ground` and, on bridges, the deck
 * profile of docs/data-format.md (BridgePiece). An edge on a bridge carries the bridge id (`edgeBridge`); the
 * parameters of the bridges are collected from the tiles as they load, so a bridge whose tiles have never
 * been loaded is flat at kerb height until they are.
 */
import { bridgeDeckHeight } from '../../core/geo.js';

export class NavHeights {
  /**
   * @param {{curb?: number, ground?: {heightAt: Function}|null}} [opts]
   */
  constructor(opts = {}) {
    /** `ctx.city.curbHeight`. */
    this.curb = opts.curb !== undefined ? opts.curb : 0.15;
    /** `ctx.world.ground`, or null while the tile system is not there. */
    this.ground = opts.ground || null;
    /** Bridge parameters by bridge id. @type {Array<{ax: ArrayLike<number>, L: number, rise: number, ramp: number}|undefined>} */
    this.bridges = [];
    /** Number of bridges known. */
    this.bridgeCount = 0;
    /** Bumped whenever a bridge becomes known (cached polylines over bridges are stale then). */
    this.version = 0;
  }

  /**
   * Remember bridges (BridgePiece objects of a tile, or the `decks` of its ground lookup data).
   * @param {Array<{id: number, ax: ArrayLike<number>, L: number, rise: number, ramp: number}>|null|undefined} list
   */
  addBridges(list) {
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b || !(b.id > 0) || this.bridges[b.id] || !b.ax || b.ax.length < 4) continue;
      this.bridges[b.id] = { ax: b.ax, L: b.L, rise: b.rise || 0, ramp: b.ramp > 0 ? b.ramp : 0.5 };
      this.bridgeCount++;
      this.version++;
    }
  }

  /** True when the profile of this bridge is known. */
  hasBridge(id) {
    return !!this.bridges[id];
  }

  /**
   * Height of the surface a vehicle drives on.
   * @param {number} x world @param {number} z world
   * @param {number} bridge bridge id of the edge (0 = on the ground)
   */
  road(x, z, bridge) {
    if (bridge) {
      const b = this.bridges[bridge];
      return b ? bridgeDeckHeight(b, x, -z, this.curb) : this.curb;
    }
    const g = this.ground;
    if (!g) return 0;
    // The roadway, or the land where a lane crosses a square or a yard: the highest surface up to just above
    // the kerb, so that the low end of a bridge ramp beside the road is never picked up. Not the water bed.
    const lim = this.curb + 0.05;
    const y = g.heightAt(x, z, lim);
    return y > 0 && y <= lim ? y : 0;
  }

  /**
   * Height of the surface a pedestrian walks on.
   * @param {number} x world @param {number} z world
   * @param {number} bridge bridge id of the edge (0 = on the ground)
   */
  walk(x, z, bridge) {
    if (bridge) {
      const b = this.bridges[bridge];
      return b ? bridgeDeckHeight(b, x, -z, this.curb) : this.curb;
    }
    const g = this.ground;
    if (!g) return this.curb;
    // The pavement (lower at dropped kerbs), or the roadway on a crossing. A walking line that spills over
    // the water edge of an embankment stays at kerb height instead of dropping to the bed.
    const lim = this.curb + 0.05;
    const y = g.heightAt(x, z, lim);
    if (g.inWell) return y; // on the stairs of an underpass
    if (y < -0.01) return this.curb;
    return y > 0 && y <= lim ? y : 0;
  }
}
