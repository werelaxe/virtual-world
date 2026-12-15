/**
 * Codes shared by the modern style modules, their elements, the present-day layer and their shader (glsl.js).
 * Kept free of imports so that the modules can load in any order (plan.js imports the modules).
 */

/** Column types and lit classes, as in plan.js. */
export const COL_WIN = 0;
export const COL_BLIND = 1;
export const COL_DOOR = 2;
export const COL_ARCH = 3;
export const COL_SHOP = 4;
export const COL_SHOPDOOR = 5;
export const COL_STAIR = 6;
export const LIT_HOME = 0;
export const LIT_STAIR = 1;
export const LIT_SHOP = 2;
export const LIT_NEVER = 3;

/**
 * Surface code 25 `SURF_SHEET`: sheet steel, louvres, shutters, garage doors, glass blocks, nets and the fronts of
 * air conditioners. uv 0..1 over the quad; `aCell` = pattern, marking flags, width in 2 cm, height in 4 cm;
 * `aWin.x` a hash.
 */
export const SURF_SHEET = 25;

/** Patterns of `SURF_SHEET` (`aCell.x`). */
export const SHEET_DOOR = 0; // flat steel door in a frame
export const SHEET_RIBS = 1; // vertical ribbed (corrugated) sheet
export const SHEET_SHUTTER = 2; // roller shutter
export const SHEET_LOUVRE = 3; // louvre grille
export const SHEET_PANEL = 4; // plain painted sheet with seams
export const SHEET_GARAGE = 5; // garage swing doors, two leaves
export const SHEET_SECTIONAL = 6; // sectional door with a row of windows
export const SHEET_GLASSBLOCK = 7; // glass blocks
export const SHEET_NET = 8; // green scaffold net (cut out by the shader)
export const SHEET_AC = 9; // front of an air conditioner
export const SHEET_PLYWOOD = 10; // boarded up opening
export const SHEET_FASCIA = 11; // sign band of a kiosk or a shop

/** Marking flags of `SURF_SHEET` (`aCell.y` bits). */
export const MARK_INTERCOM = 1;
export const MARK_DANGER = 2; // yellow triangle with a lightning bolt
export const MARK_STENCIL = 4; // stencilled number
export const MARK_RUST = 8;
export const MARK_GRAFFITI = 16;

/** Wall finishes of the modern classes (`aSurf.y` of plain walls and panels, 16 and up; see glsl.js). */
export const MAT_PANEL_PAINT = 16; // painted or raw concrete panels (joints drawn as geometry / by the panel shader)
export const MAT_PANEL_TILE = 17; // panels faced with 48 mm ceramic tiles
export const MAT_AGGREGATE = 18; // exposed aggregate panels
export const MAT_CASSETTE = 19; // metal cassettes of a ventilated front
export const MAT_STONE_SLAB = 20; // limestone or stone-look slabs
export const MAT_SANDWICH = 21; // horizontal sandwich panels
export const MAT_RENDER = 22; // worn cement render, brick showing through
export const MAT_GRANITE = 23; // polished granite slabs of a contemporary ground floor

/** `SURF_DOOR` variants of the modern doors (`o.leaf`): drawn as `SURF_SHEET` by elements/modern.js. */
export const LEAF_STEEL = 10; // steel entrance door with an intercom
export const LEAF_STEEL_PLAIN = 11; // steel door without an intercom (service, substation)
export const LEAF_GARAGE = 12;
export const LEAF_SHUTTER = 13;
export const LEAF_SECTIONAL = 14;
export const LEAF_GLASS = 15; // aluminium glazed door of an office or a shop
export const LEAF_OPEN = 16; // no leaf: an open mouth (a parking ramp), drawn by the module
