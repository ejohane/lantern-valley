// What this tablet remembers: presents won, rows of lights, and the settings.
const KEY = 'lantern-valley', first = { gifts: [], rows: 0, who: 'fox', word: 0, runs: 0, taught: false, sounds: true, music: true, calm: false, sharks: [], lake: [], lilies: 0, trips: 0, races: 0, karts: [], pairs: 0, wear: {}, looks: 0, toys: [], hats: [], builds: 0, castle: 0, seeks: 0, found: [], knows: {}, maps: {}, done: {}, made: {}, step: {}, open: false };
let s = { ...first }; try { s = { ...first, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* nothing saved */ }
export const get = k => s[k];
export function set(k, v) { s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* can't save here */ } }
export function reset() { const { sounds, music, calm } = s; s = { ...first, gifts: [], sharks: [], lake: [], karts: [], toys: [], hats: [], wear: {}, found: [], knows: {}, maps: {}, done: {}, made: {}, step: {}, sounds, music, calm }; set('rows', 0); }
// How often each map has been finished. Up to three stars show on its card.
export const stars = (place, map) => get('done')[place + ':' + map] || 0;
export const finished = (place, map) => set('done', { ...get('done'), [place + ':' + map]: stars(place, map) + 1 });
