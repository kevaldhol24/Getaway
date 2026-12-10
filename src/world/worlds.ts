import type { WorldId } from '../sim/Tuning';

/**
 * How each world looks (its feel lives in WORLDS in Tuning.ts). Models are Kenney Nature Kit names; `paint` repaints
 * their materials by name (on top of the base paint in kenney.ts); `snowTop` whitens every face that looks up (snow on
 * trees and rocks). Up to 5 trees, 4 stones and 10 plants (the view's slots). Small stones are never scenery (weight
 * 0): they're pebbles you feel (src/sim/pebbles.ts); a desert's short cactus is only ever a solid obstacle.
 */
export interface WorldLook {
  sky: number;
  /** Hemisphere light: from the sky, from the ground. */
  skyLight: number;
  groundLight: number;
  /** Ground texture: base colour, then soft blobs (light and dark), small dirt spots, fine speckles (CSS colours). */
  ground: { base: string; light: string; dark: string; spots: string; speck: string };
  /** Ground patches (flat shapes on the ground), water and shore. */
  patches: number[];
  water: number;
  shore: number;
  trees: string[];
  stones: string[];
  plants: string[];
  plantWeights: number[];
  plantsPerChunk: number;
  /** Pebble models (each must be in `plants`, with weight 0 so it's never scenery): src/sim/pebbles.ts. */
  pebbles: string[];
  /** Drawn size of the pebble models (some kits' small rocks are near car size; pebbles must read as small). */
  pebbleScale: number;
  paint: Record<string, number>;
  snowTop?: number;
  /** Lakes are lava: the surface glows (emissive) and splashes are fiery. */
  lavaGlow?: boolean;
  /** Draw the ground patches as craters (a dark floor inside a light rim). */
  craters?: boolean;
  /** Colour of the checkpoint arrow (default white; dark on bright snow and ice so it shows). */
  pointer?: number;
  /** Dust kicked up by the wheels, and the colour of tyre marks. */
  dust: number;
  skid: number;
}

