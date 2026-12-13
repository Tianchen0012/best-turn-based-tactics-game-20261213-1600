// Emberfall Tactics — static game data: terrain, unit classes and the two maps.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;

// moveCost: movement points to enter. evade: % added to the defender's dodge.
// defense: flat damage reduction for a unit standing here. heal: HP restored at
// the start of the owner's phase. flyers ignore cost and may cross anything.
export const TERRAIN = {
  '.': { name: 'Plains', moveCost: 1, evade: 0, defense: 0, heal: 0 },
  'F': { name: 'Forest', moveCost: 2, evade: 20, defense: 1, heal: 0 },
  'H': { name: 'Hill', moveCost: 2, evade: 15, defense: 1, heal: 0 },
  '~': { name: 'River', moveCost: Infinity, evade: 0, defense: 0, heal: 0 },
  '=': { name: 'Bridge', moveCost: 1, evade: 0, defense: 0, heal: 0 },
  '+': { name: 'Fort', moveCost: 1, evade: 10, defense: 2, heal: 3 },
  '#': { name: 'Cliff', moveCost: Infinity, evade: 0, defense: 0, heal: 0 },
};

// Five player classes with distinct silhouettes, movement and ranges, plus the
// enemy roster. weapon: sword/lance/axe/bow/fire/staff drives the drawn icon
// and combat rules (bow = range 2-3, fire = pierces half defense, staff = heal).
export const CLASSES = {
  captain:  { label: 'Captain',       weapon: 'sword', hp: 28, atk: 12, def: 6, spd: 7, move: 5, rangeMin: 1, rangeMax: 1, hit: 92, crit: 10, color: '#2f6fe4', trim: '#ffd97a' },
  cavalier: { label: 'Cavalier',      weapon: 'lance', hp: 26, atk: 10, def: 5, spd: 8, move: 7, rangeMin: 1, rangeMax: 1, hit: 90, crit: 8,  color: '#37a6c9', trim: '#e8fbff' },
  archer:   { label: 'Archer',        weapon: 'bow',   hp: 19, atk: 10, def: 3, spd: 9, move: 5, rangeMin: 2, rangeMax: 3, hit: 88, crit: 14, color: '#3f9e57', trim: '#eaffea' },
  mage:     { label: 'Ember Mage',    weapon: 'fire',  hp: 18, atk: 13, def: 2, spd: 6, move: 5, rangeMin: 1, rangeMax: 2, hit: 86, crit: 12, color: '#8a4fd3', trim: '#ffb35c' },
  cleric:   { label: 'Cleric',        weapon: 'staff', hp: 19, atk: 6,  def: 3, spd: 7, move: 5, rangeMin: 1, rangeMax: 1, hit: 90, crit: 0,  color: '#e8e3d5', trim: '#d9a441', healer: true, healPower: 12 },
  pegasus:  { label: 'Pegasus Rider', weapon: 'lance', hp: 21, atk: 9,  def: 4, spd: 11, move: 7, rangeMin: 1, rangeMax: 1, hit: 90, crit: 10, color: '#e6f2ff', trim: '#5aa2e8', flying: true },
  brigand:  { label: 'Brigand',       weapon: 'axe',   hp: 23, atk: 9, def: 3, spd: 5, move: 5, rangeMin: 1, rangeMax: 1, hit: 84, crit: 6,  color: '#b3543a', trim: '#3a241c' },
  raider:   { label: 'Raider',        weapon: 'sword', hp: 21, atk: 9,  def: 4, spd: 8, move: 6, rangeMin: 1, rangeMax: 1, hit: 84, crit: 8,  color: '#a03a3a', trim: '#2c2c34' },
  hexer:    { label: 'Hexer',         weapon: 'fire',  hp: 17, atk: 11, def: 2, spd: 6, move: 5, rangeMin: 1, rangeMax: 2, hit: 80, crit: 10, color: '#5c2e6e', trim: '#c86ee8' },
  deadeye:  { label: 'Deadeye',       weapon: 'bow',   hp: 18, atk: 9,  def: 3, spd: 8, move: 5, rangeMin: 2, rangeMax: 3, hit: 82, crit: 12, color: '#6e5636', trim: '#241a10' },
  warlord:  { label: 'Warlord',       weapon: 'axe',   hp: 30, atk: 12, def: 6, spd: 6, move: 4, rangeMin: 1, rangeMax: 1, hit: 88, crit: 12, color: '#7a1f1f', trim: '#ffd97a', boss: true },
};

// Map 1: a river splits the field; one bridge, one ford of forest. Map 2: the
// Ember Keep courtyard, the warlord holding the fort between cliffs.
export const MAPS = [
  {
    name: 'Map 1 · River Crossing',
    story: 'Raiders burned the mill at Emberfall and fled east across the river. ' +
      'Captain Rowan leads five companions in pursuit. Cross the bridge, ' +
      'use the forests for cover, and rout every raider — if Rowan falls, all is lost.',
    grid: [
      '..F...~~..F.',
      '.F....~~.F..',
      '....H.~~....',
      '..F...==..F.',
      '......~~....',
      '.H....~~.H..',
      '....F.~~....',
      '..F...~~..F.',
      '.....+~~....',
    ],
    player: [
      ['captain', 'Rowan', 2, 4],
      ['cavalier', 'Bram', 1, 3],
      ['archer', 'Sylvi', 1, 5],
      ['mage', 'Ondine', 2, 6],
      ['cleric', 'Mira', 0, 4],
      ['pegasus', 'Talia', 2, 2],
    ],
    enemy: [
      ['brigand', 'Ghor', 8, 3],
      ['raider', 'Vex', 9, 4],
      ['deadeye', 'Pell', 10, 2],
      ['brigand', 'Ursa', 8, 5],
      ['hexer', 'Morvain', 10, 6],
      ['raider', 'Kett', 9, 7],
    ],
  },
  {
    name: 'Map 2 · The Ember Keep',
    story: 'The raiders\' warlord, Dravok, holds the old Ember Keep. ' +
      'Storm the courtyard, break his guard, and bring him down on his own fort.',
    grid: [
      '##..F....F##',
      '#....HH....#',
      '..F......F..',
      '....#..#....',
      '.F..#++#..F.',
      '....#..#....',
      '..F......F..',
      '.H...FF...H.',
      '....F..F....',
    ],
    player: [
      ['captain', 'Rowan', 5, 8],
      ['cavalier', 'Bram', 3, 7],
      ['archer', 'Sylvi', 4, 8],
      ['mage', 'Ondine', 7, 8],
      ['cleric', 'Mira', 6, 8],
      ['pegasus', 'Talia', 8, 7],
    ],
    enemy: [
      ['warlord', 'Dravok', 5, 4],
      ['raider', 'Vex', 3, 3],
      ['brigand', 'Ghor', 8, 3],
      ['deadeye', 'Pell', 2, 2],
      ['hexer', 'Morvain', 9, 2],
      ['raider', 'Kett', 5, 1],
      ['brigand', 'Ursa', 6, 1],
    ],
  },
];
