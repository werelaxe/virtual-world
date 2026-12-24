/** Летний сад: «Римский император Август» (ЛС-10), a sculpted bust (landmark/sculpt.js) on its own. */
import august from './summer-garden/sculpts/august.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('august', { august });
