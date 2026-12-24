/** The group on the left hand of the arch: the same three women under a globe turned about the vertical, so that its bands fall to the right. */
import { build as group } from './nymphs.js';

export { BOUNDS, CLOSED, FINE, CLOSE, VIEWS } from './nymphs.js';
export const build = (params = {}) => group({ ...params, turn: -100 });
