/** Летний сад: «Римлянин» (ЛС-55), a sculpted bust (landmark/sculpt.js) on its own. */
import roman from './summer-garden/sculpts/roman.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('roman', { roman });
