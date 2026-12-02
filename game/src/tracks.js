// Three original closed-circuit Grand Prix tracks with Catmull-Rom spline sampling,
// racing-line curvature analysis, apex kerbs, gravel traps, braking boards, and scenery.

import { createSeededRandom } from './random.js';

export const TRACK_DEFINITIONS = [
  {
    id: 'solstice',
    name: 'Solstice GP',
    subtitle: 'Coastal Grand Prix',
    tag: 'Day, High Grip',
    gripMultiplier: 1.0,
    halfWidth: 38,
    barrierMargin: 42,
    isNight: false,
    startSegmentIndex: 1,
    palette: {
      terrainBase: '#3c7a49',
      terrainStripe: '#458953',
      terrainDeep: '#2e6139',
      water: '#1c7ea6',
      waterRim: '#d9c698',
      asphalt: '#282d37',
      asphaltEdge: '#373e4c',
      rubberLine: 'rgba(15, 18, 24, 0.34)',
      kerbA: '#dc2626',
      kerbB: '#f8fafc',
      gravel: '#c9b38a',
      gravelDot: '#a89066',
      barrier: '#e2e8f0',
      barrierStripe: '#dc2626',
      treeA: '#23532f',
      treeB: '#2d6a3c',
      shadow: 'rgba(11, 20, 14, 0.34)',
    },
    infieldFinishBox: { x: 430, y: 318, width: 410, height: 256 },
    waterCove: { x: 642, y: 446, rx: 148, ry: 72, angle: -0.08 },
    grandstands: [
      { x: 540, y: 720, width: 170, height: 28, angle: 0, roofColor: '#f1f5f9', stripeColor: '#dc2626' },
      { x: 350, y: 720, width: 112, height: 26, angle: 0, roofColor: '#e2e8f0', stripeColor: '#2563eb' },
      { x: 1095, y: 695, width: 96, height: 24, angle: -0.52, roofColor: '#f1f5f9', stripeColor: '#f59e0b' },
    ],
    // Closed CCW loop: long southern start/finish straight, sweeping Turn 1-2,
    // flowing East S-chicane, North Ridge Esses, West Hairpin, and sweeping Final Bowl.
    controlPoints: [
      { x: 325, y: 652 },
      { x: 550, y: 652 }, // Start / Finish line region (heading East)
      { x: 830, y: 652 },
      { x: 1045, y: 616 },
      { x: 1126, y: 500 },
      { x: 1060, y: 412 },
      { x: 1018, y: 342 },
      { x: 1064, y: 244 },
      { x: 922, y: 158 },
      { x: 668, y: 162 },
      { x: 525, y: 242 },
      { x: 372, y: 170 },
      { x: 192, y: 214 },
      { x: 156, y: 334 },
      { x: 236, y: 428 },
      { x: 188, y: 554 },
    ],
  },
  {
    id: 'cinder',
    name: 'Cinder Ridge',
    subtitle: 'Twilight Switchback',
    tag: 'Night, Fast',
    gripMultiplier: 0.96,
    halfWidth: 37,
    barrierMargin: 40,
    isNight: true,
    startSegmentIndex: 1,
    palette: {
      terrainBase: '#181e2b',
      terrainStripe: '#1e2636',
      terrainDeep: '#121722',
      water: null,
      waterRim: null,
      asphalt: '#232833',
      asphaltEdge: '#343c4d',
      rubberLine: 'rgba(10, 12, 18, 0.42)',
      kerbA: '#f59e0b',
      kerbB: '#f1f5f9',
      gravel: '#574e47',
      gravelDot: '#3e3731',
      barrier: '#cbd5e1',
      barrierStripe: '#f59e0b',
      treeA: '#222c3c',
      treeB: '#2a374b',
      shadow: 'rgba(4, 7, 13, 0.5)',
    },
    infieldFinishBox: { x: 470, y: 292, width: 410, height: 256 },
    waterCove: null,
    grandstands: [
      { x: 575, y: 720, width: 184, height: 26, angle: 0, roofColor: '#334155', stripeColor: '#f59e0b' },
      { x: 685, y: 92, width: 148, height: 24, angle: 0, roofColor: '#334155', stripeColor: '#38bdf8' },
    ],
    // Elongated high-speed twilight circuit with blistering north back-straight and West Switchback.
    controlPoints: [
      { x: 325, y: 654 },
      { x: 575, y: 654 }, // Start / Finish line
      { x: 900, y: 654 },
      { x: 1108, y: 594 },
      { x: 1124, y: 454 },
      { x: 1032, y: 348 },
      { x: 1094, y: 232 },
      { x: 954, y: 158 },
      { x: 675, y: 156 },
      { x: 380, y: 160 },
      { x: 188, y: 202 },
      { x: 174, y: 312 },
      { x: 400, y: 348 },
      { x: 376, y: 472 },
      { x: 176, y: 504 },
      { x: 194, y: 624 },
    ],
  },
  {
    id: 'frostbite',
    name: 'Frostbite Pass',
    subtitle: 'Alpine Drift Circuit',
    tag: 'Snow, Drift',
    gripMultiplier: 0.85,
    halfWidth: 39,
    barrierMargin: 44,
    isNight: false,
    startSegmentIndex: 1,
    palette: {
      terrainBase: '#cfe0ee',
      terrainStripe: '#dae8f4',
      terrainDeep: '#b4cce0',
      water: '#6ea8cc',
      waterRim: '#eef6fc',
      asphalt: '#2f3745',
      asphaltEdge: '#475366',
      rubberLine: 'rgba(18, 24, 34, 0.3)',
      kerbA: '#0284c7',
      kerbB: '#f8fafc',
      gravel: '#a9c0d4',
      gravelDot: '#88a5be',
      barrier: '#f8fafc',
      barrierStripe: '#0284c7',
      treeA: '#1e4d42',
      treeB: '#286355',
      shadow: 'rgba(30, 52, 74, 0.24)',
    },
    infieldFinishBox: { x: 435, y: 344, width: 410, height: 256 },
    waterCove: { x: 642, y: 468, rx: 145, ry: 68, angle: 0.05 },
    grandstands: [
      { x: 585, y: 722, width: 170, height: 26, angle: 0, roofColor: '#e2e8f0', stripeColor: '#0284c7' },
    ],
    // Wide flowing tri-lobe alpine drift circuit with twin peaks and long sweeping carousels.
    controlPoints: [
      { x: 355, y: 652 },
      { x: 585, y: 652 }, // Start / Finish line
      { x: 870, y: 652 },
      { x: 1094, y: 598 },
      { x: 1138, y: 426 },
      { x: 1014, y: 216 },
      { x: 798, y: 158 },
      { x: 642, y: 294 },
      { x: 488, y: 158 },
      { x: 254, y: 186 },
      { x: 144, y: 334 },
      { x: 178, y: 526 },
      { x: 256, y: 626 },
    ],
  },
];

