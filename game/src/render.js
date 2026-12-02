// Procedural 2D Canvas renderer for Apex Circuit: cached high-detail circuit backdrops,
// rubber racing groove, kerbs, gravel traps, braking boards, 4 distinct vehicle silhouettes,
// overhead 5-light start/finish gantry, headlight cones, skid marks, speed streaks, and sparks.

import { GAME_INFO, RACE_STATE } from './config.js';
import { createSeededRandom } from './random.js';
import { drawRaceHud } from './hud.js';

function strokeSplinePath(ctx, points, offsetFn = null) {
  const n = points.length;
  ctx.beginPath();
  for (let i = 0; i < n; i += 1) {
    const p = points[i];
    const off = offsetFn ? offsetFn(p, i) : 0;
    const x = p.x + p.nx * off;
    const y = p.y + p.ny * off;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

export function bakeTrackBackdrop(track) {
  const offscreen = document.createElement('canvas');
  offscreen.width = GAME_INFO.worldWidth;
  offscreen.height = GAME_INFO.worldHeight;
  const ctx = offscreen.getContext('2d');
  const pal = track.palette;
  const pts = track.points;
  const n = pts.length;
  const hw = track.halfWidth;
  const rng = createSeededRandom(track.id.charCodeAt(0) * 409 + 31);

  // 1. Base terrain with diagonal turf mowing stripes or snow/basalt banding.
  ctx.fillStyle = pal.terrainBase;
  ctx.fillRect(0, 0, GAME_INFO.worldWidth, GAME_INFO.worldHeight);

  ctx.save();
  ctx.fillStyle = pal.terrainStripe;
  const stripeW = track.isNight ? 46 : 36;
  ctx.translate(GAME_INFO.worldWidth * 0.5, GAME_INFO.worldHeight * 0.5);
  ctx.rotate(track.id === 'frostbite' ? -0.35 : 0.42);
  for (let x = -1100; x <= 1100; x += stripeW * 2) {
    ctx.fillRect(x, -900, stripeW, 1800);
  }
  ctx.restore();

  // Subtle ambient vignette around far edges so center circuit pops naturally.
  const vignette = ctx.createRadialGradient(
    GAME_INFO.worldWidth * 0.5,
    GAME_INFO.worldHeight * 0.5,
    300,
    GAME_INFO.worldWidth * 0.5,
    GAME_INFO.worldHeight * 0.5,
    780,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, track.isNight ? 'rgba(5, 8, 15, 0.46)' : 'rgba(10, 22, 16, 0.2)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, GAME_INFO.worldWidth, GAME_INFO.worldHeight);

  // 2. Handcrafted infield landmarks (coastal paddock & bay on Solstice, glacial tarn & chalet on Frostbite,
  //    or volcanic tarmac helipad & pit garages on Cinder Ridge).
  if (track.waterCove && pal.water) {
    const wc = track.waterCove;
    ctx.save();
    ctx.translate(wc.x, wc.y);

    // Organic sculpted shoreline path (replaces flat geometric ellipse).
    const drawCoveShape = (scale) => {
      const rx = wc.rx * scale;
      const ry = wc.ry * scale;
      ctx.beginPath();
      ctx.moveTo(-rx * 0.92, ry * 0.08);
      ctx.bezierCurveTo(-rx * 0.98, -ry * 0.78, -rx * 0.12, -ry * 1.05, rx * 0.42, -ry * 0.72);
      ctx.bezierCurveTo(rx * 0.96, -ry * 0.42, rx * 1.04, ry * 0.45, rx * 0.48, ry * 0.78);
      ctx.bezierCurveTo(rx * 0.04, ry * 1.04, -rx * 0.56, ry * 0.88, -rx * 0.92, ry * 0.08);
      ctx.closePath();
    };

    // Beach / snowbank rim
    drawCoveShape(1.06);
    ctx.fillStyle = pal.waterRim;
    ctx.fill();

    // Layered coastal shallows -> deeper water
    drawCoveShape(0.97);
    const waterGrad = ctx.createLinearGradient(-wc.rx, -wc.ry, wc.rx, wc.ry);
    waterGrad.addColorStop(0, track.id === 'frostbite' ? '#8abbd9' : '#2a8eb4');
    waterGrad.addColorStop(1, track.id === 'frostbite' ? '#5e92b5' : '#186382');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    drawCoveShape(0.68);
    ctx.fillStyle = track.id === 'frostbite' ? 'rgba(42, 82, 114, 0.28)' : 'rgba(12, 54, 76, 0.34)';
    ctx.fill();

    // Subtle water ripples
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i += 1) {
      const rx = rng.range(-wc.rx * 0.45, wc.rx * 0.32);
      const ry = rng.range(-wc.ry * 0.42, wc.ry * 0.42);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + 16, ry - 3, rx + 30, ry);
      ctx.stroke();
    }

    if (track.id === 'solstice') {
      // Motorsport infield paddock terrace & hospitality pavilions right beside the lagoon.
      ctx.fillStyle = '#333b48';
      ctx.beginPath();
      ctx.roundRect(-215, -24, 92, 62, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Pitched hospitality tents with crisp shadows
      for (let t = 0; t < 2; t += 1) {
        const tx = -205 + t * 40;
        const ty = -14;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(tx + 3, ty + 3, 30, 42);
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(tx, ty, 30, 42);
        ctx.fillStyle = t === 0 ? '#c81e2d' : '#2563eb';
        ctx.fillRect(tx, ty, 30, 7);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.moveTo(tx, ty + 21);
        ctx.lineTo(tx + 30, ty + 21);
        ctx.stroke();
      }

      // Coastal timber pier extending over the eastern cove
      ctx.fillStyle = '#8b633c';
      ctx.fillRect(wc.rx * 0.46, -5, 42, 9);
      ctx.fillStyle = '#a87d52';
      for (let p = 0; p < 6; p += 1) {
        ctx.fillRect(wc.rx * 0.48 + p * 6.5, -5, 4.5, 9);
      }
    } else if (track.id === 'frostbite') {
      // Alpine timber lodge roof beside the frozen tarn
      ctx.fillStyle = 'rgba(20, 38, 56, 0.28)';
      ctx.fillRect(-208, -20, 76, 44);
      ctx.fillStyle = '#7c4a2d';
      ctx.fillRect(-212, -24, 76, 44);
      ctx.fillStyle = '#edf5fc';
      ctx.fillRect(-210, -22, 72, 16);
      ctx.fillStyle = '#5c341d';
      ctx.fillRect(-212, -4, 76, 4);
    }
    ctx.restore();
  }

  // Volcanic infield service apron & flush tarmac helipad on Cinder Ridge (architectural, no HUD card look).
  if (track.isNight) {
    ctx.save();
    // Angled raw asphalt service apron
    ctx.fillStyle = '#1f2634';
    ctx.beginPath();
    ctx.moveTo(525, 368);
    ctx.lineTo(790, 342);
    ctx.lineTo(818, 488);
    ctx.lineTo(548, 502);
    ctx.closePath();
    ctx.fill();

    // Subtle service-lane markings
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(542, 476);
    ctx.lineTo(798, 464);
    ctx.stroke();
    ctx.setLineDash([]);

    // Flush painted circular helipad markings
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.46)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(606, 420, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.46)';
    ctx.font = '800 22px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', 606, 421);

    // Twin concrete pit garage roofs with cast shadows (no colored side accent strips)
    for (let g = 0; g < 2; g += 1) {
      const gx = 668;
      const gy = 368 + g * 50;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(gx + 5, gy + 5, 112, 34);
      ctx.fillStyle = '#2d3748';
      ctx.fillRect(gx, gy, 112, 34);
      ctx.fillStyle = '#3b475c';
      ctx.fillRect(gx + 6, gy + 6, 100, 10);
      ctx.fillStyle = '#475569';
      ctx.fillRect(gx + 6, gy + 20, 44, 8);
      ctx.fillRect(gx + 58, gy + 20, 48, 8);
    }
    ctx.restore();
  }

  // 3. Gravel runoff traps outside heavy braking corners.
  for (const gz of track.gravelZones) {
    ctx.save();
    ctx.beginPath();
    const innerOff = gz.side * (hw + 5);
    const outerOff = gz.side * (hw + 5 + gz.depth);
    for (let i = gz.startIndex; i <= gz.endIndex; i += 1) {
      const p = pts[i % n];
      const x = p.x + p.nx * innerOff;
      const y = p.y + p.ny * innerOff;
      if (i === gz.startIndex) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = gz.endIndex; i >= gz.startIndex; i -= 1) {
      const p = pts[i % n];
      const x = p.x + p.nx * outerOff;
      const y = p.y + p.ny * outerOff;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = pal.gravel;
    ctx.fill();
    ctx.strokeStyle = pal.gravelDot;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rake lines & pebble texture clipped inside the gravel trap.
    ctx.clip();
    ctx.fillStyle = pal.gravelDot;
    for (let i = gz.startIndex; i <= gz.endIndex; i += 1) {
      const p = pts[i % n];
      for (let d = 0; d < 4; d += 1) {
        const distOff = gz.side * (hw + 9 + rng.range(0, gz.depth - 6));
        const gx = p.x + p.nx * distOff + rng.range(-3, 3);
        const gy = p.y + p.ny * distOff + rng.range(-3, 3);
        ctx.fillRect(gx, gy, 2, 2);
      }
    }
    ctx.restore();

    // Tire wall lining the outer edge of each gravel trap.
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 5;
    for (let i = gz.startIndex; i < gz.endIndex; i += 1) {
      const a = pts[i % n];
      const b = pts[(i + 1) % n];
      ctx.strokeStyle = i % 2 === 0 ? pal.barrierStripe : pal.barrier;
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * (outerOff + gz.side * 2), a.y + a.ny * (outerOff + gz.side * 2));
      ctx.lineTo(b.x + b.nx * (outerOff + gz.side * 2), b.y + b.ny * (outerOff + gz.side * 2));
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Outer track shoulder border + dark asphalt roadbed.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft outer track shadow so road sits crisply in terrain.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = hw * 2 + 16;
  strokeSplinePath(ctx, pts);

  // Paved shoulder apron.
  ctx.strokeStyle = pal.asphaltEdge;
  ctx.lineWidth = hw * 2 + 10;
  strokeSplinePath(ctx, pts);

  // Main asphalt surface.
  ctx.strokeStyle = pal.asphalt;
  ctx.lineWidth = hw * 2;
  strokeSplinePath(ctx, pts);

  // Subtle fine asphalt texture speckles along the roadbed.
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let i = 0; i < n; i += 1) {
    const p = pts[i];
    for (let k = 0; k < 4; k += 1) {
      const off = rng.range(-hw + 3, hw - 3);
      ctx.fillRect(p.x + p.nx * off + rng.range(-2, 2), p.y + p.ny * off + rng.range(-2, 2), 1.8, 1.8);
    }
  }
  ctx.restore();

  // Rubbered-in darker racing groove following the optimal apex line.
  ctx.strokeStyle = pal.rubberLine;
  ctx.lineWidth = 17;
  strokeSplinePath(ctx, pts, (p) => p.racingOffset);

  // Crisp painted white track limit lines along both edges.
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 2.1;
  strokeSplinePath(ctx, pts, () => -(hw - 1.5));
  strokeSplinePath(ctx, pts, () => hw - 1.5);

  // 5. Alternating painted motorsport apex kerbs.
  for (let i = 0; i < n; i += 1) {
    const kSide = track.kerbMask[i];
    if (kSide === 0) continue;
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const inner = kSide * (hw - 1);
    const outer = kSide * (hw + 7.5);
    ctx.beginPath();
    ctx.moveTo(a.x + a.nx * inner, a.y + a.ny * inner);
    ctx.lineTo(b.x + b.nx * inner, b.y + b.ny * inner);
    ctx.lineTo(b.x + b.nx * outer, b.y + b.ny * outer);
    ctx.lineTo(a.x + a.nx * outer, a.y + a.ny * outer);
    ctx.closePath();
    ctx.fillStyle = Math.floor(i / 2) % 2 === 0 ? pal.kerbA : pal.kerbB;
    ctx.fill();
  }

  // 6. Painted starting grid boxes behind the Start/Finish line.
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
  ctx.lineWidth = 2.2;
  for (const slot of track.gridSlots) {
    ctx.save();
    ctx.translate(slot.x, slot.y);
    ctx.rotate(slot.angle);
    ctx.beginPath();
    ctx.moveTo(10, -10.5);
    ctx.lineTo(22, -10.5);
    ctx.lineTo(22, 10.5);
    ctx.lineTo(10, 10.5);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 7. Bold 3-column checkered Start/Finish line right at node 0 (unmistakable even at thumbnail scale).
  const sf = pts[0];
  ctx.save();
  ctx.translate(sf.x, sf.y);
  ctx.rotate(sf.angle);
  const cols = 3;
  const rows = 10;
  const cellW = 7.6;
  const cellH = (hw * 2 - 4) / rows;
  const startY = -(hw - 2);
  const startX = -(cols * cellW) * 0.5;
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#ffffff' : '#0b0f17';
      ctx.fillRect(startX + c * cellW, startY + r * cellH, cellW, cellH);
    }
  }
  // High-contrast motorsport timing stripes framing the checkerboard.
  ctx.fillStyle = pal.kerbA;
  ctx.fillRect(startX - 3.2, startY, 2.6, hw * 2 - 4);
  ctx.fillRect(startX + cols * cellW + 0.6, startY, 2.6, hw * 2 - 4);
  ctx.restore();

  // 8. Upright braking distance boards (100 / 50) beside major braking zones.
  for (const board of track.brakingBoards) {
    ctx.save();
    ctx.translate(board.x, board.y);
    ctx.rotate(board.angle);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(-12, -5.5, 25, 13.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-13, -6.5, 26, 13);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-13, -6.5, 26, 13);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 9px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(board.label, 0, 0.5);
    ctx.restore();
  }

  // 9. Trackside Grandstands with spectator dots and striped roofs.
  for (const gs of track.grandstands) {
    ctx.save();
    ctx.translate(gs.x, gs.y);
    ctx.rotate(gs.angle);
    // Cast shadow
    ctx.fillStyle = pal.shadow;
    ctx.fillRect(-gs.width * 0.5 + 5, -gs.height * 0.5 + 5, gs.width, gs.height);
    // Seating tier deck
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-gs.width * 0.5, -gs.height * 0.5, gs.width, gs.height);
    // Colorful spectator dots along lower deck edge
    const crowdColors = ['#ef4444', '#facc15', '#38bdf8', '#f8fafc', '#22c55e', '#fb923c'];
    for (let sx = -gs.width * 0.45; sx <= gs.width * 0.45; sx += 7) {
      ctx.fillStyle = crowdColors[Math.abs(Math.floor(sx * 3)) % crowdColors.length];
      ctx.fillRect(sx, -gs.height * 0.5 + 2, 3.5, 3.5);
    }
    // Canopy roof covering back 65% of stand
    ctx.fillStyle = gs.roofColor;
    ctx.fillRect(-gs.width * 0.5, -gs.height * 0.15, gs.width, gs.height * 0.65);
    ctx.fillStyle = gs.stripeColor;
    ctx.fillRect(-gs.width * 0.5, gs.height * 0.34, gs.width, 4);
    ctx.restore();
  }

  // 10. Scenery props: layered trees, snow pines, or volcanic rocks with directional shadows.
  for (const prop of track.props) {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    // Shadow
    ctx.beginPath();
    ctx.arc(4, 5, prop.radius, 0, Math.PI * 2);
    ctx.fillStyle = pal.shadow;
    ctx.fill();

    if (prop.kind === 'pine') {
      // Crisp star-like alpine evergreen with snow-dusted crown
      ctx.beginPath();
      ctx.arc(0, 0, prop.radius, 0, Math.PI * 2);
      ctx.fillStyle = prop.shade === 'a' ? pal.treeA : pal.treeB;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-2, -2, prop.radius * 0.58, 0, Math.PI * 2);
      ctx.fillStyle = '#337a67';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-2.5, -2.5, prop.radius * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = '#e2eff8';
      ctx.fill();
    } else if (prop.kind === 'rock') {
      // Faceted dark volcanic basalt outcrop
      ctx.beginPath();
      ctx.moveTo(-prop.radius, 2);
      ctx.lineTo(-prop.radius * 0.4, -prop.radius * 0.85);
      ctx.lineTo(prop.radius * 0.65, -prop.radius * 0.65);
      ctx.lineTo(prop.radius, 3);
      ctx.lineTo(prop.radius * 0.25, prop.radius * 0.85);
      ctx.lineTo(-prop.radius * 0.65, prop.radius * 0.6);
      ctx.closePath();
      ctx.fillStyle = prop.shade === 'a' ? pal.treeA : pal.treeB;
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      // Sunlit Mediterranean tree crown
      ctx.beginPath();
      ctx.arc(0, 0, prop.radius, 0, Math.PI * 2);
      ctx.fillStyle = prop.shade === 'a' ? pal.treeA : pal.treeB;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-prop.radius * 0.22, -prop.radius * 0.22, prop.radius * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = '#3c854c';
      ctx.fill();
    }
    ctx.restore();
  }

  // 11. Stadium floodlight masts on night track.
  if (track.isNight) {
    for (const light of track.floodlights) {
      const grad = ctx.createRadialGradient(light.targetX, light.targetY, 12, light.targetX, light.targetY, 125);
      grad.addColorStop(0, 'rgba(254, 240, 198, 0.16)');
      grad.addColorStop(0.55, 'rgba(251, 191, 36, 0.06)');
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(light.targetX, light.targetY, 125, 0, Math.PI * 2);
      ctx.fill();

      // Tower base & lamp head
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(light.x, light.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(light.x, light.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return offscreen;
}

export function drawStartGantry(ctx, state) {
  const track = state.track;
  const sf = track.points[0];
  const hw = track.halfWidth;
  const span = hw + 18;

  ctx.save();
  ctx.translate(sf.x, sf.y);
  ctx.rotate(sf.angle);

  // Subtle gantry shadow cast forward onto the asphalt.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(6, -span, 14, span * 2);

  // Support towers strictly outside the asphalt edges.
  ctx.fillStyle = '#334155';
  ctx.fillRect(-7, -span - 5, 14, 12);
  ctx.fillRect(-7, span - 7, 14, 12);

  // Overhead truss beam spanning the circuit.
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-6, -span, 12, span * 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-5, -span + 4, 2.5, span * 2 - 8);
  ctx.fillStyle = track.palette.kerbA;
  ctx.fillRect(3, -span + 4, 2.5, span * 2 - 8);

  // 5 live FIA start-light pods mounted along the gantry beam.
  const podCount = 5;
  const podSpacing = 12;
  const firstY = -((podCount - 1) * podSpacing) * 0.5;
  const isCountdown = state.mode === RACE_STATE.COUNTDOWN;
  const isGoFlash = state.goBannerTimer > 0;

  for (let i = 0; i < podCount; i += 1) {
    const py = firstY + i * podSpacing;
    ctx.fillStyle = '#090d14';
    ctx.fillRect(-3.8, py - 3.6, 7.6, 7.2);

    let lampColor = '#334155';
    let glowColor = null;
    if (isCountdown && i < state.countdownLights) {
      lampColor = '#ff2d3b';
      glowColor = 'rgba(255, 45, 59, 0.72)';
    } else if (isGoFlash) {
      lampColor = '#22c55e';
      glowColor = 'rgba(34, 197, 94, 0.72)';
    }

    if (glowColor) {
      ctx.save();
      ctx.fillStyle = glowColor;
      ctx.beginPath();
      ctx.arc(0, py, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = lampColor;
    ctx.beginPath();
    ctx.arc(0, py, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawCarSilhouette(ctx, car, isNight) {
  const spec = car.spec;
  const halfL = spec.length * 0.5;
  const halfW = spec.width * 0.5;

  // 1. Speed lines & slipstream wind streaks behind fast cars (speed you can see in frame!).
  if (car.speed > 215 || car.slipstream > 0.12) {
    const speedRatio = Math.min(1, (car.speed - 190) / 220);
    const streakLen = 14 + speedRatio * 34 + car.slipstream * 24;
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const rx = -fy;
    const ry = fx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.6;
    const alpha = Math.min(0.55, 0.14 + speedRatio * 0.28 + car.slipstream * 0.25);
    ctx.strokeStyle = car.slipstream > 0.18 ? `rgba(56, 189, 248, ${alpha})` : `rgba(241, 245, 249, ${alpha})`;
    for (const side of [-1, 1]) {
      const ox = car.x - fx * (halfL + 3) + rx * side * (halfW * 0.85);
      const oy = car.y - fy * (halfL + 3) + ry * side * (halfW * 0.85);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox - fx * streakLen, oy - fy * streakLen);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);

  // 2. Night headlight cones projecting forward across the track.
  if (isNight) {
    const beamGrad = ctx.createLinearGradient(halfL, 0, halfL + 135, 0);
    beamGrad.addColorStop(0, 'rgba(254, 249, 224, 0.42)');
    beamGrad.addColorStop(0.5, 'rgba(254, 249, 224, 0.14)');
    beamGrad.addColorStop(1, 'rgba(254, 249, 224, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(halfL - 2, -halfW * 0.55);
    ctx.lineTo(halfL + 135, -halfW * 2.5);
    ctx.lineTo(halfL + 135, halfW * 2.5);
    ctx.lineTo(halfL - 2, halfW * 0.55);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Soft directional ground shadow so silhouette floats crisply off the asphalt.
  ctx.save();
  ctx.translate(3, 4);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  drawRoundedRect(ctx, -halfL, -halfW, spec.length, spec.width, 5);
  ctx.fill();
  ctx.restore();

  // 4. Silhouette-specific detailed vehicle body rendering.
  if (spec.silhouette === 'formula') {
    // Open-wheel Formula car: exposed tyres on dark wishbone arms + narrow nose + wide wings.
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(halfL * 0.46, -halfW);
    ctx.lineTo(halfL * 0.46, halfW);
    ctx.moveTo(-halfL * 0.52, -halfW);
    ctx.lineTo(-halfL * 0.52, halfW);
    ctx.stroke();

    // Four exposed racing slicks
    ctx.fillStyle = '#0c1017';
    drawRoundedRect(ctx, halfL * 0.25, -halfW - 1.2, 8.2, 4.4, 1.5);
    ctx.fill();
    drawRoundedRect(ctx, halfL * 0.25, halfW - 3.2, 8.2, 4.4, 1.5);
    ctx.fill();
    drawRoundedRect(ctx, -halfL * 0.72, -halfW - 1.5, 9.2, 5.0, 1.5);
    ctx.fill();
    drawRoundedRect(ctx, -halfL * 0.72, halfW - 3.5, 9.2, 5.0, 1.5);
    ctx.fill();

    // Front multi-element aero wing
    ctx.fillStyle = spec.secondaryColor;
    drawRoundedRect(ctx, halfL - 3.5, -halfW * 0.94, 4.8, spec.width * 0.94, 1.2);
    ctx.fill();
    ctx.fillStyle = spec.primaryColor;
    ctx.fillRect(halfL - 2.6, -halfW * 0.94, 2.2, 3.2);
    ctx.fillRect(halfL - 2.6, halfW * 0.94 - 3.2, 2.2, 3.2);

    // Sculpted narrow nosecone & sidepods
    ctx.beginPath();
    ctx.moveTo(halfL + 1.5, 0);
    ctx.lineTo(halfL * 0.42, -3.2);
    ctx.lineTo(halfL * 0.1, -halfW * 0.72);
    ctx.lineTo(-halfL * 0.55, -halfW * 0.62);
    ctx.lineTo(-halfL * 0.85, -3.5);
    ctx.lineTo(-halfL * 0.85, 3.5);
    ctx.lineTo(-halfL * 0.55, halfW * 0.62);
    ctx.lineTo(halfL * 0.1, halfW * 0.72);
    ctx.lineTo(halfL * 0.42, 3.2);
    ctx.closePath();
    ctx.fillStyle = spec.primaryColor;
    ctx.fill();

    // Center ivory spine stripe
    ctx.fillStyle = spec.secondaryColor;
    ctx.fillRect(-halfL * 0.68, -1.6, spec.length * 0.68, 3.2);

    // Open cockpit & driver helmet
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-1.5, 0, 5.6, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = spec.helmetColor;
    ctx.beginPath();
    ctx.arc(-1, 0, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // Wide rear downforce wing
    ctx.fillStyle = spec.accentColor;
    drawRoundedRect(ctx, -halfL - 0.8, -halfW * 0.92, 5.4, spec.width * 0.92, 1.2);
    ctx.fill();
    ctx.fillStyle = spec.secondaryColor;
    ctx.fillRect(-halfL + 0.5, -halfW * 0.86, 2.2, spec.width * 0.86);
  } else if (spec.silhouette === 'gt') {
    // Wide-body GT3 Coupe: broad fenders, twin racing stripes, wrap windshield, pedestal wing.
    ctx.fillStyle = spec.primaryColor;
    drawRoundedRect(ctx, -halfL, -halfW, spec.length, spec.width, 5.2);
    ctx.fill();

    // Twin Le Mans gold stripes
    ctx.fillStyle = spec.secondaryColor;
    ctx.fillRect(-halfL + 2, -3.6, spec.length - 4, 2.4);
    ctx.fillRect(-halfL + 2, 1.2, spec.length - 4, 2.4);

    // Hood cooling vents
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(halfL * 0.26, -halfW * 0.68, 5, 2.4);
    ctx.fillRect(halfL * 0.26, halfW * 0.68 - 2.4, 5, 2.4);

    // Wrap-around dark glass greenhouse
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -halfL * 0.42, -halfW * 0.68, spec.length * 0.48, spec.width * 0.68, 3.5);
    ctx.fill();
    ctx.fillStyle = spec.primaryColor;
    drawRoundedRect(ctx, -halfL * 0.25, -halfW * 0.48, spec.length * 0.26, spec.width * 0.48, 2);
    ctx.fill();

    // Rear GT pedestal wing
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -halfL - 1.2, -halfW * 0.94, 4.6, spec.width * 0.94, 1);
    ctx.fill();
  } else if (spec.silhouette === 'prototype') {
    // Endurance LMP Wedge: sculpted rounded fenders, teardrop canopy, dorsal shark fin.
    ctx.fillStyle = spec.primaryColor;
    drawRoundedRect(ctx, -halfL, -halfW, spec.length, spec.width, 7.5);
    ctx.fill();

    // Obsidian front intake & side aero channels
    ctx.fillStyle = spec.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(halfL, -3.5);
    ctx.lineTo(halfL * 0.45, -5.5);
    ctx.lineTo(halfL * 0.45, 5.5);
    ctx.lineTo(halfL, 3.5);
    ctx.closePath();
    ctx.fill();

    // Teardrop glass cockpit bubble
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(2, 0, 9.5, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Long dorsal shark-fin spine down the engine deck
    ctx.fillStyle = spec.secondaryColor;
    ctx.fillRect(-halfL + 2, -1.3, halfL - 5, 2.6);

    // Integrated full-width rear endurance wing
    ctx.fillStyle = spec.secondaryColor;
    ctx.fillRect(-halfL - 0.5, -halfW * 0.92, 4.8, spec.width * 0.92);
    ctx.fillStyle = spec.primaryColor;
    ctx.fillRect(-halfL + 0.5, -halfW * 0.85, 2.2, spec.width * 0.85);
  } else {
    // Rally Turbo Hatch: compact boxy silhouette, flared arches, roof scoop, quad nose lamps.
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, halfL * 0.16, -halfW - 1.0, 8.5, spec.width + 2.0, 2);
    ctx.fill();
    drawRoundedRect(ctx, -halfL * 0.72, -halfW - 1.0, 8.5, spec.width + 2.0, 2);
    ctx.fill();

    ctx.fillStyle = spec.primaryColor;
    drawRoundedRect(ctx, -halfL, -halfW, spec.length, spec.width, 3.2);
    ctx.fill();

    // Squared dark cabin + rally roof scoop
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -halfL * 0.62, -halfW * 0.74, spec.length * 0.58, spec.width * 0.74, 2.2);
    ctx.fill();
    ctx.fillStyle = spec.accentColor;
    drawRoundedRect(ctx, -halfL * 0.44, -halfW * 0.5, spec.length * 0.34, spec.width * 0.5, 1.5);
    ctx.fill();
    ctx.fillStyle = spec.primaryColor;
    ctx.fillRect(0.5, -2.0, 4.5, 4.0);

    // Quad rally fog lamps on the nose
    ctx.fillStyle = '#fef9c3';
    for (const ly of [-5.2, -2.0, 2.0, 5.2]) {
      ctx.beginPath();
      ctx.arc(halfL - 0.5, ly, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chunky rear rally spoiler
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-halfL - 0.5, -halfW * 0.92, 4.2, spec.width * 0.92);
  }

  // Crisp headlamps (day & night) and glowing ruby brake lights when braking!
  ctx.fillStyle = isNight ? '#ffffff' : '#fef08a';
  if (spec.silhouette !== 'formula' && spec.silhouette !== 'rally') {
    ctx.fillRect(halfL - 2.2, -halfW * 0.72, 2.2, 3.2);
    ctx.fillRect(halfL - 2.2, halfW * 0.72 - 3.2, 2.2, 3.2);
  }

  if (car.braking || isNight) {
    const glowAlpha = car.braking ? 0.85 : 0.38;
    ctx.fillStyle = `rgba(239, 68, 68, ${glowAlpha})`;
    const rSize = car.braking ? 4.4 : 2.6;
    ctx.beginPath();
    ctx.arc(-halfL, -halfW * 0.58, rSize, 0, Math.PI * 2);
    ctx.arc(-halfL, halfW * 0.58, rSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff3b3b';
    ctx.fillRect(-halfL - 0.5, -halfW * 0.72, 2.2, 3.4);
    ctx.fillRect(-halfL - 0.5, halfW * 0.72 - 3.4, 2.2, 3.4);
  }

  ctx.restore();

  // 5. Crisp non-intrusive player chevron indicator above the player car so it reads at thumbnail scale.
  if (car.isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y - 24);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(-5.5, -3);
    ctx.lineTo(5.5, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

export function drawDriftAndSparks(ctx, state) {
  // Persistent tire skid marks on asphalt/gravel.
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < state.skidMarks.length; i += 1) {
    const m = state.skidMarks[i];
    ctx.strokeStyle = `${m.color}${m.alpha.toFixed(2)})`;
    ctx.lineWidth = m.width;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.restore();

  // Dynamic smoke clouds, sparks, dust spray, and finish confetti.
  for (let i = 0; i < state.particles.length; i += 1) {
    const p = state.particles[i];
    const progress = p.life / p.maxLife;
    const alpha = Math.max(0, p.alpha * (1 - progress));

    if (p.kind === 'smoke' || p.kind === 'dust') {
      ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      // Warm orange outer glow streak
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = Math.max(2.6, p.size * 1.2);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.085, p.y - p.vy * 0.085);
      ctx.stroke();
      // White-hot bright inner spark core (reads instantly without sound!)
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(1.2, p.size * 0.55);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.055, p.y - p.vy * 0.055);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot ?? 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      ctx.restore();
    }
  }
}

export function createRaceRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let cachedTrackId = null;
  let backdropCanvas = null;

  function ensureBackdrop(track) {
    if (cachedTrackId !== track.id || !backdropCanvas) {
      backdropCanvas = bakeTrackBackdrop(track);
      cachedTrackId = track.id;
    }
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = canvas.clientWidth || GAME_INFO.worldWidth;
    const cssH = canvas.clientHeight || GAME_INFO.worldHeight;
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  function draw(state, options = {}) {
    ensureBackdrop(state.track);
    resize();

    const w = canvas.width;
    const h = canvas.height;
    const isPortraitTitle = h > w * 1.15 && state.mode === RACE_STATE.TITLE;
    const scale = isPortraitTitle
      ? Math.max(w / GAME_INFO.worldWidth, (h * 0.52) / GAME_INFO.worldHeight)
      : Math.min(w / GAME_INFO.worldWidth, h / GAME_INFO.worldHeight);
    const offsetX = (w - GAME_INFO.worldWidth * scale) * 0.5;
    const offsetY = isPortraitTitle ? 0 : (h - GAME_INFO.worldHeight * scale) * 0.5;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d131d';
    ctx.fillRect(0, 0, w, h);

    // Clip to logical 1280x800 viewport letterbox.
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, GAME_INFO.worldWidth, GAME_INFO.worldHeight);
    ctx.clip();

    // World camera transform (Circuit View = 1.0x full diorama; Chase Cam = 1.48x follow).
    ctx.save();
    const shakeMag = options.reducedMotion ? 0 : state.cameraShake * 5.5;
    const shakeX = shakeMag > 0.1 ? Math.sin(state.raceTime * 67) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? Math.cos(state.raceTime * 53) * shakeMag : 0;
    ctx.translate(GAME_INFO.worldWidth * 0.5 + shakeX, GAME_INFO.worldHeight * 0.5 + shakeY);
    ctx.scale(state.camZoom, state.camZoom);
    ctx.translate(-state.camX, -state.camY);

    // 1. Pre-baked high-detail track & scenery backdrop.
    ctx.drawImage(backdropCanvas, 0, 0);

    // 2. Skid marks & tire smoke / spark particles underneath & around cars.
    drawDriftAndSparks(ctx, state);

    // 3. Draw rivals first, player on top so player silhouette always reads cleanly.
    const sortedForPaint = [...state.cars].sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer));
    for (const car of sortedForPaint) {
      drawCarSilhouette(ctx, car, state.track.isNight);
    }

    // 4. Overhead Start/Finish gantry bridge drawn over passing cars.
    drawStartGantry(ctx, state);

    ctx.restore();

    // 5. Crisp off-road broadcast HUD rendered in screen space (1280x800).
    drawRaceHud(ctx, state, options);

    ctx.restore();
  }

  return { draw, resize };
}
