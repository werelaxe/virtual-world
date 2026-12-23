/** Летний сад: Мореплавание (ЛС-61), a sculpted statue (landmark/sculpt.js) on its own. */
import navigation from './summer-garden/sculpts/navigation.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('navigation', { navigation });