export function getTrackDefinition(id) {
  return TRACK_DEFINITIONS.find((track) => track.id === id) ?? TRACK_DEFINITIONS[0];
}

function catmullRomPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function sampleCircuitSpline(controlPoints, samplesPerSegment = 24) {
  const count = controlPoints.length;
  const raw = [];
  for (let i = 0; i < count; i += 1) {
    const p0 = controlPoints[(i - 1 + count) % count];
    const p1 = controlPoints[i];
    const p2 = controlPoints[(i + 1) % count];
    const p3 = controlPoints[(i + 2) % count];
    for (let s = 0; s < samplesPerSegment; s += 1) {
      raw.push(catmullRomPoint(p0, p1, p2, p3, s / samplesPerSegment));
    }
  }

  // Re-sample uniformly by arc length so spline indices correspond directly to track distance.
  const cumulative = [0];
  let totalLength = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    totalLength += Math.hypot(b.x - a.x, b.y - a.y);
    cumulative.push(totalLength);
  }

  const uniformCount = 360;
  const stepDist = totalLength / uniformCount;
  const points = [];
  let cursor = 0;
  for (let i = 0; i < uniformCount; i += 1) {
    const targetDist = i * stepDist;
    while (cursor < raw.length - 1 && cumulative[cursor + 1] < targetDist) {
      cursor += 1;
    }
    const segStart = cumulative[cursor];
    const segEnd = cumulative[cursor + 1];
    const ratio = segEnd > segStart ? (targetDist - segStart) / (segEnd - segStart) : 0;
    const a = raw[cursor];
    const b = raw[(cursor + 1) % raw.length];
    points.push({
      x: a.x + (b.x - a.x) * ratio,
      y: a.y + (b.y - a.y) * ratio,
      dist: targetDist,
    });
  }

  // Compute unit tangents, right-hand normals, signed curvature, and racing-line apex bias.
  for (let i = 0; i < uniformCount; i += 1) {
    const prev = points[(i - 1 + uniformCount) % uniformCount];
    const next = points[(i + 1) % uniformCount];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    points[i].tx = tx;
    points[i].ty = ty;
    points[i].nx = -ty; // Right-hand normal (outward for CCW loop)
    points[i].ny = tx;
    points[i].angle = Math.atan2(ty, tx);
  }

  for (let i = 0; i < uniformCount; i += 1) {
    const prev = points[(i - 2 + uniformCount) % uniformCount];
    const next = points[(i + 2) % uniformCount];
    let dAngle = next.angle - prev.angle;
    while (dAngle > Math.PI) dAngle -= Math.PI * 2;
    while (dAngle < -Math.PI) dAngle += Math.PI * 2;
    points[i].curvature = dAngle / (4 * stepDist);
  }

  // Smooth curvature over a short window to avoid micro-jitter in AI braking zones.
  const smoothed = new Float64Array(uniformCount);
  for (let i = 0; i < uniformCount; i += 1) {
    let sum = 0;
    for (let k = -3; k <= 3; k += 1) {
      sum += points[(i + k + uniformCount) % uniformCount].curvature;
    }
    smoothed[i] = sum / 7;
  }
  for (let i = 0; i < uniformCount; i += 1) {
    points[i].curvature = smoothed[i];
  }

  return { points, totalLength, stepDist };
}

