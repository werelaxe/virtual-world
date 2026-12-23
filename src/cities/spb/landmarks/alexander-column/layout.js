/**
 * The pedestal of the Alexander Column: where its parts lie, metres over the square, shared by the column and by its reliefs
 * (two models: the sculpture is drawn from close by only). The proportions are measured on a photograph of the arch side taken
 * from the General Staff arch, 200 m away (docs/style/landmarks.md §3.2).
 */
export const PLACE = { at: { e: 2.585, n: 1.475 }, facing: 323.5 };

/** Half width of the die, of the ground of its reliefs, of the cornice. */
export const DIE = 2.82, GROUND = 2.66, CORNICE = 3.26;
/** Heights: the granite block, the bronze block, the base moulding, the die, the cornice, the attic, the ring. */
export const Y = { block: 1.6, bronze: 3.1, base: 4.0, die: 4.42, cornice: 7.52, attic: 8.12, attic2: 8.6, ring: 9.4, shaft: 10.0 };

/**
 * The bronze of the pedestal and of its reliefs: brown, two stops lighter than the kit's `M.bronze`. In three photographs under a white sky
 * the reliefs measure 75-90 of 255 on average; in the dark bronze of the kit they were a black field on the shaded side.
 */
export const BRONZE = { plain: '#7A7166', relief: '#8A7F70' };

/** The sides in the order of `rotY(90 i)`: the palace, +x = 233.5 degrees, the arch, -x = 53.5 degrees. */
export const SIDES = ['palace', 'west', 'arch', 'east'];
