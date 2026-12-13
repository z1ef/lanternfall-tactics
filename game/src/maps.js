// The three campaign maps. Rows are strings of terrain glyphs (see TERRAIN in config.js).
// Every map ends: clear the enemy force to advance; lose every lantern-bearer and the dark wins.

export const MAPS = [
  {
    name: 'Map 1 — The Sunken Ford',
    objective: 'Defeat the husk pack holding the ford.',
    rows: [
      '....F...H...',
      '..F....F....',
      '....~~......',
      '.H..~~..F...',
      '....BB......',
      '....~~..H...',
      '..F.~~......',
      '....~~..F...',
      '.H......+...',
    ],
    player: [
      ['blade', 1, 4], ['archer', 0, 3], ['lancer', 1, 6], ['acolyte', 0, 5],
    ],
    enemy: [
      ['husk', 8, 3], ['husk', 9, 5], ['spitter', 10, 4], ['husk', 8, 6],
    ],
  },
  {
    name: 'Map 2 — Lanternwood Ambush',
    objective: 'Wraiths haunt the woods. Hold the shrine fort.',
    rows: [
      '.F..F....F..',
      '..F....H....',
      '.F..FF...F..',
      '....F....+..',
      '..H....F....',
      '.F...FF...H.',
      '....F.......',
      '..F....F..F.',
      '.H..F....F..',
    ],
    player: [
      ['blade', 5, 4], ['archer', 4, 3], ['lancer', 6, 5], ['acolyte', 5, 5], ['pyre', 4, 5],
    ],
    enemy: [
      ['wraith', 1, 1], ['wraith', 10, 2], ['husk', 2, 6], ['spitter', 9, 6], ['husk', 10, 7],
    ],
  },
  {
    name: 'Map 3 — The Brute at Ember Hill',
    objective: 'Break the brute warband on the hill. Every lantern counts.',
    rows: [
      '....HHH.....',
      '..F.H+H..F..',
      '....HHH..~~.',
      '.F......~~..',
      '....F...BB..',
      '..H.....~~..',
      '....F..~~...',
      '.F......~~..',
      '....H.......',
    ],
    player: [
      ['blade', 1, 4], ['archer', 0, 3], ['lancer', 1, 6], ['acolyte', 0, 5], ['pyre', 0, 4],
    ],
    enemy: [
      ['brute', 5, 1], ['husk', 4, 2], ['husk', 7, 2], ['spitter', 6, 0], ['wraith', 9, 5], ['spitter', 8, 7],
    ],
  },
];
