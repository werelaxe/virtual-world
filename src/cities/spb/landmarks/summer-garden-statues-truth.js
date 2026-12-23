/** Летний сад: Истина (ЛС-27), a sculpted statue (landmark/sculpt.js) on its own. */
import truth from './summer-garden/sculpts/truth.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('truth', { truth });
