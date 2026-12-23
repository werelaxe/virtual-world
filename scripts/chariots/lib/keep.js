/** Places of a sculpt that stay dense when it is thinned (heads, hands): the makers mark them while they build, `bake.mjs` turns them into the regions of the recipe. */
export const marks = [];
/** `c` the middle, `r` half the edge of the box, in the maker's own frame. */
export const mark = (name, c, r) => { marks.push({ name, c: c.slice(0, 3), r }); };
