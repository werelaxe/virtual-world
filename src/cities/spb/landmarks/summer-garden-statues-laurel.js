/** Летний сад: Юноша в лавровом венке (ЛС-22), a sculpted bust (landmark/sculpt.js) on its own. */
import laurel from './summer-garden/sculpts/laurel.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('laurel', { laurel });
