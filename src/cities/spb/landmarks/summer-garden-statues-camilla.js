/** Летний сад: Камилла (ЛС-33), a sculpted bust (landmark/sculpt.js) on its own. */
import camilla from './summer-garden/sculpts/camilla.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('camilla', { camilla });
