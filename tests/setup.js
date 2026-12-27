// Runs before every test file: the tests stand in Petersburg, as they did when its tables lived in the shared code.
// A test of another city says so itself: `await useCity('msk')`.
import { useCity } from '../src/cities/index.js';

await useCity('spb');
