/** Летний сад: Старик, «Ирония» (ЛС-16), a sculpted bust (landmark/sculpt.js) on its own. */
import irony from './summer-garden/sculpts/irony.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('irony', { irony });
