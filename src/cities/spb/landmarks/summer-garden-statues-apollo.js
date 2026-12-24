/** Летний сад: Аполлон (ЛС-63), a sculpted bust (landmark/sculpt.js) on its own. */
import apollo from './summer-garden/sculpts/apollo.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('apollo', { apollo });
