// 2D arcade-sim car dynamics: decoupled velocity/heading drift physics, trail-braking
// weight transfer, slipstream drafting, surface grip, soft barrier sliding, and car bumps.

import { PHYSICS, SURFACE_TYPE } from './config.js';
import { classifyTrackSurface, projectPointToTrack } from './tracks.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function computeSlipstreamBoost(car, allCars) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let bestDraft = 0;

  for (let i = 0; i < allCars.length; i += 1) {
    const other = allCars[i];
    if (other === car || other.speed < 140) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * fx + dy * fy;
    if (ahead < PHYSICS.slipstreamMinDist || ahead > PHYSICS.slipstreamMaxDist) continue;
    const lateral = Math.abs(-dx * fy + dy * fx);
    if (lateral > PHYSICS.slipstreamMaxLateral) continue;

    // Must be heading roughly the same direction.
    const headingDot = fx * Math.cos(other.angle) + fy * Math.sin(other.angle);
    if (headingDot < 0.72) continue;

    const distFactor = 1 - (ahead - PHYSICS.slipstreamMinDist) / (PHYSICS.slipstreamMaxDist - PHYSICS.slipstreamMinDist);
    const latFactor = 1 - lateral / PHYSICS.slipstreamMaxLateral;
    const draft = distFactor * latFactor;
    if (draft > bestDraft) bestDraft = draft;
  }

  return bestDraft;
}

