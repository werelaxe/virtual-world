/** Летний сад: Изобилие (ЛС-64), a sculpted bust (landmark/sculpt.js) on its own. */
import plenty from './summer-garden/sculpts/plenty.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('plenty', { plenty });
