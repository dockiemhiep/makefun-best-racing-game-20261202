// Race state machine: 5-light start sequence, ordered checkpoint validation (no lap cutting),
// lap splits, live position sorting, skid-mark ring buffer, and particle emitters.

import {
  CAR_CLASSES,
  RIVAL_DRIVERS,
  createCarInstance,
  getCarClassById,
} from './cars.js';
import {
  CAMERA_MODE,
  COUNTDOWN_SECONDS,
  GAME_INFO,
  GO_BANNER_SECONDS,
  PHYSICS,
  RACE_STATE,
  SURFACE_TYPE,
} from './config.js';
import { computeAiControls } from './ai.js';
import { resolveCarCollisions, stepCarPhysics } from './physics.js';
import { createSeededRandom } from './random.js';
import { buildTrackGeometry } from './tracks.js';

export const RACE_EVENT = {
  NONE: 0,
  LIGHT_TICK: 1 << 0,
  GO_SIGNAL: 1 << 1,
  LAP_COMPLETE: 1 << 2,
  FINAL_LAP: 1 << 3,
  RACE_FINISH: 1 << 4,
  SCRAPE: 1 << 5,
  CAR_BUMP: 1 << 6,
};

export function createRaceWorld({ trackId = 'solstice', carId = 'apex-v8', seed = GAME_INFO.defaultSeed } = {}) {
  let track = buildTrackGeometry(trackId);
  let selectedCarId = carId;
  let rng = createSeededRandom(seed);

  const state = {
    mode: RACE_STATE.TITLE,
    cameraMode: CAMERA_MODE.CIRCUIT,
    track,
    selectedTrackId: track.id,
    selectedCarId,
    cars: [],
    player: null,
    standings: [],
    skidMarks: [],
    particles: [],
    raceTime: 0,
    sessionClock: 0,
    countdownLeft: COUNTDOWN_SECONDS,
    countdownLights: 0,
    goBannerTimer: 0,
    lapFlashTimer: 0,
    lapFlashText: '',
    finishFlashTimer: 0,
    cameraShake: 0,
    camX: GAME_INFO.worldWidth * 0.5,
    camY: GAME_INFO.worldHeight * 0.5,
    camZoom: 1,
    attractMode: true,
    events: RACE_EVENT.NONE,
    lastScrapeIntensity: 0,
  };

  function spawnParticle(p) {
    if (state.particles.length >= PHYSICS.maxParticles) {
      state.particles.shift();
    }
    state.particles.push(p);
  }

  function emitLaunchSmoke(car, count = 6) {
    const bx = car.x - Math.cos(car.angle) * (car.spec.length * 0.48);
    const by = car.y - Math.sin(car.angle) * (car.spec.length * 0.48);
    const rx = -Math.sin(car.angle);
    const ry = Math.cos(car.angle);
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      spawnParticle({
        kind: 'smoke',
        x: bx + rx * side * 6.5 + rng.range(-2, 2),
        y: by + ry * side * 6.5 + rng.range(-2, 2),
        vx: -Math.cos(car.angle) * rng.range(18, 52) + rng.range(-12, 12),
        vy: -Math.sin(car.angle) * rng.range(18, 52) + rng.range(-12, 12),
        size: rng.range(4.5, 8.5),
        grow: rng.range(14, 24),
        alpha: rng.range(0.36, 0.58),
        life: 0,
        maxLife: rng.range(0.45, 0.8),
        color: '226, 232, 240',
      });
    }
  }

  function emitScrapeSparks(x, y, nx, ny, intensity, count = 7) {
    for (let i = 0; i < count; i += 1) {
      const spread = rng.range(-0.9, 0.9);
      const baseAngle = Math.atan2(ny, nx) + spread;
      const spd = rng.range(60, 175) * (0.6 + intensity * 0.7);
      spawnParticle({
        kind: 'spark',
        x: x + rng.range(-2, 2),
        y: y + rng.range(-2, 2),
        vx: Math.cos(baseAngle) * spd,
        vy: Math.sin(baseAngle) * spd,
        size: rng.range(2.2, 4.0),
        grow: -2,
        alpha: 1,
        life: 0,
        maxLife: rng.range(0.18, 0.36),
        color: i % 2 === 0 ? '#fde047' : '#fb923c',
      });
    }
  }

  function emitFinishConfetti() {
    const startNode = state.track.points[0];
    const colors = ['#ef4444', '#facc15', '#38bdf8', '#22c55e', '#f8fafc', '#f97316'];
    for (let i = 0; i < 42; i += 1) {
      const offset = rng.range(-state.track.halfWidth - 18, state.track.halfWidth + 18);
      const along = rng.range(-22, 22);
      spawnParticle({
        kind: 'confetti',
        x: startNode.x + startNode.nx * offset + startNode.tx * along,
        y: startNode.y + startNode.ny * offset + startNode.ty * along,
        vx: rng.range(-65, 65),
        vy: rng.range(-75, 45),
        size: rng.range(3.5, 6.2),
        grow: 0,
        alpha: 1,
        life: 0,
        maxLife: rng.range(1.1, 2.0),
        color: colors[i % colors.length],
        rot: rng.range(0, Math.PI * 2),
        vRot: rng.range(-7, 7),
      });
    }
  }

  function recordTireEffects(car) {
    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    const rx = -sin;
    const ry = cos;
    const rearOffset = car.spec.length * 0.36;
    const halfTrack = car.spec.width * 0.36;

    const leftWheel = {
      x: car.x - cos * rearOffset - rx * halfTrack,
      y: car.y - sin * rearOffset - ry * halfTrack,
    };
    const rightWheel = {
      x: car.x - cos * rearOffset + rx * halfTrack,
      y: car.y - sin * rearOffset + ry * halfTrack,
    };

    // Restrict rubber tire skid marks strictly to asphalt so dark lines never cut across kerbs or gravel.
    const onAsphalt = car.surface === SURFACE_TYPE.ASPHALT;
    const leaveMarks = onAsphalt && (car.drifting || (car.braking && car.speed > 180));
    if (leaveMarks && car.prevRearLeft && car.prevRearRight) {
      const dist = Math.hypot(leftWheel.x - car.prevRearLeft.x, leftWheel.y - car.prevRearLeft.y);
      if (dist > 1.5 && dist < 30) {
        const markAlpha = car.drifting
          ? Math.min(0.42, 0.18 + Math.abs(car.slipAngle) * 0.5)
          : 0.22;
        const color = state.track.id === 'frostbite' ? 'rgba(30, 41, 59, ' : 'rgba(12, 14, 18, ';

        state.skidMarks.push({
          x1: car.prevRearLeft.x,
          y1: car.prevRearLeft.y,
          x2: leftWheel.x,
          y2: leftWheel.y,
          alpha: markAlpha,
          width: 2.9,
          color,
        });
        state.skidMarks.push({
          x1: car.prevRearRight.x,
          y1: car.prevRearRight.y,
          x2: rightWheel.x,
          y2: rightWheel.y,
          alpha: markAlpha,
          width: 2.9,
          color,
        });
        while (state.skidMarks.length > PHYSICS.maxSkidMarks) {
          state.skidMarks.shift();
        }
      }
    }

    // Tire smoke while drifting or turf/gravel spray off-track.
    if (car.drifting && car.speed > 110 && rng.next() < 0.72) {
      const wheel = rng.next() > 0.5 ? leftWheel : rightWheel;
      spawnParticle({
        kind: 'smoke',
        x: wheel.x + rng.range(-2, 2),
        y: wheel.y + rng.range(-2, 2),
        vx: -car.vx * 0.12 + rng.range(-14, 14),
        vy: -car.vy * 0.12 + rng.range(-14, 14),
        size: rng.range(4.2, 7.6),
        grow: rng.range(16, 26),
        alpha: rng.range(0.32, 0.52),
        life: 0,
        maxLife: rng.range(0.38, 0.68),
        color: state.track.id === 'frostbite' ? '235, 245, 255' : '220, 226, 236',
      });
    } else if (
      (car.surface === SURFACE_TYPE.GRAVEL || car.surface === SURFACE_TYPE.GRASS) &&
      car.speed > 85 &&
      rng.next() < 0.55
    ) {
      const wheel = rng.next() > 0.5 ? leftWheel : rightWheel;
      spawnParticle({
        kind: 'dust',
        x: wheel.x,
        y: wheel.y,
        vx: -car.vx * 0.18 + rng.range(-18, 18),
        vy: -car.vy * 0.18 + rng.range(-18, 18),
        size: rng.range(3.0, 5.5),
        grow: 10,
        alpha: 0.45,
        life: 0,
        maxLife: rng.range(0.28, 0.5),
        color:
          car.surface === SURFACE_TYPE.GRAVEL
            ? '196, 174, 134'
            : state.track.id === 'frostbite'
              ? '226, 240, 252'
              : '92, 148, 86',
      });
    }

    car.prevRearLeft = leftWheel;
    car.prevRearRight = rightWheel;
  }

  function setupGrid(newSeed = seed) {
    rng = createSeededRandom(newSeed);
    state.skidMarks = [];
    state.particles = [];
    state.raceTime = 0;
    state.sessionClock = 0;
    state.countdownLeft = COUNTDOWN_SECONDS;
    state.countdownLights = 0;
    state.goBannerTimer = 0;
    state.lapFlashTimer = 0;
    state.lapFlashText = '';
    state.finishFlashTimer = 0;
    state.cameraShake = 0;
    state.lastScrapeIntensity = 0;

    const playerSpec = getCarClassById(selectedCarId);
    const rivalSpecs = CAR_CLASSES.filter((c) => c.id !== playerSpec.id);

    // Player starts P2 on the front row for instant side-by-side launch drama!
    const roster = [
      { id: 'ai-0', label: RIVAL_DRIVERS[0].name, isPlayer: false, spec: rivalSpecs[0], aiProfile: RIVAL_DRIVERS[0] },
      { id: 'player', label: 'YOU', isPlayer: true, spec: playerSpec, aiProfile: null },
      { id: 'ai-1', label: RIVAL_DRIVERS[1].name, isPlayer: false, spec: rivalSpecs[1], aiProfile: RIVAL_DRIVERS[1] },
      { id: 'ai-2', label: RIVAL_DRIVERS[2].name, isPlayer: false, spec: rivalSpecs[2], aiProfile: RIVAL_DRIVERS[2] },
    ];

    state.cars = roster.map((entry, slotIndex) => {
      const car = createCarInstance({ ...entry, startGridIndex: slotIndex });
      const slot = state.track.gridSlots[slotIndex];
      car.x = slot.x;
      car.y = slot.y;
      car.angle = slot.angle;
      car.splineIndex = slot.splineIndex;
      car.signedOffset = slot.lateral;
      car.trackDist = state.track.points[slot.splineIndex].dist;
      // Starting behind finish line gives tiny negative progress until crossing S/F.
      car.totalProgress = -((state.track.points.length - slot.splineIndex) * state.track.stepDist);
      return car;
    });

    state.player = state.cars.find((c) => c.isPlayer);
    sortRaceStandings();
    state.camX = GAME_INFO.worldWidth * 0.5;
    state.camY = GAME_INFO.worldHeight * 0.5;
    state.camZoom = 1;
  }

  function updateCheckpointsAndLaps(car, prevSplineIndex) {
    if (car.finished) return 0;

    const n = state.track.points.length;
    const cps = state.track.checkpointIndices;
    const cur = car.splineIndex;
    let ev = RACE_EVENT.NONE;

    // Detect ordered checkpoint crossing (handling wrap cleanly).
    if (car.nextCheckpoint < cps.length) {
      const targetCp = cps[car.nextCheckpoint];
      const delta = (cur - prevSplineIndex + n) % n;
      if (delta > 0 && delta < n * 0.25) {
        const distToCp = (targetCp - prevSplineIndex + n) % n;
        if (distToCp <= delta) {
          car.nextCheckpoint += 1;
        }
      }
    }

    // Detect finish line crossing ONLY after all 3 ordered checkpoints are cleared.
    const wrappedForward = prevSplineIndex > n * 0.78 && cur < n * 0.22;
    if (wrappedForward && car.nextCheckpoint >= cps.length) {
      const clock = state.sessionClock;
      const lapDuration = clock - car.lapStartTime;
      car.lapTimes.push(lapDuration);
      if (lapDuration < car.bestLap) car.bestLap = lapDuration;
      car.lapStartTime = clock;
      car.nextCheckpoint = 0;

      if (car.lap >= GAME_INFO.laps) {
        car.finished = true;
        car.finishTime = clock;
        car.finishSpeed = car.speed;
        if (car.isPlayer) {
          state.mode = RACE_STATE.FINISHED;
          state.finishFlashTimer = 1.6;
          emitFinishConfetti();
          ev |= RACE_EVENT.RACE_FINISH;
        }
      } else {
        car.lap += 1;
        if (car.isPlayer) {
          if (car.lap === GAME_INFO.laps) {
            state.lapFlashTimer = 1.6;
            state.lapFlashText = 'FINAL LAP!';
            ev |= RACE_EVENT.FINAL_LAP;
          } else {
            ev |= RACE_EVENT.LAP_COMPLETE;
          }
        }
      }
    }

    // Continuous total distance in true track pixels for honest standings and gap calculation.
    const lapFraction =
      car.nextCheckpoint === 0 && cur > n * 0.75
        ? -((n - cur) / n)
        : cur / n;
    car.totalProgress = car.finished
      ? GAME_INFO.laps * state.track.totalLength
      : (car.lap - 1 + lapFraction) * state.track.totalLength;

    return ev;
  }

  function sortRaceStandings() {
    state.standings = [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    for (let i = 0; i < state.standings.length; i += 1) {
      state.standings[i].place = i + 1;
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - Math.min(0.9, dt * 2.4);
      p.vy *= 1 - Math.min(0.9, dt * 2.4);
      p.size = Math.max(0.8, p.size + p.grow * dt);
      if (p.rot !== undefined) p.rot += p.vRot * dt;
    }
  }

  function updateCamera(dt) {
    const targetZoom = state.cameraMode === CAMERA_MODE.CHASE ? 1.48 : 1.0;
    let targetX = GAME_INFO.worldWidth * 0.5;
    let targetY = GAME_INFO.worldHeight * 0.5;

    if (state.cameraMode === CAMERA_MODE.CHASE && state.player) {
      const lookAhead = Math.min(72, state.player.speed * 0.22);
      targetX = state.player.x + Math.cos(state.player.angle) * lookAhead;
      targetY = state.player.y + Math.sin(state.player.angle) * lookAhead;
      const halfVisW = (GAME_INFO.worldWidth * 0.5) / targetZoom;
      const halfVisH = (GAME_INFO.worldHeight * 0.5) / targetZoom;
      targetX = Math.max(halfVisW, Math.min(GAME_INFO.worldWidth - halfVisW, targetX));
      targetY = Math.max(halfVisH, Math.min(GAME_INFO.worldHeight - halfVisH, targetY));
    }

    const blend = Math.min(1, dt * 6.5);
    state.camX += (targetX - state.camX) * blend;
    state.camY += (targetY - state.camY) * blend;
    state.camZoom += (targetZoom - state.camZoom) * blend;
    state.cameraShake = Math.max(0, state.cameraShake - dt * 2.8);
  }

  function step(dt, playerControls) {
    state.events = RACE_EVENT.NONE;
    state.lastScrapeIntensity = 0;

    if (state.mode === RACE_STATE.PAUSED) {
      return state.events;
    }

    const physicsHooks = {
      onTireTrack: recordTireEffects,
      onScrape: (car, cx, cy, nx, ny, intensity) => {
        emitScrapeSparks(cx, cy, nx, ny, intensity, 6);
        if (car.isPlayer || intensity > 0.45) {
          state.events |= RACE_EVENT.SCRAPE;
          state.lastScrapeIntensity = Math.max(state.lastScrapeIntensity, intensity);
        }
        if (car.isPlayer) {
          state.cameraShake = Math.min(1, state.cameraShake + intensity * 0.55);
        }
      },
      onCarBump: (a, b, cx, cy, impact) => {
        emitScrapeSparks(cx, cy, b.x - a.x, b.y - a.y, impact, 5);
        if (a.isPlayer || b.isPlayer) {
          state.events |= RACE_EVENT.CAR_BUMP;
          state.lastScrapeIntensity = Math.max(state.lastScrapeIntensity, impact);
          state.cameraShake = Math.min(1, state.cameraShake + impact * 0.45);
        }
      },
    };

    // 5-light start gantry countdown: players can rev engine on grid before GO!
    if (state.mode === RACE_STATE.COUNTDOWN) {
      const prevLights = state.countdownLights;
      state.countdownLeft = Math.max(0, state.countdownLeft - dt);
      const elapsed = COUNTDOWN_SECONDS - state.countdownLeft;
      state.countdownLights = Math.min(5, Math.floor((elapsed / COUNTDOWN_SECONDS) * 5) + 1);
      if (state.countdownLights > prevLights) {
        state.events |= RACE_EVENT.LIGHT_TICK;
      }

      // Allow player to rev RPM on the start grid for launch feel.
      if (state.player) {
        const rev = playerControls ? playerControls.throttle : 0;
        const targetRpm = 0.22 + rev * 0.64;
        state.player.rpm += (targetRpm - state.player.rpm) * Math.min(1, dt * 10);
      }

      if (state.countdownLeft <= 0) {
        state.mode = RACE_STATE.RACING;
        state.goBannerTimer = GO_BANNER_SECONDS;
        state.events |= RACE_EVENT.GO_SIGNAL;
        for (const car of state.cars) {
          emitLaunchSmoke(car, 7);
        }
      }
      updateParticles(dt);
      updateCamera(dt);
      return state.events;
    }

    if (state.mode === RACE_STATE.RACING || state.mode === RACE_STATE.TITLE || state.mode === RACE_STATE.FINISHED) {
      if (state.mode === RACE_STATE.RACING) {
        state.raceTime += dt;
        state.sessionClock += dt;
      } else if (state.mode === RACE_STATE.FINISHED) {
        state.sessionClock += dt;
      }
      state.goBannerTimer = Math.max(0, state.goBannerTimer - dt);
      state.lapFlashTimer = Math.max(0, state.lapFlashTimer - dt);
      state.finishFlashTimer = Math.max(0, state.finishFlashTimer - dt);

      // Keep cars clean and parallel for the first 0.5s off the start grid to avoid launch tangles.
      const launchStraightHold = state.mode === RACE_STATE.RACING && state.raceTime < 0.55;

      for (const car of state.cars) {
        const prevIdx = car.splineIndex;
        let controls;
        if (car.isPlayer && state.mode === RACE_STATE.RACING) {
          controls = playerControls ?? { throttle: 0, brake: 0, steer: 0, handbrake: false };
        } else {
          // Title attract mode, rival AI, and post-finish cool-down lap use AI steering.
          controls = computeAiControls(car, state.track, state.cars, dt);
          if (launchStraightHold) {
            controls.steer *= 0.15;
            controls.throttle = 1;
            controls.brake = 0;
          }
          if (car.finished) {
            controls.throttle *= 0.62;
          }
        }
        stepCarPhysics(car, controls, state.track, state.cars, dt, physicsHooks);
        if ((state.mode === RACE_STATE.RACING || state.mode === RACE_STATE.FINISHED) && !car.finished) {
          state.events |= updateCheckpointsAndLaps(car, prevIdx);
        }
      }

      resolveCarCollisions(state.cars, physicsHooks);
      sortRaceStandings();
      updateParticles(dt);
      updateCamera(dt);
    }

    return state.events;
  }

  function selectTrack(nextTrackId) {
    track = buildTrackGeometry(nextTrackId);
    state.track = track;
    state.selectedTrackId = track.id;
    setupGrid(seed);
  }

  function selectCar(nextCarId) {
    selectedCarId = getCarClassById(nextCarId).id;
    state.selectedCarId = selectedCarId;
    setupGrid(seed);
  }

  function startRace(customSeed = seed) {
    state.attractMode = false;
    setupGrid(customSeed);
    state.mode = RACE_STATE.COUNTDOWN;
    state.countdownLeft = COUNTDOWN_SECONDS;
    state.countdownLights = 1;
  }

  function enterTitle(customSeed = seed) {
    state.attractMode = true;
    setupGrid(customSeed);
    state.mode = RACE_STATE.TITLE;
    // Advance attract mode slightly so cars are immediately in live motion on load.
    for (let i = 0; i < 95; i += 1) {
      step(GAME_INFO.fixedStep, null);
    }
  }

  function toggleCamera() {
    state.cameraMode = state.cameraMode === CAMERA_MODE.CIRCUIT ? CAMERA_MODE.CHASE : CAMERA_MODE.CIRCUIT;
    return state.cameraMode;
  }

  function setPaused(paused) {
    if (paused && (state.mode === RACE_STATE.RACING || state.mode === RACE_STATE.COUNTDOWN)) {
      state.prePauseMode = state.mode;
      state.mode = RACE_STATE.PAUSED;
    } else if (!paused && state.mode === RACE_STATE.PAUSED) {
      state.mode = state.prePauseMode ?? RACE_STATE.RACING;
    }
  }

  setupGrid(seed);

  return {
    state,
    step,
    selectTrack,
    selectCar,
    startRace,
    enterTitle,
    toggleCamera,
    setPaused,
    emitLaunchSmoke,
    emitScrapeSparks,
    emitFinishConfetti,
  };
}
