// BRAKEBLOOM GRAND PRIX — roster, cups, tracks, items.
// 20 tracks x 2 directions = 40 layouts, 7 named corners each = 140 named
// corners, 16 drivers. Every name, kart and place here is original.

export const CUPS = [
  { name: 'Seedling Cup', medal: 'Bronze Bud', color: '#b5793b' },
  { name: 'Pollen Cup', medal: 'Silver Stamen', color: '#c9ccd6' },
  { name: 'Monsoon Cup', medal: 'Gold Petal', color: '#f2c14e' },
  { name: 'Ember Cup', medal: 'Ruby Bloom', color: '#e5484d' },
  { name: 'Moonroot Cup', medal: 'Moon Crown', color: '#9b8cf2' },
];

// surface: grip multiplier feel; weather: shown + light handling effect.
export const TRACKS = [
  ['Bramblewick Loop', 'Meadow tarmac', 'Sunny', 11], ['Puddleduck Causeway', 'Wet stone', 'Drizzle', 23],
  ['Cinder Market Mile', 'Brick', 'Heat haze', 37], ['Tamarind Terrace', 'Clay', 'Breeze', 41],
  ['Fogbell Harbour', 'Boardwalk', 'Sea fog', 53], ['Kite Hill Descent', 'Grass verge', 'Gusts', 67],
  ['Lantern Canal Run', 'Cobbles', 'Dusk', 71], ['Saltpan Speedway', 'Salt flat', 'Glare', 83],
  ['Monsoon Gutter GP', 'Flooded tar', 'Downpour', 97], ['Bamboo Switchbacks', 'Packed earth', 'Humid', 103],
  ['Ember Kiln Circuit', 'Ash asphalt', 'Sparks', 113], ['Volcano Rim Road', 'Basalt', 'Ash fall', 127],
  ['Pepperfield Oval', 'Red clay', 'Hot wind', 131], ['Dragonfly Marsh', 'Mud flats', 'Mist', 139],
  ['Night Market Neon', 'Polished tar', 'Clear night', 149], ['Rooftop Rainline', 'Roof felt', 'Light rain', 157],
  ['Moonroot Hollow', 'Root-bound loam', 'Moonlit', 163], ['Crystal Quarry', 'Gravel', 'Still air', 173],
  ['Aurora Ice Shelf', 'Ice', 'Aurora', 179], ['The Grand Greenhouse', 'Glasshouse tile', 'Steam', 191],
].map(([name, surface, weather, seed], i) => ({
  name, surface, weather, seed, cup: CUPS[Math.floor(i / 4)],
  laps: 3, lengthKm: (2.1 + (seed % 17) / 10).toFixed(1),
}));

const CORNER_A = ['Widow', 'Teapot', 'Mango', 'Copper', 'Velvet', 'Ginger', 'Harbour', 'Saffron', 'Turtle', 'Banyan',
  'Pepper', 'Lantern', 'Monsoon', 'Cinder', 'Willow', 'Marble', 'Coconut', 'Thunder', 'Paper', 'Honey'];
const CORNER_B = ['Elbow', 'Hairpin', 'Kink', 'Sweep', 'Chicane', 'Drop', 'Hook'];
// 20 x 7 = 140 distinct named corners, one set per track.
export function cornerNames(trackIndex) {
  return CORNER_B.map((b, j) => `${CORNER_A[(trackIndex * 7 + j * 3) % 20]} ${b}`);
}
export const CORNER_COUNT = 140;

