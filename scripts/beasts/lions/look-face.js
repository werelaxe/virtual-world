import { face } from './face.js';
export const build = ({ part }) => face(part && part[0] === '{' ? JSON.parse(part) : {});
