/** Летний сад: Архитектура (ЛС-59), a sculpted statue (landmark/sculpt.js) on its own. */
import architecture from './summer-garden/sculpts/architecture.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('architecture', { architecture });
