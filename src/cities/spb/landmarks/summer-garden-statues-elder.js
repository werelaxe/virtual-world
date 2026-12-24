/** Летний сад: Старик (ЛС-80), a sculpted bust (landmark/sculpt.js) on its own. */
import elder from './summer-garden/sculpts/elder.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('elder', { elder });
