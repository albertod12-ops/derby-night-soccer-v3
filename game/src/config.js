// DERBY NIGHT — config: pitch geometry, teams, tuning.
// Rainy night derby broadcast: Northfern Rovers (green/white stripes) vs Kiln City (dark red/black).
export const W = 1280;
export const H = 800;

// Layout (canvas 1280x800)
export const TOP_BAR = { x: 0, y: 0, w: 1280, h: 56 };
export const MOMENTUM_BAR = { x: 390, y: 56, w: 500, h: 9 };
export const WIN_BAR = { x: 0, y: 65, w: 1280, h: 9 };
export const TICKER_BAR = { x: 0, y: 74, w: 1280, h: 12 };
export const PITCH = { x: 48, y: 110, w: 1184, h: 596 }; // pitch rect (crowd apron above/below)
export const BENCH_L = { x: 0, y: 110, w: 44, h: 596 };
export const BENCH_R = { x: 1236, y: 110, w: 44, h: 596 };
export const BOTTOM_BAR = { x: 0, y: 736, w: 1280, h: 32 };
export const LEGEND_BAR = { x: 0, y: 768, w: 1280, h: 32 };

// Pitch geometry (world coords == canvas coords inside PITCH)
export const GOAL_MOUTH = 150; // goal mouth height
export const GOAL_DEPTH = 16;
export const BALL_R = 6;
export const PLAYER_R = 11;

export const MATCH_LEN = 180; // 3:00
export const HALF_LEN = 90;

export const HOME = {
  key: 'home',
  name: 'NORTHFERN',
  short: 'NF',
  title: 'Northfern Rovers',
  kit: 'stripes', // green/white vertical stripes
  shirt: '#1e9e4a',
  shirt2: '#f2f7f2',
  shorts: '#123a22',
  socks: '#1e9e4a',
  skin: '#e8b98a',
  attackDir: 1, // attacks right
};
export const AWAY = {
  key: 'away',
  name: 'KILN CITY',
  short: 'KC',
  title: 'Kiln City',
  kit: 'solid',
  shirt: '#a11d2e',
  shirt2: '#1c1c22',
  shorts: '#1c1c22',
  socks: '#a11d2e',
  skin: '#8a5a3b',
  attackDir: -1, // attacks left
};

// 7v7 formations: GK + 2 DF + 3 MF + 1 FW, as fractions of pitch (x along attack, y across)
export const FORM_HOME = [
  { role: 'GK', num: 1, fx: 0.04, fy: 0.50 },
  { role: 'DF', num: 2, fx: 0.20, fy: 0.24 },
  { role: 'DF', num: 3, fx: 0.20, fy: 0.76 },
  { role: 'MF', num: 4, fx: 0.38, fy: 0.18 },
  { role: 'MF', num: 5, fx: 0.40, fy: 0.50 },
  { role: 'MF', num: 6, fx: 0.38, fy: 0.82 },
  { role: 'FW', num: 9, fx: 0.58, fy: 0.50 },
];
export const FORM_AWAY = FORM_HOME.map((p) => ({ ...p, fx: 1 - p.fx }));

export const MENTALITIES = [
  { key: 'BUS', label: '1 BUS', press: 0.35, push: -0.10, name: 'PARK THE BUS' },
  { key: 'BAL', label: '2 BAL', press: 0.6, push: 0.0, name: 'BALANCED' },
  { key: 'ATT', label: '3 ATT', press: 0.85, push: 0.08, name: 'ATTACKING' },
  { key: 'ALL', label: '4 ALL-OUT', press: 1.0, push: 0.16, name: 'ALL-OUT ATTACK' },
];

export const SPONSORS = ['FERN BREW', 'KILN & CO', 'SNOWDAY BOOTS', 'NORTHFERN DERBY', 'AURORA PARK', 'DERBY NIGHT'];

export const TICKER_LINES = [
  'Rowan drives at the Kiln defence — finesse armed, the crowd rises!',
  'Snow falling under the aurora at Fernvale Park, the ball skids off the white turf.',
  'Kiln City sitting deep — Northfern probing for a gap.',
  'The away end is bouncing. What a derby atmosphere tonight.',
  'Moss collects on the far side — Northfern recycle it again.',
  'Kiln break at pace — this could be the moment.',
  'The home bench is up — they want a second goal here.',
  'Aurora ribbons over Fernvale Park as the snow settles on the touchlines.',
];

// Tuning
export const TUNE = {
  playerSpeed: 168, // px/s base
  sprintMult: 1.38,
  staminaDrain: 26, // per second sprinting
  staminaRegen: 11,
  ballFriction: 0.86, // per second factor applied as pow
  ballFrictionSnow: 0.94, // snow: the ball slides much longer before stopping
  ballMaxSpeed: 940,
  passSpeed: 440,
  shotBase: 620,
  shotMax: 980,
  tackleRange: 20,
  controlRange: 16,
  gkDiveSpeed: 420,
  aiShootRange: 330,
  aiShootAngle: 0.62, // cos of max angle to goal centre
  curlSnowMult: 1.4, // finesse curls bend harder on the slick snow
  // Aurora Surge: charges from passes (+6) and tackles (+8); at 100 press Q
  // for 10 s of aurora-powered play (faster running, harder shots).
  surgeChargePass: 6,
  surgeChargeTackle: 8,
  surgeChargeGoal: 10,
  surgeDuration: 10,
  surgeSpeedMult: 1.18,
  surgeShotMult: 1.12,
  // Snow slips: a sharp turn at full sprint can send a player sliding.
  slipTurnDot: -0.35,
  slipChance: 0.5,
  slipTime: 0.7,
};
