/** Летний сад: Правосудие (ЛС-25), a sculpted statue (landmark/sculpt.js) on its own. */
import justice from './summer-garden/sculpts/justice.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('justice', { justice });