export function stepCarPhysics(car, controls, track, allCars, dt, hooks) {
  const spec = car.spec;
  const throttle = clamp(controls.throttle ?? 0, 0, 1);
  const brake = clamp(controls.brake ?? 0, 0, 1);
  const steer = clamp(controls.steer ?? 0, -1, 1);
  const handbrake = Boolean(controls.handbrake);

  car.throttle = throttle;
  car.steerInput = steer;
  car.braking = brake > 0.12 && car.forwardSpeed > 25;

  const projBefore = projectPointToTrack(track, car.x, car.y, car.splineIndex);
  car.surface = classifyTrackSurface(track, projBefore);

  // Surface grip and rolling resistance modifiers.
  let surfaceGrip = track.gripMultiplier;
  let surfaceSpeedCap = 1.0;
  let extraDrag = 0.0;

  if (car.surface === SURFACE_TYPE.KERB) {
    surfaceGrip *= 0.94;
    car.kerbRumble = Math.min(1, car.speed / 260);
  } else {
    car.kerbRumble = Math.max(0, car.kerbRumble - dt * 8);
  }

  if (car.surface === SURFACE_TYPE.GRASS) {
    surfaceGrip *= 0.64;
    surfaceSpeedCap = spec.offTrackKeep;
    extraDrag = 1.75;
  } else if (car.surface === SURFACE_TYPE.GRAVEL) {
    surfaceGrip *= 0.52;
    surfaceSpeedCap = spec.offTrackKeep * 0.78;
    extraDrag = 3.2;
  }

  // Slipstream draft boost behind another vehicle on straights.
  const draft = computeSlipstreamBoost(car, allCars);
  car.slipstream += (draft - car.slipstream) * Math.min(1, dt * 6);
  const draftSpeedMul = 1 + car.slipstream * (PHYSICS.slipstreamBoost - 1) * spec.slipstreamFactor;

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;

  let forward = car.vx * fx + car.vy * fy;
  let lateral = car.vx * rx + car.vy * ry;

  // Steering authority scales with speed (responsive at low speed, stable at high speed).
  const speedNorm = clamp(Math.abs(forward) / 145, 0, 1);
  const highSpeedTaper = 1 - clamp((Math.abs(forward) - 240) / 560, 0, 0.24);
  const reverseSign = forward < -8 ? -1 : 1;

  // Trail braking or handbrake initiates a controllable rear-end drift.
  const driftTrigger =
    (handbrake && forward > 110 && Math.abs(steer) > 0.15) ||
    (brake > 0.2 && forward > 165 && Math.abs(steer) > 0.55) ||
    (Math.abs(lateral) > 48 && forward > 120);

  const steerBoost = driftTrigger ? spec.driftSteerBoost : 1.0;
  const targetAngular = steer * spec.turnRate * speedNorm * highSpeedTaper * steerBoost * reverseSign;
  car.angularVel += (targetAngular - car.angularVel) * Math.min(1, dt * 14);
  car.angle += car.angularVel * dt;

  // Re-project velocity onto the updated heading vector.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  const nrx = -nfy;
  const nry = nfx;

  forward = car.vx * nfx + car.vy * nfy;
  lateral = car.vx * nrx + car.vy * nry;

  // Engine torque curve: strong low-end launch tapering smoothly toward top speed.
  const topSpeed = spec.maxSpeed * surfaceSpeedCap * draftSpeedMul;
  if (throttle > 0) {
    const ratio = clamp(forward / topSpeed, 0, 1.25);
    const torqueFactor = ratio < 1 ? 1 - 0.58 * ratio * ratio : 0;
    const accelMul = car.surface === SURFACE_TYPE.GRAVEL ? 0.68 : car.surface === SURFACE_TYPE.GRASS ? 0.78 : 1.0;
    forward += throttle * spec.accel * torqueFactor * accelMul * dt;
  }

  if (brake > 0) {
    if (forward > 12) {
      forward = Math.max(0, forward - brake * spec.brakeForce * dt);
    } else {
      forward = Math.max(-spec.reverseSpeed, forward - brake * spec.accel * 0.55 * dt);
    }
  }

  if (handbrake && forward > 45) {
    forward -= 180 * dt;
  }

  // Aerodynamic drag + surface rolling drag + drift scrub.
  const aeroDrag = 0.28 + extraDrag + (driftTrigger ? 0.34 : 0);
  forward -= forward * aeroDrag * dt;
  if (forward > topSpeed) {
    forward += (topSpeed - forward) * Math.min(1, dt * 3.8);
  }
  if (Math.abs(forward) < 1.5 && throttle === 0 && brake === 0) {
    forward = 0;
  }

  // Lateral tire friction: lower while drifting so the car holds an expressive slip angle.
  const activeLatGrip = (driftTrigger ? spec.driftGrip : spec.lateralGrip) * surfaceGrip;
  const latDecay = Math.exp(-activeLatGrip * dt);
  lateral *= latDecay;

  car.vx = nfx * forward + nrx * lateral;
  car.vy = nfy * forward + nry * lateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Resolve outer track barrier collision smoothly (no wall-stick).
  const projAfter = projectPointToTrack(track, car.x, car.y, car.splineIndex);
  const scraped = resolveBarrierCollision(car, track, projAfter, hooks);
  if (!scraped) {
    car.scrapeIntensity = Math.max(0, car.scrapeIntensity - dt * 5.5);
  }

  // Recompute telemetry values.
  car.forwardSpeed = car.vx * nfx + car.vy * nfy;
  car.lateralSpeed = car.vx * nrx + car.vy * nry;
  car.speed = Math.hypot(car.vx, car.vy);
  car.slipAngle = car.speed > 45 ? Math.atan2(car.lateralSpeed, Math.max(30, Math.abs(car.forwardSpeed))) : 0;
  car.drifting =
    (Math.abs(car.slipAngle) > PHYSICS.driftSlipThreshold && car.speed > 115) ||
    (handbrake && car.speed > 95 && Math.abs(steer) > 0.2);

  // Realistic 6-speed gearbox & RPM needle calculation.
  const speedFraction = clamp(car.speed / spec.maxSpeed, 0, 1.08);
  const gearFloat = clamp(speedFraction * 5.6 + 1, 1, 6);
  car.gear = Math.max(1, Math.min(6, Math.floor(gearFloat)));
  const gearProgress = gearFloat - Math.floor(gearFloat);
  const targetRpm = car.speed < 12 ? 0.16 + throttle * 0.52 : clamp(0.36 + gearProgress * 0.56 + throttle * 0.08, 0.2, 1);
  car.rpm += (targetRpm - car.rpm) * Math.min(1, dt * 12);

  // Update track projection & surface feedback particles.
  const finalProj = projectPointToTrack(track, car.x, car.y, projAfter.index);
  car.splineIndex = finalProj.index;
  car.trackDist = finalProj.trackDist;
  car.signedOffset = finalProj.signedOffset;
  car.surface = classifyTrackSurface(track, finalProj);

  if (hooks && hooks.onTireTrack) {
    hooks.onTireTrack(car);
  }
}

