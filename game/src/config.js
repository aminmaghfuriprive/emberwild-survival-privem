// Emberwild — every tuning number and colour in one place.
// The world is a fixed 2400x1600 clearing; the renderer shows a 1280x720
// window of it through a camera that follows the player, so no rule below
// depends on the screen size.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

export const STEP = 1 / 60;

/** One full day (dawn to dawn), in seconds of play. */
export const DAY_LENGTH = 150;
/** Fraction of the day that is night (wolves hunt then). */
export const NIGHT_START = 0.62;
export const NIGHT_END = 0.96;

export const PLAYER = {
  radius: 20,
  speed: 175,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second while playing. */
  hungerDrain: 0.42,
  /** Health lost per second while starving. */
  starveDamage: 2.5,
  /** Health regained per second while fed and warm by a campfire. */
  firesideHeal: 2.0,
  /** Health regained per second while hunger is above half. */
  fedHeal: 0.6,
  swingCooldown: 0.38,
  swingRange: 78,
  axeDamage: 12,
  gatherRange: 84,
};

export const RESOURCE = {
  treeHits: 4,
  treeWood: 2,
  rockHits: 3,
  rockStone: 2,
  bushBerries: 3,
  bushRegrow: 45,
  grassFibre: 2,
};

export const WOLF = {
  radius: 22,
  speed: 128,
  maxHealth: 36,
  biteDamage: 12,
  biteCooldown: 1.1,
  /** Wolves keep this far from a lit campfire. */
  fireFear: 210,
  /** Wolves keep this far from a lit torch. */
  torchFear: 120,
  /** Extra wolves per day survived, on top of the base pack. */
  perDay: 1,
  basePack: 2,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  torch: { wood: 2, fibre: 1, label: 'Torch', key: '2' },
  wall: { wood: 8, label: 'Log Wall', key: '3' },
};

export const FIRE = { lightRadius: 280, healRadius: 130 };
export const TORCH = { lightRadius: 170 };

export const FOOD = {
  berryHunger: 26,
  berryHealth: 4,
  meatHunger: 42,
  meatHealth: 6,
};

/** Survive this many dawns to win the run (the game keeps going after). */
export const WIN_DAYS = 3;

export const PALETTE = {
  grass: '#5d8a46',
  grassDark: '#4c7439',
  grassLight: '#6f9c54',
  dirt: '#8a6b46',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#3f8a35',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  bush: '#2e7d32',
  berry: '#d9393e',
  grassTuft: '#a8c66a',
  playerSkin: '#e8b98a',
  playerHood: '#c96f2e',
  playerCloak: '#7a4a21',
  wolf: '#5a5f6b',
  wolfDark: '#3f434d',
  wolfEye: '#ff5346',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e5532e',
  wall: '#8a6238',
  health: '#e5484d',
  hunger: '#f5a623',
  panel: 'rgba(16, 20, 14, 0.78)',
  panelBorder: '#d8c690',
  text: '#f4ecd8',
  muted: '#b9ac8d',
  night: 'rgba(8, 12, 40, 0.62)',
  dusk: 'rgba(64, 28, 72, 0.28)',
  dawn: 'rgba(255, 150, 60, 0.14)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
