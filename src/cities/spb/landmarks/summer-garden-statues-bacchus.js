/** Летний сад: Вакх (ЛС-20), a sculpted bust (landmark/sculpt.js) on its own. */
import bacchus from './summer-garden/sculpts/bacchus.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('bacchus', { bacchus });
