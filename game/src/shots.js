// Deterministic seeded screenshot staging (?shot=start|drift|night|finish&seed=N).
// Runs the actual race simulation forward with a racing autopilot so every screenshot
// is a genuine rendered gameplay frame across all 3 circuits, 3 car classes, and both cameras.

import { computeAiControls } from './ai.js';
import { CAMERA_MODE, COUNTDOWN_SECONDS, GAME_INFO, RACE_STATE } from './config.js';
import { createRaceWorld } from './race.js';

const STEP = GAME_INFO.fixedStep;

export function computeDemoAutopilot(car, track, allCars, dt, style = 'fast') {
  const prevProfile = car.aiProfile;
  car.aiProfile =
    style === 'drift'
      ? { name: 'DEMO', pace: 1.045, aggression: 0.94, brakingMargin: 0.95, preferredOffset: -4 }
      : style === 'night'
        ? { name: 'DEMO', pace: 1.055, aggression: 0.88, brakingMargin: 0.95, preferredOffset: 4 }
        : { name: 'DEMO', pace: 1.022, aggression: 0.84, brakingMargin: 0.95, preferredOffset: -3 };

  const controls = computeAiControls(car, track, allCars, dt);
  car.aiProfile = prevProfile;

  // Initiate expressive controlled drifts in tight sweepers & hairpins.
  if (style === 'drift') {
    const node = track.points[(car.splineIndex + 5) % track.points.length];
    if (Math.abs(node.curvature) > 0.0068 && car.speed > 140 && Math.abs(controls.steer) > 0.3) {
      controls.handbrake = true;
      controls.throttle = Math.max(controls.throttle, 0.78);
    }
  }
  return controls;
}

export function stageRaceShot(shotName, seed = GAME_INFO.defaultSeed) {
  const normalized = (shotName ?? 'start').toLowerCase();

  if (normalized === 'night') {
    // Track 2: Cinder Ridge (Twilight Floodlit Switchback) + Monolith GT (GT3 Coupe)
    const world = createRaceWorld({ trackId: 'cinder', carId: 'monolith-gt', seed });
    world.startRace(seed);

    const maxSteps = Math.round((COUNTDOWN_SECONDS + 36) / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      const p = world.state.player;
      const controls = computeDemoAutopilot(p, world.state.track, world.state.cars, STEP, 'night');
      world.step(STEP, controls);
      if (
        world.state.mode === RACE_STATE.RACING &&
        p.lap === 2 &&
        p.splineIndex >= 165 &&
        p.splineIndex <= 215 &&
        p.speed > 330
      ) {
        break;
      }
    }
    return { world, options: { reducedMotion: true } };
  }

  if (normalized === 'drift' || normalized === 'play') {
    // Track 3: Frostbite Pass (Alpine Snow Drift Circuit) + Veloce R4 (Rally Turbo) in Chase Cam!
    // Captures close-up silhouettes drifting through Turn 1 right off the Start/Finish straight
    // so both the huge drifting cars AND the checkered finish line + minimap sit cleanly in frame.
    const world = createRaceWorld({ trackId: 'frostbite', carId: 'veloce-r4', seed });
    world.startRace(seed);
    world.state.cameraMode = CAMERA_MODE.CHASE;

    const maxSteps = Math.round((COUNTDOWN_SECONDS + 36) / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      const p = world.state.player;
      const controls = computeDemoAutopilot(p, world.state.track, world.state.cars, STEP, 'drift');
      world.step(STEP, controls);

      // Lap 2 Turn 1 entry (splineIndex 58..74): car drifts hard sideways into the snow bowl
      // while the checkered start/finish line + gantry stay clearly visible on the left of Chase Cam!
      if (
        world.state.mode === RACE_STATE.RACING &&
        p.lap === 2 &&
        p.splineIndex >= 58 &&
        p.splineIndex <= 74 &&
        p.drifting &&
        Math.abs(p.slipAngle) > 0.34
      ) {
        break;
      }
    }

    // Frame Chase Cam at 1.32x so both the 4-car snow-drift battle at Turn 1 AND the checkered finish line sit inside frame.
    world.state.camZoom = 1.32;
    const halfVisW = (GAME_INFO.worldWidth * 0.5) / world.state.camZoom;
    const halfVisH = (GAME_INFO.worldHeight * 0.5) / world.state.camZoom;
    world.state.camX = Math.max(halfVisW, Math.min(GAME_INFO.worldWidth - halfVisW, 795));
    world.state.camY = Math.max(halfVisH, Math.min(GAME_INFO.worldHeight - halfVisH, 497));
    return { world, options: { reducedMotion: true } };
  }

  if (normalized === 'finish' || normalized === 'end') {
    // Track 1: Solstice GP — Full 3-lap championship finish across the checkered line!
    const world = createRaceWorld({ trackId: 'solstice', carId: 'apex-v8', seed });
    world.startRace(seed);

    const maxSteps = Math.round((COUNTDOWN_SECONDS + 95) / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      const p = world.state.player;
      const controls = computeDemoAutopilot(p, world.state.track, world.state.cars, STEP, 'fast');
      world.step(STEP, controls);
      if (world.state.mode === RACE_STATE.FINISHED) {
        for (let k = 0; k < 8; k += 1) {
          world.step(STEP, null);
        }
        break;
      }
    }
    return { world, options: { reducedMotion: true } };
  }

  // Default COVER shot (?shot=start&seed=1):
  // Track 1: Solstice GP + Apex V8 — all 4 distinct cars blasting cleanly PAST the checkered
  // start/finish line & green 5-light gantry in a high-speed 2x2 charge toward Turn 1!
  const world = createRaceWorld({ trackId: 'solstice', carId: 'apex-v8', seed });
  world.startRace(seed);

  const launchSteps = Math.round((COUNTDOWN_SECONDS + 1.06) / STEP);
  for (let i = 0; i < launchSteps; i += 1) {
    const controls =
      world.state.mode === RACE_STATE.COUNTDOWN
        ? { throttle: 0.85, brake: 0, steer: 0, handbrake: false }
        : { throttle: 1, brake: 0, steer: 0, handbrake: false };
    world.step(STEP, controls);
  }
  return { world, options: { reducedMotion: true } };
}
