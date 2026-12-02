// Motorsport broadcast HUD designed strictly off the asphalt road:
// symmetric top telemetry plates, tabular lap & position counters, digital km/h + 14-segment
// RPM shift bar, live standings ticker, opaque chase-cam minimap, 5-light start banner,
// and opaque infield podium finish card.

import { CAMERA_MODE, GAME_INFO, HUD_PALETTE, RACE_STATE, SPEED_TO_KMH } from './config.js';

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00.00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function ordinalPlace(place) {
  if (place === 1) return '1ST';
  if (place === 2) return '2ND';
  if (place === 3) return '3RD';
  return `${place}TH`;
}

function drawPlate(ctx, x, y, w, h, alpha = 0.9) {
  ctx.save();
  ctx.fillStyle = `rgba(11, 16, 25, ${alpha})`;
  ctx.strokeStyle = 'rgba(226, 234, 245, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawSpeedometer(ctx, player, trackName) {
  const x = 964;
  const y = 16;
  const w = 300;
  const h = 72;
  drawPlate(ctx, x, y, w, h, 0.9);

  const kmh = Math.round(player.speed * SPEED_TO_KMH);

  ctx.save();
  // Gear badge
  ctx.fillStyle = 'rgba(200, 30, 45, 0.24)';
  ctx.strokeStyle = '#f87171';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 12, 34, 34, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(player.forwardSpeed < -5 ? 'R' : `${player.gear}`, x + 29, y + 29);

  // Digital km/h speed readout
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = HUD_PALETTE.textPrimary;
  ctx.font = '800 32px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(String(kmh).padStart(3, ' '), x + 148, y + 41);

  ctx.textAlign = 'left';
  ctx.fillStyle = HUD_PALETTE.textSecondary;
  ctx.font = '700 12px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('km/h', x + 154, y + 40);

  // Circuit + high-contrast car class name
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(trackName.toUpperCase(), x + w - 12, y + 25);

  ctx.fillStyle = player.spec.hudTextColor ?? '#f6f8fb';
  ctx.font = '800 11px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(player.spec.name.toUpperCase(), x + w - 12, y + 41);

  // 14-segment motorsport RPM shift light bar
  const segCount = 14;
  const barX = x + 12;
  const barY = y + 54;
  const barW = w - 24;
  const gap = 3;
  const segW = (barW - gap * (segCount - 1)) / segCount;
  const lit = Math.round(player.rpm * segCount);

  for (let i = 0; i < segCount; i += 1) {
    const active = i < lit;
    let color = 'rgba(148, 163, 184, 0.2)';
    if (active) {
      if (i < 8) color = HUD_PALETTE.accentGreen;
      else if (i < 11) color = HUD_PALETTE.accentAmber;
      else color = HUD_PALETTE.accentRed;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(barX + i * (segW + gap), barY, segW, 8, 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawLapAndTimingPlate(ctx, state) {
  const player = state.player;
  const x = 16;
  const y = 16;
  const w = 304;
  const h = 72;
  drawPlate(ctx, x, y, w, h, 0.9);

  ctx.save();
  // Matching 26px tabular numerals for LAP and POS
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', x + 16, y + 24);

  ctx.fillStyle = HUD_PALETTE.textPrimary;
  ctx.font = '800 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  const shownLap = Math.min(GAME_INFO.laps, player.lap);
  ctx.fillText(`${shownLap}/${GAME_INFO.laps}`, x + 16, y + 54);

  ctx.fillStyle = 'rgba(226, 234, 245, 0.22)';
  ctx.fillRect(x + 92, y + 14, 1, h - 28);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('POS', x + 104, y + 24);

  const posColor =
    player.place === 1
      ? HUD_PALETTE.accentGold
      : player.place === 2
        ? '#f1f5f9'
        : player.place === 3
          ? '#fb923c'
          : HUD_PALETTE.textPrimary;
  ctx.fillStyle = posColor;
  ctx.font = '800 26px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`${player.place}/4`, x + 104, y + 54);

  ctx.fillStyle = 'rgba(226, 234, 245, 0.22)';
  ctx.fillRect(x + 170, y + 14, 1, h - 28);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10.5px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('TIME', x + 182, y + 23);
  ctx.fillStyle = HUD_PALETTE.textPrimary;
  ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(formatRaceTime(state.raceTime), x + 182, y + 39);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10.5px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('BEST', x + 182, y + 55);
  const hasBest = Number.isFinite(player.bestLap);
  ctx.fillStyle = hasBest ? '#fcd34d' : '#94a3b8';
  ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(hasBest ? formatRaceTime(player.bestLap) : 'LAP 1', x + 220, y + 55);
  ctx.restore();
}

export function drawStartLightsBanner(ctx, state) {
  const isCountdown = state.mode === RACE_STATE.COUNTDOWN;
  const isGo = state.goBannerTimer > 0;
  const isFinalLap = state.lapFlashTimer > 0 && state.lapFlashText === 'FINAL LAP!';

  if (!isCountdown && !isGo && !isFinalLap) return;

  const w = 284;
  const h = 48;
  const x = (GAME_INFO.worldWidth - w) * 0.5;
  const y = 16;
  drawPlate(ctx, x, y, w, h, 0.92);

  ctx.save();
  if (isCountdown || isGo) {
    const startX = x + 24;
    const spacing = 22;
    for (let i = 0; i < 5; i += 1) {
      const cx = startX + i * spacing;
      const cy = y + h * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 7.2, 0, Math.PI * 2);
      if (isGo) {
        ctx.fillStyle = HUD_PALETTE.accentGreen;
      } else if (i < state.countdownLights) {
        ctx.fillStyle = '#ef4444';
      } else {
        ctx.fillStyle = '#273244';
      }
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '800 15px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = isGo ? '#4ade80' : HUD_PALETTE.textPrimary;
    const countNum = Math.max(1, Math.ceil(state.countdownLeft));
    ctx.fillText(isGo ? 'GO! LAUNCH!' : `READY ${countNum}`, x + w - 16, y + h * 0.5 + 1);
  } else if (isFinalLap) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 17px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = HUD_PALETTE.accentGold;
    ctx.fillText('FINAL LAP!', x + w * 0.5, y + h * 0.5 + 1);
  }
  ctx.restore();
}

export function drawStandingsTicker(ctx, state) {
  if (state.mode === RACE_STATE.FINISHED) return;

  const x = 16;
  const y = 748;
  const w = 340;
  const h = 36;
  drawPlate(ctx, x, y, w, h, 0.9);

  ctx.save();
  const slotW = (w - 16) / state.standings.length;
  for (let i = 0; i < state.standings.length; i += 1) {
    const car = state.standings[i];
    const sx = x + 10 + i * slotW;
    ctx.fillStyle = car.spec.primaryColor;
    ctx.beginPath();
    ctx.roundRect(sx, y + 10, 6, 16, 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = car.isPlayer ? '800 12px ui-sans-serif, system-ui, sans-serif' : '600 12px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = car.isPlayer ? HUD_PALETTE.accentGold : HUD_PALETTE.textPrimary;
    ctx.fillText(`${i + 1} ${car.label}`, sx + 10, y + 18.5);
  }
  ctx.restore();

  // Dynamic Drift / Slipstream telemetry pill beside ticker (uniform 36px height).
  const p = state.player;
  if (p.drifting || p.slipstream > 0.2) {
    const badgeX = x + w + 8;
    const badgeW = 84;
    drawPlate(ctx, badgeX, y, badgeW, h, 0.9);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 12px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = p.drifting ? '#fcd34d' : '#7dd3fc';
    ctx.fillText(p.drifting ? 'DRIFT' : 'DRAFT', badgeX + badgeW * 0.5, y + 18.5);
    ctx.restore();
  }
}

export function drawMinimap(ctx, state) {
  if (state.cameraMode !== CAMERA_MODE.CHASE) return;

  const boxW = 184;
  const boxH = 116;
  const boxX = 16;
  const boxY = 620;
  drawPlate(ctx, boxX, boxY, boxW, boxH, 0.95);

  const scaleX = (boxW - 22) / GAME_INFO.worldWidth;
  const scaleY = (boxH - 22) / GAME_INFO.worldHeight;
  const s = Math.min(scaleX, scaleY);
  const ox = boxX + (boxW - GAME_INFO.worldWidth * s) * 0.5;
  const oy = boxY + (boxH - GAME_INFO.worldHeight * s) * 0.5;

  ctx.save();
  ctx.beginPath();
  const pts = state.track.points;
  for (let i = 0; i < pts.length; i += 3) {
    const px = ox + pts[i].x * s;
    const py = oy + pts[i].y * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  // Finish line marker on minimap
  const sf = pts[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + sf.x * s - 2.5, oy + sf.y * s - 4.5, 5, 9);

  // Cars on minimap
  for (const car of state.cars) {
    ctx.fillStyle = car.isPlayer ? '#facc15' : car.spec.primaryColor;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 4.4 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawFinishSummary(ctx, state) {
  if (state.mode !== RACE_STATE.FINISHED) return;

  const box = state.track.infieldFinishBox;
  const x = box.x;
  const y = box.y;
  const w = box.width;
  const h = box.height;
  const player = state.player;

  ctx.save();
  // Opaque infield podium card (zero background lagoon bleed-through, zero road overlap).
  ctx.fillStyle = 'rgba(11, 16, 25, 0.98)';
  ctx.strokeStyle = 'rgba(226, 234, 245, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();

  // Checkered victory header ribbon
  const ribbonH = 10;
  const sq = 10;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, ribbonH, [8, 8, 0, 0]);
  ctx.clip();
  for (let cx = 0; cx < w; cx += sq) {
    ctx.fillStyle = Math.floor(cx / sq) % 2 === 0 ? '#f8fafc' : '#0f172a';
    ctx.fillRect(x + cx, y, sq, ribbonH);
  }
  ctx.restore();

  // Title & Result
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 11px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('CHECKERED FLAG — RACE COMPLETE', x + 16, y + 32);

  ctx.fillStyle = player.place === 1 ? HUD_PALETTE.accentGold : HUD_PALETTE.textPrimary;
  ctx.font = '800 28px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText(`${ordinalPlace(player.place)} PLACE`, x + 16, y + 63);

  // Total Time & Best Lap
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 10.5px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('TOTAL TIME', x + w - 16, y + 32);
  ctx.fillStyle = HUD_PALETTE.textPrimary;
  ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(formatRaceTime(player.finishTime), x + w - 16, y + 54);

  ctx.fillStyle = '#fcd34d';
  ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`BEST LAP ${formatRaceTime(player.bestLap)}`, x + w - 16, y + 72);

  // Evenly distributed 3-column lap splits row
  const splitY = y + 84;
  const splitW = w - 32;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.roundRect(x + 16, splitY, splitW, 30, 6);
  ctx.fill();

  const colW = splitW / GAME_INFO.laps;
  for (let i = 0; i < GAME_INFO.laps; i += 1) {
    const centerX = x + 16 + colW * (i + 0.5);
    const t = player.lapTimes[i];
    ctx.textAlign = 'center';
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = t === player.bestLap ? '#fcd34d' : HUD_PALETTE.textPrimary;
    ctx.fillText(`L${i + 1}  ${formatRaceTime(t)}`, centerX, splitY + 19);
  }

  // Standings classification table
  const leaderTime = state.standings[0].finished ? state.standings[0].finishTime : state.raceTime;
  const leaderProg = state.standings[0].totalProgress;
  let rowY = y + 134;

  for (let i = 0; i < state.standings.length; i += 1) {
    const car = state.standings[i];
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
      ctx.beginPath();
      ctx.roundRect(x + 16, rowY - 14, w - 32, 22, 4);
      ctx.fill();
    }

    ctx.fillStyle = car.spec.primaryColor;
    ctx.fillRect(x + 22, rowY - 9, 5, 12);

    ctx.textAlign = 'left';
    ctx.font = car.isPlayer ? '800 12.5px ui-sans-serif, system-ui, sans-serif' : '600 12.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillStyle = car.isPlayer ? HUD_PALETTE.accentGold : HUD_PALETTE.textPrimary;
    ctx.fillText(`${i + 1}. ${car.label}`, x + 34, rowY + 1);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 11.5px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(car.spec.name, x + 132, rowY + 1);

    ctx.textAlign = 'right';
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    let gapLabel = 'WINNER';
    if (i > 0) {
      if (car.finished) {
        gapLabel = `+${Math.max(0.01, car.finishTime - leaderTime).toFixed(2)}s`;
      } else {
        const distGap = Math.max(8, leaderProg - car.totalProgress);
        const estSec = distGap / Math.max(180, car.speed || 260);
        gapLabel = `+${estSec.toFixed(2)}s`;
      }
    }
    ctx.fillStyle = i === 0 ? '#4ade80' : '#cbd5e1';
    ctx.fillText(gapLabel, x + w - 22, rowY + 1);
    rowY += 25;
  }

  // Footer prompt
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 11.5px ui-sans-serif, system-ui, sans-serif';
  ctx.fillText('Press R or Enter to Race Again', x + w * 0.5, y + h - 10);
  ctx.restore();
}

export function drawRaceHud(ctx, state) {
  if (!state.player) return;

  // Hide live racing telemetry during the Title Paddock setup screen to avoid contradictory zeros.
  if (state.mode === RACE_STATE.TITLE) return;

  drawLapAndTimingPlate(ctx, state);
  drawSpeedometer(ctx, state.player, state.track.name);
  drawStartLightsBanner(ctx, state);
  drawStandingsTicker(ctx, state);
  drawMinimap(ctx, state);
  drawFinishSummary(ctx, state);
}
