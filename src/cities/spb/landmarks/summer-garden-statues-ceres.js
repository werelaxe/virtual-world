/** Летний сад: Церера (ЛС-24), a sculpted statue (landmark/sculpt.js) on its own. */
import ceres from './summer-garden/sculpts/ceres.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('ceres', { ceres });
