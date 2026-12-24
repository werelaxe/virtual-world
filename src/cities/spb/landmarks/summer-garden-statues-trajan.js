/** Летний сад: Траян (ЛС-7), a sculpted bust (landmark/sculpt.js) on its own. */
import trajan from './summer-garden/sculpts/trajan.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('trajan', { trajan });