// stats 1..10: speed, accel, grip, luck. personality drives AI behaviour.
export const DRIVERS = [
  ['Pippa Vale', 'Sunplum Speeder', '#e5484d', 8, 7, 7, 6, 'Brave braker'],
  ['Old Bram', 'Tractor Tortoise', '#7a9e43', 6, 5, 10, 5, 'Never lifts'],
  ['Suki Fern', 'Dragonfly Dart', '#2fb8a6', 9, 8, 5, 7, 'Drift artist'],
  ['Captain Nilo', 'Harbour Hauler', '#3e7cb1', 7, 6, 8, 6, 'Line keeper'],
  ['Maya Quill', 'Paper Plane Kart', '#f2c14e', 7, 9, 6, 8, 'Item gambler'],
  ['Rocco Flint', 'Kiln Brick', '#c96f2e', 9, 6, 6, 4, 'Late lunger'],
  ['Ivy Thistledown', 'Seedpod Sled', '#8fce62', 6, 8, 9, 7, 'Corner whisperer'],
  ['Zed Marlowe', 'Neon Noodle', '#9b8cf2', 10, 7, 4, 6, 'Show-off'],
  ['Auntie Rosa', 'Market Basket', '#e07bb0', 6, 7, 8, 9, 'Patient hunter'],
  ['Kaito Brine', 'Salt Skimmer', '#57b6e0', 8, 8, 6, 5, 'Early ripener'],
  ['Fennel Foxglove', 'Bramble Buggy', '#a05fd0', 7, 7, 7, 7, 'All-rounder'],
  ['Gus Puddle', 'Rain Barrel', '#5b8c5a', 5, 6, 10, 8, 'Wet-weather sage'],
  ['Luna Root', 'Moonmoth Moped-Kart', '#d8d3f0', 8, 9, 5, 6, 'Night owl'],
  ['Petra Quarry', 'Crystal Crusher', '#b8c4ce', 9, 5, 7, 5, 'Immovable'],
  ['Timo Gust', 'Kite Chaser', '#f28c4e', 7, 10, 5, 7, 'Launch rocket'],
  ['Wren Hollow', 'Acorn Arrow', '#c94f6d', 8, 7, 8, 6, 'Bloom banker'],
].map(([name, kart, color, spd, acc, grp, lck, trait]) =>
  ({ name, kart, color, spd, acc, grp, lck, trait }));

export const ITEMS = [
  { id: 'plum', name: 'Sunplum Boost', icon: '●', color: '#ffb02e', blurb: 'sweet speed, 2s' },
  { id: 'bramble', name: 'Bramble Bomb', icon: '✸', color: '#7a9e43', blurb: 'drop a spiky trap' },
  { id: 'pollen', name: 'Pollen Shield', icon: '◎', color: '#f7e26b', blurb: 'blocks one hit' },
  { id: 'gust', name: 'Gust Fan', icon: '≋', color: '#57b6e0', blurb: 'shove rivals sideways' },
  { id: 'mud', name: 'Mudpot', icon: '◍', color: '#8a5a33', blurb: 'slick patch behind you' },
  { id: 'bee', name: 'Magnet Bee', icon: '✿', color: '#f2c14e', blurb: 'homes to the kart ahead' },
  { id: 'acorn', name: 'Clockwork Acorn', icon: '◉', color: '#c96f2e', blurb: 'rolls forward, trips karts' },
  { id: 'dew', name: 'Dewdrop Veil', icon: '◌', color: '#9fd8e8', blurb: 'brief ghost grip' },
];

export const GRADES = {
  CLEAN: { points: 150, boost: 1.6, color: '#7ee081', line: 'braked in the sweet zone — full bloom!' },
  EARLY: { points: 60, boost: 0.7, color: '#f2c14e', line: 'over-braked — the bloom half-rotted' },
  LATE: { points: 25, boost: 0.3, color: '#f28c4e', line: 'braked past the board — sour fruit' },
  WIDE: { points: 0, boost: 0, color: '#e5484d', line: 'no brake, ran wide — no bloom' },
};

export const SCORE_FORMULA =
  'SCORE = finish pts (30/24/19/15/12/10/8/6/5/4/3/2/1…) + 150×CLEAN + 60×EARLY + 25×LATE + 40×blooms banked − 30×spins';
export const FINISH_POINTS = [30, 24, 19, 15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 1, 1, 1];
