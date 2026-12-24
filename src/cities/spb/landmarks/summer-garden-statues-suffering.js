/** Летний сад: Старик, «Страдание» (ЛС-17), a sculpted bust (landmark/sculpt.js) on its own. */
import suffering from './summer-garden/sculpts/suffering.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('suffering', { suffering });