export const WORLD_LOOKS: Record<WorldId, WorldLook> = {
  // Beach (trial, 10 Dec 2026): pale sand, palms, sun-bleached rocks, lots of turquoise sea (WORLDS.beach.lakes).
  beach: {
    sky: 0xa8e4f6, skyLight: 0xffffff, groundLight: 0xc8a86a,
    ground: { base: '#f2dba0', light: 'rgba(255,240,200,0.4)', dark: 'rgba(214,180,120,0.3)', spots: 'rgba(200,160,110,0.25)', speck: 'rgba(180,150,100,0.3)' },
    patches: [0xe4c486, 0xf8e8be, 0xd8b678], water: 0x1fc2d4, shore: 0xfff3d6,
    trees: ['tree_palmTall', 'tree_palmBend', 'tree_palmTall', 'tree_palmBend', 'tree_palmTall'],
    stones: ['rock_largeA', 'rock_largeC', 'stone_largeB', 'stone_largeD'],
    plants: ['grass', 'plant_flatShort', 'rock_smallFlatA', 'stone_smallA'],
    plantWeights: [3, 2, 0, 0], plantsPerChunk: 8, pebbles: ['rock_smallFlatA', 'stone_smallA'], pebbleScale: 1,
    paint: { leafsGreen: 0x3fae4a, leafsDark: 0x2f8f44, woodBark: 0xa07a4e, woodBarkDark: 0x8a6440, grass: 0x8fb84a, stone: 0xd8ccb4, stoneDark: 0xbcae94, dirt: 0xc8a46a },
    dust: 0xf4e2b4, skid: 0xb89660,
  },
  // Junkyard (trial, 10 Dec 2026): oily dirt, piles of crushed cars (Car Kit, `junk:` in kenney.ts), tyre stacks,
  // jump ramps (src/sim/ramps.ts). No water.
  junkyard: {
    sky: 0xc9cfd2, skyLight: 0xf4efe6, groundLight: 0x6a5a48,
    ground: { base: '#94876f', light: 'rgba(170,155,130,0.18)', dark: 'rgba(80,70,58,0.16)', spots: 'rgba(50,44,38,0.2)', speck: 'rgba(110,95,78,0.25)' },
    patches: [0x857862, 0x7c705c, 0x8f846e], water: 0x3a4a52, shore: 0x6a5e50,
    trees: ['junk:tyres', 'junk:tyres', 'junk:tyres', 'junk:tyres', 'junk:tyres'],
    stones: ['junk:pileA', 'junk:pileB', 'junk:pileC', 'junk:pileD'],
    plants: ['grass', 'plant_bushSmall', 'rock_smallA', 'rock_smallFlatA'],
    plantWeights: [3, 1, 0, 0], plantsPerChunk: 8, pebbles: ['rock_smallA', 'rock_smallFlatA'], pebbleScale: 1,
    paint: { grass: 0x7a8a46, leafsGreen: 0x6a7a3e, stone: 0x6a625a, stoneDark: 0x5a524a },
    dust: 0xa89a82, skid: 0x2a241e,
  },
  grass: {
    sky: 0x9fd8f0, skyLight: 0xf2f8ff, groundLight: 0x6a7f3c,
    ground: { base: '#6cc04a', light: 'rgba(128,204,88,0.22)', dark: 'rgba(96,178,66,0.35)', spots: 'rgba(170,150,96,0.3)', speck: 'rgba(70,150,55,0.35)' },
    patches: [0x5aa83f, 0x5aa83f, 0x9c8256], water: 0x3fb4e0, shore: 0xf6dc9a,
    trees: ['tree_default', 'tree_oak', 'tree_fat', 'tree_detailed', 'tree_pineRoundA'],
    stones: ['stone_largeB', 'stone_largeC', 'stone_largeD', 'stone_largeF'],
    plants: ['grass', 'grass_large', 'grass_leafs', 'plant_bush', 'plant_bushSmall', 'flower_redA', 'flower_yellowA', 'flower_purpleA', 'mushroom_redGroup', 'stone_smallA'],
    plantWeights: [6, 4, 5, 2, 3, 2, 2, 2, 1, 0], plantsPerChunk: 34, pebbles: ['stone_smallA'], pebbleScale: 1,
    paint: {}, dust: 0xd9c9a0, skid: 0x1d2a16,
  },
  autumn: {
    sky: 0xf3d9b0, skyLight: 0xfff0dc, groundLight: 0x8a6a3a,
    ground: { base: '#b9a046', light: 'rgba(226,170,70,0.3)', dark: 'rgba(150,120,50,0.35)', spots: 'rgba(200,90,40,0.35)', speck: 'rgba(170,80,30,0.4)' },
    patches: [0xd2873a, 0xc0662e, 0x8a6a3a], water: 0x4a9fc0, shore: 0xd9c08a,
    trees: ['tree_default_fall', 'tree_oak_fall', 'tree_fat_fall', 'tree_detailed_fall', 'tree_cone_fall'],
    stones: ['stone_largeB', 'stone_largeC', 'stone_largeD', 'stone_largeF'],
    plants: ['grass', 'grass_large', 'plant_bush', 'plant_bushSmall', 'mushroom_redGroup', 'stone_smallA', 'flower_yellowA'],
    plantWeights: [5, 4, 3, 4, 2, 0, 2], plantsPerChunk: 30, pebbles: ['stone_smallA'], pebbleScale: 1,
    paint: { leafsFall: 0xe8772e, woodBirch: 0xe6dccb, grass: 0xc79a3e, leafsGreen: 0xb5622a }, dust: 0xd8b06a, skid: 0x3a2a12,
  },
  desert: {
    sky: 0xf6dfb8, skyLight: 0xfff3dc, groundLight: 0xb07a45,
    ground: { base: '#e2b66c', light: 'rgba(245,210,140,0.35)', dark: 'rgba(200,150,85,0.35)', spots: 'rgba(170,100,60,0.35)', speck: 'rgba(160,110,60,0.35)' },
    patches: [0xd29a5a, 0xc9874f, 0xedcf96], water: 0x2fb5c8, shore: 0x9dc46a,
    trees: ['cactus_tall', 'cactus_short', 'tree_palmTall', 'tree_palmBend', 'cactus_tall'],
    stones: ['rock_tallA', 'rock_largeA', 'rock_tallE', 'rock_largeC'],
    plants: ['plant_flatShort', 'cactus_short', 'rock_smallA', 'rock_smallFlatA', 'grass'],
    plantWeights: [3, 0, 0, 0, 2], plantsPerChunk: 14, pebbles: ['rock_smallA', 'rock_smallFlatA'], pebbleScale: 1,
    paint: { leafsGreen: 0x5f9e4a, woodBark: 0x9a6a3e, dirt: 0xc46e3e, grass: 0xd9a35c }, dust: 0xf0d49c, skid: 0x7a5530,
  },
  snow: {
    sky: 0xd6e6f2, skyLight: 0xffffff, groundLight: 0x8aa0b4,
    ground: { base: '#eef4f8', light: 'rgba(255,255,255,0.5)', dark: 'rgba(200,215,230,0.45)', spots: 'rgba(170,185,200,0.35)', speck: 'rgba(180,200,220,0.45)' },
    patches: [0xdfe8f0, 0xcdd9e4, 0xb8c6d2], water: 0x6fb6dc, shore: 0xbfd0dc,
    trees: ['tree_pineDefaultA', 'tree_pineTallA', 'tree_pineRoundB', 'tree_pineSmallA', 'tree_pineTallA'],
    stones: ['stone_largeB', 'stone_largeC', 'stone_largeD', 'stone_largeF'],
    plants: ['plant_bushSmall', 'stone_smallA', 'rock_smallFlatA', 'grass'],
    plantWeights: [3, 0, 0, 1], plantsPerChunk: 10, pebbles: ['stone_smallA', 'rock_smallFlatA'], pebbleScale: 1,
    paint: { leafsDark: 0x2f6f55, woodBarkDark: 0x5e3f28, stone: 0xb9c4cd, grass: 0x6f9a7c, dirt: 0x8f9aa3 },
    snowTop: 0xf4f8fb, pointer: 0x1d2330, dust: 0xffffff, skid: 0x8fa6ba,
  },
  // The Moon (experiment, 10 Dec 2026): grey dust under a black sky, grey boulders, craters for patches (`craters`),
  // no plants, no trees. Lakes are off there (WORLDS.moon.water).
  moon: {
    sky: 0x07080d, skyLight: 0xe9edff, groundLight: 0x4a4c55,
    ground: { base: '#a2a2a8', light: 'rgba(200,200,206,0.16)', dark: 'rgba(120,120,128,0.18)', spots: 'rgba(90,90,98,0.18)', speck: 'rgba(70,70,78,0.3)' },
    patches: [0xc4c4ca, 0xbcbcc2, 0xb2b2b8], water: 0x000000, shore: 0x8a8a90,
    trees: ['stone_largeB', 'stone_largeC', 'stone_largeD', 'stone_largeF', 'rock_largeA'],
    stones: ['stone_largeB', 'stone_largeC', 'stone_largeD', 'rock_largeA'],
    plants: ['stone_smallA', 'rock_smallFlatA'],
    plantWeights: [0, 0], plantsPerChunk: 0, pebbles: ['stone_smallA', 'rock_smallFlatA'], pebbleScale: 1,
    paint: { stone: 0x9d9ea6, stoneDark: 0x7c7d85, dirt: 0x8f9098, grass: 0x8a8b93, _defaultMat: 0x8f9098 },
    craters: true, dust: 0xc8c8ce, skid: 0x5a5b63,
  },
  // Frozen Lake (trial, 10 Dec 2026): pale blue ice with snow drifts for patches, icy boulders, snowy pines.
  ice: {
    sky: 0xd3e9f6, skyLight: 0xffffff, groundLight: 0x9cbcd4,
    ground: { base: '#c6e3f2', light: 'rgba(255,255,255,0.32)', dark: 'rgba(140,190,222,0.3)', spots: 'rgba(255,255,255,0.45)', speck: 'rgba(110,165,205,0.3)' },
    patches: [0xf4f8fb, 0xeaf2f8, 0xffffff], water: 0x6fb6dc, shore: 0xbfd0dc,
    trees: ['tree_pineDefaultA', 'tree_pineTallA', 'tree_pineRoundB', 'tree_pineSmallA', 'tree_pineTallA'],
    stones: ['stone_largeB', 'stone_largeC', 'stone_largeD', 'stone_largeF'],
    plants: ['stone_smallA'],
    plantWeights: [0], plantsPerChunk: 0, pebbles: ['stone_smallA'], pebbleScale: 1,
    paint: { leafsDark: 0x2f6f55, woodBarkDark: 0x5e3f28, stone: 0xb4dcf0, stoneDark: 0x8fc4e0 },
    snowTop: 0xf4f8fb, pointer: 0x1d2330, dust: 0xffffff, skid: 0x8fb4cc,
  },
  // Volcano (trial, 10 Dec 2026): black basalt with glowing ember spots, lava lakes (`lavaGlow`), burnt
  // stumps, dark rocks, ash for dust.
  volcano: {
    sky: 0x2e1712, skyLight: 0xffcaa0, groundLight: 0x5a2a1a,
    ground: { base: '#4a4341', light: 'rgba(110,100,96,0.16)', dark: 'rgba(30,26,26,0.2)', spots: 'rgba(200,80,30,0.22)', speck: 'rgba(240,120,40,0.22)' },
    patches: [0x2e2a29, 0x363130, 0x3a3230], water: 0xff4a12, shore: 0x1c1818,
    trees: ['stump_oldTall', 'stump_old', 'stump_oldTall', 'stump_old', 'stump_oldTall'],
    stones: ['rock_tallA', 'rock_largeA', 'rock_tallE', 'rock_largeC'],
    plants: ['rock_smallA', 'rock_smallFlatA'],
    plantWeights: [0, 0], plantsPerChunk: 0, pebbles: ['rock_smallA', 'rock_smallFlatA'], pebbleScale: 1,
    paint: { leafsDark: 0x2a2422, leafsGreen: 0x3a2e2a, woodBarkDark: 0x1c1816, woodBark: 0x2a2220, dirt: 0x3a3230, grass: 0x4a3328, stone: 0x4a4442 },
    lavaGlow: true, dust: 0x6a625e, skid: 0x141010,
  },
};

/** Every Nature Kit model any world uses (loaded once at start). */
export const WORLD_MODELS = [...new Set(Object.values(WORLD_LOOKS).flatMap((w) => [...w.trees, ...w.stones, ...w.plants]))].filter((n) => !n.startsWith('junk:'));
