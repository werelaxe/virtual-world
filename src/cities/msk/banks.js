/**
 * The banks of Moscow (docs/style-msk/street.md 7): the river, the Yauza and the Vodootvodny canal stand between granite walls
 * with a solid granite parapet and no iron; ponds have grass banks, or a low granite course where a wall is mapped. No beach
 * inside the city. Read through the city module: `theCity().banks` (../index.js).
 */
import { WALL, RAIL } from '../../world/embankments/rules.js';

const GRANITE_WATER = /^(Москва|Москва-река|река Москва|Яуза|река Яуза|Водоотводный канал)$/;

/** The grey-pink granite of the 1930s (docs/design/scale.md 3.1). */
const STONE = 0x9a8f86;

export default {
  classify(name, kind, e, n, walled) {
    if (GRANITE_WATER.test(name || '')) return { wall: WALL.NEVA, rail: RAIL.NONE, parapet: true };
    return { wall: walled ? WALL.LOW : WALL.SLOPE, rail: RAIL.NONE, parapet: false };
  },
  beach: () => false,
  ownCorners: new Set(),
  stone: { canal: STONE, river: STONE, bridge: STONE },
};