export function resolveBarrierCollision(car, track, projection, hooks) {
  const maxOffset = track.halfWidth + track.barrierMargin - PHYSICS.carRadius;
  const absOff = Math.abs(projection.signedOffset);
  if (absOff <= maxOffset) return false;

  const side = Math.sign(projection.signedOffset) || 1;
  const p = projection.point;
  const nx = p.nx * side;
  const ny = p.ny * side;
  const tx = p.tx;
  const ty = p.ty;

  // Push car cleanly inside the barrier corridor so it can never wedge or tunnel.
  const clampedOffset = side * maxOffset;
  car.x = p.x + p.nx * clampedOffset + p.tx * projection.along * 0.15;
  car.y = p.y + p.ny * clampedOffset + p.ty * projection.along * 0.15;

  const vOutward = car.vx * nx + car.vy * ny;
  const vTangent = car.vx * tx + car.vy * ty;

  if (vOutward > 0) {
    const bouncedNormal = -vOutward * PHYSICS.barrierRestitution;
    const keptTangent = vTangent * PHYSICS.barrierTangentialKeep;
    car.vx = tx * keptTangent + nx * bouncedNormal;
    car.vy = ty * keptTangent + ny * bouncedNormal;

    // Gently align car heading away from the barrier to eliminate wall-stick.
    const tangentAngle = vTangent >= 0 ? p.angle : p.angle + Math.PI;
    let diff = tangentAngle - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    car.angle += diff * 0.18;

    const intensity = clamp((vOutward + Math.abs(vTangent) * 0.35) / 210, 0.25, 1);
    car.scrapeIntensity = Math.max(car.scrapeIntensity, intensity);
    if (hooks && hooks.onScrape) {
      const contactX = car.x + nx * PHYSICS.carRadius * 0.9;
      const contactY = car.y + ny * PHYSICS.carRadius * 0.9;
      hooks.onScrape(car, contactX, contactY, -nx, -ny, intensity);
    }
    return true;
  }
  return false;
}

export function resolveCarCollisions(cars, hooks) {
  const minDist = PHYSICS.carRadius * 2.04;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 0.001 || dist >= minDist) continue;

      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      const totalMass = a.spec.mass + b.spec.mass;
      const shareA = b.spec.mass / totalMass;
      const shareB = a.spec.mass / totalMass;

      a.x -= nx * overlap * shareA;
      a.y -= ny * overlap * shareA;
      b.x += nx * overlap * shareB;
      b.y += ny * overlap * shareB;

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const velAlongNormal = rvx * nx + rvy * ny;
      if (velAlongNormal < 0) {
        const impulse = (-(1 + PHYSICS.carCollisionRestitution) * velAlongNormal) / (1 / a.spec.mass + 1 / b.spec.mass);
        a.vx -= (impulse / a.spec.mass) * nx;
        a.vy -= (impulse / a.spec.mass) * ny;
        b.vx += (impulse / b.spec.mass) * nx;
        b.vy += (impulse / b.spec.mass) * ny;

        const impact = clamp(Math.abs(velAlongNormal) / 140, 0.2, 1);
        if (impact > 0.25 && hooks && hooks.onCarBump) {
          hooks.onCarBump(a, b, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5, impact);
        }
      }
    }
  }
}
