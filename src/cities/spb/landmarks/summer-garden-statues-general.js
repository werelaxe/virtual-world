/** Летний сад: «Римский полководец» (ЛС-53), a sculpted bust (landmark/sculpt.js) on its own. */
import general from './summer-garden/sculpts/general.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('general', { general });
