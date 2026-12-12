// The five flooded halls of the atlas. Each is bigger, darker and better guarded than the last,
// and each wears its own stone, water and lantern light so a screenshot names its depth at once.
export const LEVELS = [
  {
    name: 'I · The Moss Stair', cols: 21, rows: 15, keys: 1, gems: 8, flasks: 3, wisps: 0,
    braid: 0.32, parSeconds: 60,
    theme: { floorA: '#2c3a33', floorB: '#243129', wall: '#4a5d4e', wallTop: '#6d8567', wallEdge: '#1c2620',
             water: '#2e6f6a', glow: '#ffd98a', accent: '#9fd66e', fog: '#0a120d', name: 'moss' },
    intro: 'Find the brass key. Open the gate. Reach the stair of light.',
  },
  {
    name: 'II · The Drowned Gallery', cols: 25, rows: 17, keys: 1, gems: 10, flasks: 3, wisps: 1,
    braid: 0.26, parSeconds: 85,
    theme: { floorA: '#22303e', floorB: '#1a2632', wall: '#3d5468', wallTop: '#5d7d94', wallEdge: '#131e28',
             water: '#2b7fa3', glow: '#ffe3a1', accent: '#6fd3e7', fog: '#08111a', name: 'flood' },
    intro: 'A pale wisp walks these halls. Touch it and the shrine takes you back, ten seconds poorer.',
  },
  {
    name: 'III · The Ember Vault', cols: 27, rows: 19, keys: 2, gems: 12, flasks: 4, wisps: 2,
    braid: 0.22, parSeconds: 115,
    theme: { floorA: '#38271f', floorB: '#2c1e17', wall: '#5d4034', wallTop: '#8a5f47', wallEdge: '#211410',
             water: '#b4552a', glow: '#ffc46b', accent: '#ff9a4d', fog: '#140a06', name: 'ember' },
    intro: 'Two keys this time, and the vault keeps its own patrols.',
  },
  {
    name: 'IV · The Violet Deep', cols: 31, rows: 21, keys: 2, gems: 14, flasks: 4, wisps: 3,
    braid: 0.18, parSeconds: 145,
    theme: { floorA: '#2b2540', floorB: '#211c33', wall: '#473d66', wallTop: '#695a91', wallEdge: '#171228',
             water: '#5b4fae', glow: '#ffe9b0', accent: '#b79aff', fog: '#0c0918', name: 'violet' },
    intro: 'The map is your memory here. Trust what it has filled in.',
  },
  {
    name: 'V · The Gilded Heart', cols: 35, rows: 23, keys: 3, gems: 18, flasks: 5, wisps: 4,
    braid: 0.15, parSeconds: 190,
    theme: { floorA: '#38311e', floorB: '#2c2717', wall: '#5e5230', wallTop: '#8f7c46', wallEdge: '#201a0d',
             water: '#a8873a', glow: '#fff0b8', accent: '#ffd968', fog: '#130f05', name: 'gilded' },
    intro: 'Three keys, four wisps, one way out. Chart it all.',
  },
];

export function levelAt(index) {
  return LEVELS[Math.min(index, LEVELS.length - 1)];
}
