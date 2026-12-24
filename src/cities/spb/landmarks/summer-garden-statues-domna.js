/** Летний сад: Женщина в диадеме, Юлия Домна (ЛС-42), a sculpted bust (landmark/sculpt.js) on its own. */
import domna from './summer-garden/sculpts/domna.far.js';
import { statueModel } from './summer-garden/statuary.js';

export const { meta, build, collision, sculpts } = statueModel('domna', { domna });
