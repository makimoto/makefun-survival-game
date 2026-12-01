// LASTLIGHT COVE — every tuning number, colour and recipe in one place.
// The view is a fixed 1280x720 logical frame; the world is bigger than the
// frame and the camera follows the keeper, so no rule depends on screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };
export const STEP = 1 / 60;

export const PLAYER = { radius: 16, speed: 178, reach: 64, swingTime: 0.32, swingCooldown: 0.55 };

/** One full day: DAY seconds of light, then dusk, then night until CYCLE. */
export const TIME = { cycle: 170, dayEnd: 100, duskEnd: 112 };

export const VITALS = {
  max: 100,
  hungerDrain: 0.42,          // per second, always
  hungerDrainNight: 0.55,
  warmthNightLoss: 0.85,      // per second away from fire at night
  warmthRainLoss: 0.75,       // extra per second in rain, day or night
  warmthFireGain: 6.5,        // per second inside a lit fire's warmth
  warmthDayGain: 2.2,         // per second in daylight, out of rain
  healthStarveLoss: 1.5,      // per second while hunger or warmth is empty
  healthRegen: 0.9,           // per second while fed, warm and near a fire
};

export const ITEMS = ['wood', 'stone', 'frond', 'berry', 'fish', 'cooked'];
export const ITEM_LABEL = { wood: 'Driftwood', stone: 'Stone', frond: 'Palm frond', berry: 'Berries', fish: 'Raw fish', cooked: 'Cooked fish' };
export const ITEM_SHORT = { wood: 'Wood', stone: 'Stone', frond: 'Frond', berry: 'Berry', fish: 'Fish', cooked: 'Cooked' };

export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 2 }, hint: 'Warmth, light, cooking. Hounds will not cross its light.' },
  { id: 'shelter', name: 'Lean-to Shelter', cost: { wood: 4, frond: 3 }, hint: 'Sleep through the night (E beside it). Rain-proof rest.' },
  { id: 'spear', name: 'Wooden Spear', cost: { wood: 2, stone: 1 }, hint: 'Swing with Space. Two hits drive a hound off.' },
];
export const BEACON_COST = { wood: 6, stone: 4, frond: 3 };

export const FOOD = { berry: 16, cooked: 46, fish: 7 };

export const SCORE = { gather: 5, build: 40, driveOff: 25, day: 100, repair: 300 };

export const PALETTE = {
  sea: '#173f4d', seaDeep: '#123340', sand: '#d9bd85', sandWet: '#c8a96e',
  grass: '#5d8a4a', grassDark: '#4a7340', rock: '#8d8578', rockDark: '#6f695d',
  pool: '#3f8ea6', wood: '#7a5230', woodDark: '#5d3d22', plaque: '#4a3520',
  text: '#f5ecd7', muted: '#cbbd97', ember: '#ff9c41', danger: '#e5534b',
  health: '#d95f4b', hunger: '#e0a83c', warmth: '#5aa7d6',
  houndEye: '#ff3860', // the Dusk Hounds' signature colour — theirs alone
  beaconLight: '#bfe3ff',
};
export const FONT = 'Georgia, "Times New Roman", serif';