function buildRacingProfile(points, stepDist, halfWidth, gripMultiplier) {
  const n = points.length;
  const maxStraight = 438;
  const targetSpeed = new Float64Array(n);
  const idealOffset = new Float64Array(n);

  // Local cornering ceiling from smoothed curvature.
  for (let i = 0; i < n; i += 1) {
    const absK = Math.abs(points[i].curvature);
    const maxLatAccel = 535 * gripMultiplier;
    const cornerSpeed = absK > 0.0005 ? Math.sqrt(maxLatAccel / absK) : maxStraight;
    targetSpeed[i] = Math.min(maxStraight, Math.max(162, cornerSpeed));
    // Shift racing line cleanly toward the inside apex (sign(k) points inward in Y-down coordinates).
    const rawOffset = Math.sign(points[i].curvature) * Math.min(1, absK * 200) * (halfWidth * 0.54);
    idealOffset[i] = rawOffset;
  }

  // Smooth ideal racing-line lateral offset.
  for (let pass = 0; pass < 3; pass += 1) {
    const nextOff = new Float64Array(n);
    for (let i = 0; i < n; i += 1) {
      let acc = 0;
      for (let k = -4; k <= 4; k += 1) {
        acc += idealOffset[(i + k + n) % n];
      }
      nextOff[i] = acc / 9;
    }
    idealOffset.set(nextOff);
  }

  // Backward braking pass: enforce realistic deceleration ahead of tight hairpins.
  const brakeDecel = 330 * gripMultiplier;
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = n - 1; i >= 0; i -= 1) {
      const ahead = targetSpeed[(i + 1) % n];
      const maxAllowed = Math.sqrt(ahead * ahead + 2 * brakeDecel * stepDist);
      if (targetSpeed[i] > maxAllowed) {
        targetSpeed[i] = maxAllowed;
      }
    }
  }

  for (let i = 0; i < n; i += 1) {
    points[i].aiSpeed = targetSpeed[i];
    points[i].racingOffset = idealOffset[i];
  }
}

