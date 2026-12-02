// Racing-line AI controller with curvature braking zones, apex targeting,
// traffic-aware overtaking lane offsets, and honest non-rubber-banded pace.

function normalizeAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function chooseOvertakeOffset(car, allCars, track, dt) {
  const profile = car.aiProfile;
  car.aiLaneCooldown = Math.max(0, car.aiLaneCooldown - dt);

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  let blocker = null;
  let closestAhead = 105;

  for (let i = 0; i < allCars.length; i += 1) {
    const other = allCars[i];
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * fx + dy * fy;
    if (ahead < 16 || ahead > closestAhead) continue;
    const lateral = Math.abs(-dx * fy + dy * fx);
    if (lateral < 25) {
      closestAhead = ahead;
      blocker = other;
    }
  }

  const maxSafeOffset = track.halfWidth * 0.62;
  if (blocker && car.aiLaneCooldown <= 0) {
    // Shift cleanly to whichever side of the track has more room around the slower car.
    const passSide = blocker.signedOffset > 0 ? -1 : 1;
    car.aiTargetLaneOffset = clamp(passSide * (track.halfWidth * 0.48), -maxSafeOffset, maxSafeOffset);
    car.aiLaneCooldown = 0.75;
  } else if (!blocker && car.aiLaneCooldown <= 0) {
    car.aiTargetLaneOffset = profile ? profile.preferredOffset : 0;
  }

  car.aiLaneOffset += (car.aiTargetLaneOffset - car.aiLaneOffset) * Math.min(1, dt * 2.8);
  return car.aiLaneOffset;
}

export function computeCornerTargetSpeed(car, track, lookNodes) {
  const pts = track.points;
  const n = pts.length;
  const pace = car.aiProfile ? car.aiProfile.pace : 1.0;
  const brakeMargin = car.aiProfile ? car.aiProfile.brakingMargin : 1.0;

  let minTarget = Infinity;
  for (let step = 1; step <= lookNodes; step += 1) {
    const node = pts[(car.splineIndex + step) % n];
    if (node.aiSpeed < minTarget) {
      minTarget = node.aiSpeed;
    }
  }
  return Math.min(car.spec.maxSpeed * pace, minTarget * pace * brakeMargin);
}

export function computeAiControls(car, track, allCars, dt) {
  const pts = track.points;
  const n = pts.length;
  const laneOffset = chooseOvertakeOffset(car, allCars, track, dt);

  // Speed-adaptive lookahead along the track spline.
  const steerLook = Math.max(4, Math.min(10, Math.round(4 + car.speed / 72)));
  const brakeLook = Math.max(7, Math.min(16, Math.round(6 + car.speed / 38)));

  const targetNode = pts[(car.splineIndex + steerLook) % n];
  const combinedOffset = clamp(
    targetNode.racingOffset + laneOffset * 0.55,
    -(track.halfWidth * 0.68),
    track.halfWidth * 0.68,
  );

  const tx = targetNode.x + targetNode.nx * combinedOffset;
  const ty = targetNode.y + targetNode.ny * combinedOffset;
  const desiredAngle = Math.atan2(ty - car.y, tx - car.x);
  const headingError = normalizeAngle(desiredAngle - car.angle);

  const steer = clamp(headingError * 2.35, -1, 1);
  const targetSpeed = computeCornerTargetSpeed(car, track, brakeLook);

  let throttle = 1.0;
  let brake = 0.0;
  let handbrake = false;

  if (car.speed > targetSpeed + 22) {
    throttle = 0.12;
    brake = clamp((car.speed - targetSpeed) / 95, 0.25, 1.0);
  } else if (car.speed > targetSpeed + 6) {
    throttle = 0.45;
    brake = 0.12;
  } else if (Math.abs(headingError) > 0.72 && car.speed > 180) {
    throttle = 0.55;
    brake = 0.35;
  }

  // Aggressive drivers initiate crisp drifts in tight hairpins.
  if (
    car.aiProfile &&
    car.aiProfile.aggression > 0.75 &&
    Math.abs(targetNode.curvature) > 0.011 &&
    car.speed > 185 &&
    Math.abs(steer) > 0.65
  ) {
    handbrake = true;
  }

  // Recovery if pushed deeply off-track or facing wrong way.
  if (Math.abs(headingError) > 1.85 && car.speed < 90) {
    throttle = 0.75;
    brake = 0;
  }

  return { throttle, brake, steer, handbrake };
}
