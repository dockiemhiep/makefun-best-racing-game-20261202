// Core game constants, metadata, race rules, and UI/rendering tokens for Apex Circuit.

export const GAME_INFO = {
  title: 'Apex Circuit',
  tagline: 'Top-Down Grand Prix Racing',
  laps: 3,
  worldWidth: 1280,
  worldHeight: 800,
  fixedStep: 1 / 60,
  maxFrameDelta: 0.1,
  defaultSeed: 1,
};

export const RACE_STATE = {
  TITLE: 'title',
  COUNTDOWN: 'countdown',
  RACING: 'racing',
  PAUSED: 'paused',
  FINISHED: 'finished',
};

export const CAMERA_MODE = {
  CIRCUIT: 'circuit',
  CHASE: 'chase',
};

export const SURFACE_TYPE = {
  ASPHALT: 'asphalt',
  KERB: 'kerb',
  GRASS: 'grass',
  GRAVEL: 'gravel',
};

// Conversion from world pixels/second to realistic Grand Prix km/h readout.
// At 430 px/s top speed -> ~264 km/h.
export const SPEED_TO_KMH = 0.614;

export const PHYSICS = {
  carRadius: 12.5,
  carCollisionRestitution: 0.34,
  barrierRestitution: 0.22,
  barrierTangentialKeep: 0.9,
  slipstreamMinDist: 38,
  slipstreamMaxDist: 165,
  slipstreamMaxLateral: 22,
  slipstreamBoost: 1.075,
  driftSlipThreshold: 0.21,
  maxSkidMarks: 950,
  maxParticles: 240,
};

export const COUNTDOWN_SECONDS = 3.0;
export const GO_BANNER_SECONDS = 1.1;

export const STORAGE_KEYS = {
  bestPrefix: 'apex_circuit_best_v1_',
};

export const HUD_PALETTE = {
  plateBg: 'rgba(11, 16, 25, 0.86)',
  plateBorder: 'rgba(228, 236, 248, 0.18)',
  plateHighlight: 'rgba(248, 250, 252, 0.34)',
  textPrimary: '#f6f8fb',
  textSecondary: '#a9b8cc',
  accentRed: '#ef4444',
  accentAmber: '#f59e0b',
  accentGreen: '#22c55e',
  accentCyan: '#38bdf8',
  accentGold: '#facc15',
};
