// NOVA BLOOM — tuning and palette. One place for every number the
// designers (us) want to tweak without touching the simulation code.
export const ARENA_W = 1280;
export const ARENA_H = 720;
export const WALL = 26;

export const PALETTE = {
  space: '#070818',
  nebulaA: '#131a3d',
  nebulaB: '#241040',
  grid: '#1b2450',
  player: '#5ff7e8',
  playerCore: '#ffffff',
  bullet: '#b8fff4',
  sprout: '#ff4fd8',
  dart: '#ffc44d',
  spinner: '#b78cff',
  splitter: '#9dff57',
  boss: '#ff5d7a',
  orb: '#ff7ad9',
  heart: '#ff5d7a',
  text: '#eaf2ff',
  dim: '#8fa0c8',
  gold: '#ffd75e',
};

export const PLAYER = {
  radius: 14,
  speed: 330,
  fireInterval: 0.14,
  rapidInterval: 0.075,
  bulletSpeed: 760,
  bulletDamage: 1,
  dashSpeed: 950,
  dashTime: 0.16,
  dashCooldown: 1.5,
  invulnAfterHit: 2.0,
  startLives: 3,
  maxLives: 5,
};

// One row per enemy kind. hp grows a little with the wave (see wave.js
// helpers in world.js); speed and score stay readable and fixed.
export const ENEMIES = {
  sprout: {
    label: 'Sprout',
    radius: 16,
    speed: 95,
    hp: 1,
    score: 50,
    cost: 1,
    color: PALETTE.sprout,
    minWave: 1,
  },
  dart: {
    label: 'Dart',
    radius: 13,
    speed: 150,
    hp: 1,
    score: 100,
    cost: 2,
    color: PALETTE.dart,
    minWave: 2,
  },
  spinner: {
    label: 'Spinner',
    radius: 18,
    speed: 70,
    hp: 3,
    score: 150,
    cost: 3,
    color: PALETTE.spinner,
    minWave: 3,
  },
  splitter: {
    label: 'Splitter',
    radius: 22,
    speed: 65,
    hp: 3,
    score: 200,
    cost: 3,
    color: PALETTE.splitter,
    minWave: 4,
  },
  monarch: {
    label: 'Bloom Monarch',
    radius: 64,
    speed: 55,
    hp: 60,
    score: 1000,
    cost: 0,
    color: PALETTE.boss,
    minWave: 5,
  },
};

export const POWERUPS = {
  shield: { label: 'AEGIS SHIELD', color: '#6fd8ff', seconds: 0, chance: 0.24 },
  rapid: { label: 'RAPID BLOOM', color: '#ffd75e', seconds: 12, chance: 0.26 },
  spread: { label: 'TRIPLE PETAL', color: '#ff9de2', seconds: 12, chance: 0.26 },
  magnet: { label: 'STAR MAGNET', color: '#9dff57', seconds: 10, chance: 0.14 },
  heart: { label: '+1 LIFE', color: '#ff5d7a', seconds: 0, chance: 0.10 },
};

export const COMBO_WINDOW = 2.5;
export const COMBO_STEP = 4; // every 4 chained kills raises the multiplier
export const COMBO_MAX = 8;
export const GRAZE_SCORE = 25;
export const GRAZE_RADIUS = 30;
export const DROP_CHANCE = 0.16;

export function waveBudget(wave) {
  return 6 + wave * 4;
}

export function spawnInterval(wave) {
  return Math.max(0.32, 0.9 - wave * 0.045);
}

export function enemyHp(kind, wave) {
  const base = ENEMIES[kind].hp;
  if (kind === 'monarch') return base + (Math.floor(wave / 5) - 1) * 20;
  return base + Math.floor((wave - 1) / 4);
}

export function enemySpeed(kind, wave) {
  return ENEMIES[kind].speed * (1 + Math.min(0.5, (wave - 1) * 0.03));
}

export function waveIsBoss(wave) {
  return wave % 5 === 0;
}
