/** Летний сад: Помона (ЛС-75), a sculpted statue (landmark/sculpt.js) on its own. */
import pomona from './summer-garden/sculpts/pomona.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('pomona', { pomona });
