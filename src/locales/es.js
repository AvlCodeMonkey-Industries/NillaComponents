/**
 * Spanish text for the components. Importing it is all that's needed: it's used wherever the page's language is Spanish.
 */
import { setLocale } from '../utils/locale.js';
import es from './es.json' with { type: 'json' };

setLocale('es', es);

export default es;
