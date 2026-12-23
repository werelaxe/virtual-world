/** Летний сад: Флора (ЛС-57), a sculpted statue (landmark/sculpt.js) on its own. */
import flora from './summer-garden/sculpts/flora.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('flora', { flora });
