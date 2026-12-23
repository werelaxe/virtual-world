/** Летний сад: Вертумн (ЛС-73), a sculpted statue (landmark/sculpt.js) on its own. */
import vertumnus from './summer-garden/sculpts/vertumnus.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('vertumnus', { vertumnus });
