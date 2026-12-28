// Every map in every place, in the order they open. Finishing one opens the next. Each time a map is finished it gets a little harder.
import { get, set, stars } from './save.js';
const m = (id, name, words = [], rows = []) => ({ id, name, words, rows });
const R = [['red', 'yellow', 'blue'], ['green', 'pink', 'orange'], ['purple', 'green', 'red', 'yellow'], ['blue', 'orange', 'pink', 'purple'], ['yellow', 'red', 'purple', 'green', 'blue']], rows = n => R.map((_, i) => R[(i + n) % R.length]).sort((a, b) => a.length - b.length);
export const MAPS = {
  ski: [m('snow', 'Snowy mountain', ['star', 'owl', 'sled', 'bell'], [['red', 'yellow', 'blue'], ['green', 'pink', 'orange', 'blue'], ['purple', 'red', 'green', 'yellow', 'pink']]), m('blossom', 'Blossom hill', ['cup', 'duck', 'bear', 'tree'], rows(1)), m('candy', 'Candy mountain', ['cake', 'ball', 'drum', 'gift'], rows(2)), m('canyon', 'Dragon canyon', ['wand', 'fish', 'robot', 'shark'], rows(3)), m('stars', 'Starry mountain', ['rocket', 'teapot', 'camera', 'guitar'], rows(4))],
  karts: [m('snow', 'Lantern woods', ['car', 'van', 'jeep', 'fast', 'zoom', 'race'], rows(0)), m('beach', 'Beach island', ['sun', 'sand', 'palm', 'wave', 'beach'], rows(1)), m('candy', 'Candy road', ['jam', 'gum', 'mint', 'cake', 'candy'], rows(2)), m('canyon', 'Dragon road', ['hot', 'rock', 'lava', 'horn', 'dragon'], rows(3)), m('stars', 'Star road', ['moon', 'star', 'ship', 'comet', 'planet'], rows(4))],
  fishing: [m('lake', 'Lantern lake', ['duck', 'moon', 'boat', 'swan'], rows(0)), m('lagoon', 'Palm lagoon', ['sun', 'crab', 'reef', 'shell'], rows(1)), m('cove', 'Pirate cove', ['map', 'gold', 'ship', 'chest'], rows(2)), m('pool', 'Moonlight pool', ['gem', 'glow', 'star', 'pearl'], rows(3))],
  seek: [m('market', 'Lantern market'), m('harbour', 'Beach harbour'), m('town', 'Truck town'), m('castle', 'Dragon castle'), m('moon', 'Moon base')],
  bricks: [m('clouds', 'Cloud islands'), m('ocean', 'Ocean islands'), m('candy', 'Candy clouds'), m('space', 'Outer space')],
  dressing: [m('circus', 'Circus tent'), m('ball', 'Royal ball'), m('sea', 'Under the sea'), m('night', 'Starry night')],
};
export const mapOf = (place, id) => MAPS[place].find(q => q.id === id) || MAPS[place][0];
// The next word or row of colours for this map
export function goalOf(place, id, who) { const q = mapOf(place, id), n = get('step')[`${place}:${id}:${who}`] || 0; return who === 'fox' ? [...q.words[n % q.words.length]] : q.rows[n % q.rows.length]; }
export const nextGoal = (place, id, who) => { const k = `${place}:${id}:${who}`, n = get('step'); set('step', { ...n, [k]: (n[k] || 0) + 1 }); };
export const isOpen = (place, i) => i === 0 || get('open') || stars(place, MAPS[place][i - 1].id) > 0 || stars(place, MAPS[place][i].id) > 0;