function findStartIndex(points, anchorPoint) {
  let bestIndex = 0;
  let bestDist = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const d = Math.hypot(points[i].x - anchorPoint.x, points[i].y - anchorPoint.y);
    if (d < bestDist) {
      bestDist = d;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function rotatePointsToStart(points, startIndex, totalLength) {
  const n = points.length;
  const rotated = [];
  const stepDist = totalLength / n;
  for (let i = 0; i < n; i += 1) {
    const p = points[(startIndex + i) % n];
    rotated.push({ ...p, index: i, dist: i * stepDist });
  }
  return rotated;
}

function detectCornersAndFeatures(points, halfWidth, barrierMargin, def) {
  const n = points.length;
  const kerbMask = new Int8Array(n); // 0 none, +1 right kerb, -1 left kerb, 2 both
  const gravelZones = [];
  const brakingBoards = [];
  const floodlights = [];

  for (let i = 0; i < n; i += 1) {
    const k = points[i].curvature;
    const absK = Math.abs(k);
    if (absK > 0.0044) {
      // Paint alternating apex kerbs on the true inside apex of each turn.
      kerbMask[i] = k > 0 ? 1 : -1;
    }
  }

  // Group high-curvature stretches to place smooth convex gravel traps strictly on the OUTSIDE
  // of heavy braking corners (where cars wash wide if they brake too late) plus upright 100/50 boards.
  let idx = 0;
  while (idx < n) {
    if (Math.abs(points[idx].curvature) > 0.006) {
      const start = idx;
      let peakIdx = idx;
      let peakAbs = Math.abs(points[idx].curvature);
      while (idx < n && Math.abs(points[idx].curvature) > 0.0046) {
        const a = Math.abs(points[idx].curvature);
        if (a > peakAbs) {
          peakAbs = a;
          peakIdx = idx;
        }
        idx += 1;
      }
      const end = idx - 1;
      if (end - start >= 5) {
        const sign = Math.sign(points[peakIdx].curvature);
        // True outside of corner in Y-down coordinates is -sign(curvature).
        const outerSide = sign > 0 ? -1 : 1;

        // Also add short outside exit kerbs at the corner exit.
        for (let ek = Math.max(start, end - 3); ek <= Math.min(n - 1, end + 6); ek += 1) {
          if (kerbMask[ek] === 0) kerbMask[ek] = outerSide;
        }

        // Verify the outside gravel arc stays clear of HUD corners AND never overlaps adjacent road bends.
        const gravelDepth = Math.min(28, barrierMargin - 10);
        const startI = Math.max(0, start - 2);
        const endI = Math.min(n - 1, end + 3);
        let gravelClear = true;

        for (let gi = startI; gi <= endI && gravelClear; gi += 2) {
          const gp = points[gi % n];
          const gx = gp.x + gp.nx * outerSide * (halfWidth + 5 + gravelDepth);
          const gy = gp.y + gp.ny * outerSide * (halfWidth + 5 + gravelDepth);
          const hitsTopHud = gy < 96 && (gx < 335 || gx > 945);
          const hitsBotHud = gy > 730 && (gx < 365 || gx > 970);
          if (gx < 16 || gx > 1264 || gy < 18 || gy > 782 || hitsTopHud || hitsBotHud) {
            gravelClear = false;
            break;
          }
          // Reject gravel if outer boundary comes close to any non-adjacent segment of asphalt.
          for (let oi = 0; oi < n; oi += 3) {
            const cyclicDiff = Math.min((oi - gi + n) % n, (gi - oi + n) % n);
            if (cyclicDiff < 22) continue;
            if (Math.hypot(gx - points[oi].x, gy - points[oi].y) < halfWidth + 16) {
              gravelClear = false;
              break;
            }
          }
        }

        if (gravelClear) {
          gravelZones.push({
            startIndex: startI,
            endIndex: endI,
            side: outerSide,
            depth: gravelDepth,
          });
        }

        // Place upright 100 and 50 meter brake marker boards before major braking zones, clear of other road edges.
        const entrySpeed = points[(start - 12 + n) % n].aiSpeed;
        const apexSpeed = points[peakIdx].aiSpeed;
        if (entrySpeed - apexSpeed > 44) {
          for (const [offsetNodes, label] of [
            [13, '100'],
            [6, '50'],
          ]) {
            const bIdx = (start - offsetNodes + n) % n;
            const bp = points[bIdx];
            const bx = bp.x + bp.nx * outerSide * (halfWidth + 18);
            const by = bp.y + bp.ny * outerSide * (halfWidth + 18);
            if (by < 96 && (bx < 335 || bx > 945)) continue;
            if (by > 734 && (bx < 365 || bx > 970)) continue;
            let boardClear = true;
            for (let oi = 0; oi < n; oi += 3) {
              const cyclicDiff = Math.min((oi - bIdx + n) % n, (bIdx - oi + n) % n);
              if (cyclicDiff < 14) continue;
              if (Math.hypot(bx - points[oi].x, by - points[oi].y) < halfWidth + 15) {
                boardClear = false;
                break;
              }
            }
            if (!boardClear) continue;
            let textAngle = bp.angle;
            while (textAngle > Math.PI * 0.5) textAngle -= Math.PI;
            while (textAngle < -Math.PI * 0.5) textAngle += Math.PI;
            brakingBoards.push({
              x: bx,
              y: by,
              angle: textAngle,
              label,
            });
          }
        }
      }
    } else {
      idx += 1;
    }
  }

  if (def.isNight) {
    for (let i = 0; i < n; i += 24) {
      const p = points[i];
      const side = Math.abs(p.curvature) > 0.004 ? Math.sign(p.curvature) : i % 48 === 0 ? 1 : -1;
      floodlights.push({
        x: p.x + p.nx * side * (halfWidth + 36),
        y: p.y + p.ny * side * (halfWidth + 36),
        targetX: p.x,
        targetY: p.y,
      });
    }
  }

  // Keep clear of infield paddock decks on Cinder Ridge, Solstice GP, and Frostbite Pass.
  const keepClearCenter = def.isNight
    ? { x1: 505, y1: 315, x2: 830, y2: 525 }
    : def.id === 'solstice'
      ? { x1: 405, y1: 400, x2: 545, y2: 510 }
      : { x1: 410, y1: 420, x2: 530, y2: 515 };
  const rng = createSeededRandom(def.id.charCodeAt(0) * 997 + 17);
  const props = [];
  for (let attempt = 0; attempt < 260 && props.length < (def.isNight ? 48 : 76); attempt += 1) {
    const px = rng.range(26, 1254);
    const py = rng.range(26, 774);

    if (
      keepClearCenter &&
      px > keepClearCenter.x1 &&
      px < keepClearCenter.x2 &&
      py > keepClearCenter.y1 &&
      py < keepClearCenter.y2
    ) {
      continue;
    }

    // Keep clear of water cove & grandstands.
    if (def.waterCove) {
      const dx = px - def.waterCove.x;
      const dy = py - def.waterCove.y;
      if ((dx * dx) / ((def.waterCove.rx + 28) ** 2) + (dy * dy) / ((def.waterCove.ry + 28) ** 2) < 1) {
        continue;
      }
    }
    let blocked = false;
    for (const gs of def.grandstands) {
      if (Math.hypot(px - gs.x, py - gs.y) < gs.width * 0.65) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Keep clear of track + runoff corridor.
    let minTrackDist = Infinity;
    for (let i = 0; i < n; i += 3) {
      const d = Math.hypot(px - points[i].x, py - points[i].y);
      if (d < minTrackDist) minTrackDist = d;
    }
    if (minTrackDist < halfWidth + barrierMargin + 14) continue;

    // Keep clear of other props.
    for (const existing of props) {
      if (Math.hypot(px - existing.x, py - existing.y) < existing.radius + 16) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    props.push({
      x: px,
      y: py,
      radius: rng.range(10, 19),
      shade: rng.next() > 0.5 ? 'a' : 'b',
      kind: def.isNight ? 'rock' : def.id === 'frostbite' ? 'pine' : 'tree',
    });
  }

  return { kerbMask, gravelZones, brakingBoards, floodlights, props };
}

export function buildTrackGeometry(trackId) {
  const def = getTrackDefinition(trackId);
  const sampled = sampleCircuitSpline(def.controlPoints, 24);
  const anchor = def.controlPoints[def.startSegmentIndex];
  const rawStart = findStartIndex(sampled.points, anchor);
  const points = rotatePointsToStart(sampled.points, rawStart, sampled.totalLength);
  buildRacingProfile(points, sampled.stepDist, def.halfWidth, def.gripMultiplier);
  const features = detectCornersAndFeatures(points, def.halfWidth, def.barrierMargin, def);

  // Four ordered checkpoints around the circuit prevent lap cutting.
  const checkpointIndices = [
    Math.floor(points.length * 0.25),
    Math.floor(points.length * 0.5),
    Math.floor(points.length * 0.75),
  ];

  // Staggered 2x2 F1-style starting grid slots just behind the start/finish line.
  const gridSlots = [];
  const n = points.length;
  const rowStepNodes = Math.max(4, Math.round(44 / sampled.stepDist));
  const firstRowBack = Math.max(3, Math.round(30 / sampled.stepDist));
  for (let slot = 0; slot < 4; slot += 1) {
    const backNodes = firstRowBack + Math.floor(slot / 2) * rowStepNodes + (slot % 2) * 2;
    const node = points[(n - backNodes) % n];
    const lateral = slot % 2 === 0 ? -15 : 15;
    gridSlots.push({
      x: node.x + node.nx * lateral,
      y: node.y + node.ny * lateral,
      angle: node.angle,
      splineIndex: node.index,
      lateral,
    });
  }

  return {
    ...def,
    points,
    totalLength: sampled.totalLength,
    stepDist: sampled.stepDist,
    checkpointIndices,
    gridSlots,
    ...features,
  };
}

export function projectPointToTrack(track, x, y, hintIndex = -1) {
  const pts = track.points;
  const n = pts.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex >= 0 && hintIndex < n) {
    const window = 26;
    for (let offset = -window; offset <= window; offset += 1) {
      const idx = (hintIndex + offset + n) % n;
      const dx = x - pts[idx].x;
      const dy = y - pts[idx].y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    if (bestDistSq > 160 * 160) {
      bestDistSq = Infinity;
      for (let i = 0; i < n; i += 1) {
        const dx = x - pts[i].x;
        const dy = y - pts[i].y;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }
  } else {
    for (let i = 0; i < n; i += 1) {
      const dx = x - pts[i].x;
      const dy = y - pts[i].y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
  }

  const p = pts[bestIdx];
  const dx = x - p.x;
  const dy = y - p.y;
  const signedOffset = dx * p.nx + dy * p.ny;
  const along = dx * p.tx + dy * p.ty;
  const dist = Math.hypot(dx, dy);
  return {
    index: bestIdx,
    point: p,
    signedOffset,
    along,
    dist,
    trackDist: (p.dist + along + track.totalLength) % track.totalLength,
  };
}

export function classifyTrackSurface(track, projection) {
  const absOff = Math.abs(projection.signedOffset);
  const hw = track.halfWidth;
  if (absOff <= hw - 2) return 'asphalt';
  if (absOff <= hw + 7) return 'kerb';

  for (const gz of track.gravelZones) {
    const insideRange =
      gz.startIndex <= gz.endIndex
        ? projection.index >= gz.startIndex && projection.index <= gz.endIndex
        : projection.index >= gz.startIndex || projection.index <= gz.endIndex;
    if (insideRange && Math.sign(projection.signedOffset) === gz.side) {
      return 'gravel';
    }
  }
  return 'grass';
}
