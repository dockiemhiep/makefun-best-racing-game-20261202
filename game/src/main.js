// Apex Circuit boot, fixed-timestep 60 Hz race loop, accessible paddock controls,
// modal inert containment, live announcements, and deterministic screenshot mode.

import { createRaceAudio } from './audio.js';
import { CAR_CLASSES } from './cars.js';
import { CAMERA_MODE, GAME_INFO, RACE_STATE, STORAGE_KEYS } from './config.js';
import { formatRaceTime } from './hud.js';
import { INPUT_ACTION, createRaceInput } from './input.js';
import { RACE_EVENT, createRaceWorld } from './race.js';
import { createRaceRenderer } from './render.js';
import { stageRaceShot } from './shots.js';
import { TRACK_DEFINITIONS } from './tracks.js';

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : GAME_INFO.defaultSeed;

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const paddockOverlay = document.getElementById('paddock-overlay');
const finishOverlay = document.getElementById('finish-overlay');
const finishSrSummary = document.getElementById('finish-sr-summary');
const pauseOverlay = document.getElementById('pause-overlay');
const utilityBar = document.getElementById('utility-bar');
const trackOptionsEl = document.getElementById('track-options');
const carOptionsEl = document.getElementById('car-options');
const bestRecordEl = document.getElementById('best-record');

const btnStart = document.getElementById('btn-start');
const btnRaceAgain = document.getElementById('btn-race-again');
const btnOpenPaddock = document.getElementById('btn-open-paddock');
const btnResume = document.getElementById('btn-resume');
const btnPauseClose = document.getElementById('btn-pause-close');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseMenu = document.getElementById('btn-pause-menu');
const btnCamera = document.getElementById('btn-camera');
const btnAudio = document.getElementById('btn-audio');
const btnPause = document.getElementById('btn-pause');
const btnRestart = document.getElementById('btn-restart');
const iconAudioOn = document.getElementById('icon-audio-on');
const iconAudioOff = document.getElementById('icon-audio-off');

const renderer = createRaceRenderer(canvas);
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

function readBestRaceTime(trackId) {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEYS.bestPrefix}${trackId}`);
    const parsed = Number.parseFloat(raw ?? '');
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveBestRaceTime(trackId, seconds) {
  try {
    const existing = readBestRaceTime(trackId);
    if (existing === null || seconds < existing) {
      window.localStorage.setItem(`${STORAGE_KEYS.bestPrefix}${trackId}`, seconds.toFixed(3));
      return true;
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
  return false;
}

function runScreenshotMode(name) {
  paddockOverlay.hidden = true;
  finishOverlay.hidden = true;
  pauseOverlay.hidden = true;
  utilityBar.hidden = true;

  const staged = stageRaceShot(name, seed);
  let frames = 0;

  function renderFrame() {
    renderer.draw(staged.world.state, staged.options);
    frames += 1;
    if (frames < 2) {
      requestAnimationFrame(renderFrame);
    } else {
      window.__shotReady = true;
      window.__shotInfo = {
        shot: name,
        track: staged.world.state.track.id,
        car: staged.world.state.player.spec.id,
        lap: staged.world.state.player.lap,
        place: staged.world.state.player.place,
        mode: staged.world.state.mode,
        cameraMode: staged.world.state.cameraMode,
      };
    }
  }

  requestAnimationFrame(renderFrame);
}

function runInteractiveGame() {
  const world = createRaceWorld({ trackId: 'solstice', carId: 'apex-v8', seed });
  const input = createRaceInput(canvas);
  const audio = createRaceAudio();

  let accumulator = 0;
  let lastTimestamp = performance.now();
  let lastAnnouncedState = '';
  let pauseReturnFocus = null;

  function announce(message) {
    if (!statusEl || message === lastAnnouncedState) return;
    statusEl.textContent = message;
    lastAnnouncedState = message;
  }

  function updateBestRecordDisplay() {
    const best = readBestRaceTime(world.state.selectedTrackId);
    if (best !== null) {
      bestRecordEl.textContent = `Track Record: ${formatRaceTime(best)}`;
      bestRecordEl.classList.add('has-record');
    } else {
      bestRecordEl.textContent = 'No track record yet';
      bestRecordEl.classList.remove('has-record');
    }
  }

  function syncOverlays() {
    const mode = world.state.mode;
    const isPaused = mode === RACE_STATE.PAUSED;
    paddockOverlay.hidden = mode !== RACE_STATE.TITLE;
    finishOverlay.hidden = mode !== RACE_STATE.FINISHED;
    pauseOverlay.hidden = !isPaused;
    utilityBar.hidden = mode === RACE_STATE.TITLE;
    btnPause.hidden = mode !== RACE_STATE.RACING && mode !== RACE_STATE.COUNTDOWN;

    // Contain keyboard & screen-reader focus inside the pause modal while open.
    canvas.inert = isPaused;
    utilityBar.inert = isPaused;
  }

  function createStatLine(label, value) {
    const line = document.createElement('span');
    line.className = 'car-stat-line';
    const lbl = document.createElement('span');
    lbl.textContent = label;
    const trackEl = document.createElement('span');
    trackEl.className = 'car-stat-track';
    const fillEl = document.createElement('span');
    fillEl.className = 'car-stat-fill';
    fillEl.style.width = `${value}%`;
    trackEl.append(fillEl);
    line.append(lbl, trackEl);
    return line;
  }

  function buildSelectorButtons() {
    trackOptionsEl.replaceChildren();
    for (const track of TRACK_DEFINITIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.setAttribute('role', 'radio');
      btn.dataset.trackId = track.id;
      btn.setAttribute('aria-checked', String(world.state.selectedTrackId === track.id));

      const nameSpan = document.createElement('span');
      nameSpan.className = 'option-name';
      nameSpan.textContent = track.name;
      const metaSpan = document.createElement('span');
      metaSpan.className = 'option-meta';
      metaSpan.textContent = track.tag;
      btn.append(nameSpan, metaSpan);

      btn.addEventListener('click', () => {
        world.selectTrack(track.id);
        world.enterTitle(seed);
        updateSelectorCheckedState();
        updateBestRecordDisplay();
        announce(`Selected circuit ${track.name}.`);
      });
      trackOptionsEl.append(btn);
    }

    carOptionsEl.replaceChildren();
    for (const car of CAR_CLASSES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.setAttribute('role', 'radio');
      btn.dataset.carId = car.id;
      btn.setAttribute('aria-checked', String(world.state.selectedCarId === car.id));

      const topRow = document.createElement('span');
      topRow.className = 'option-top';
      const swatch = document.createElement('span');
      swatch.className = 'car-swatch';
      swatch.style.background = car.primaryColor;
      const nameSpan = document.createElement('span');
      nameSpan.className = 'option-name';
      nameSpan.textContent = car.name;
      topRow.append(swatch, nameSpan);

      const metaSpan = document.createElement('span');
      metaSpan.className = 'option-meta';
      metaSpan.textContent = car.category;

      const statRow = document.createElement('span');
      statRow.className = 'car-stat-row';
      statRow.append(createStatLine('SPD', car.stats.speed), createStatLine('GRP', car.stats.grip));

      btn.append(topRow, metaSpan, statRow);

      btn.addEventListener('click', () => {
        world.selectCar(car.id);
        world.enterTitle(seed);
        updateSelectorCheckedState();
        announce(`Selected car ${car.name}, ${car.category}.`);
      });
      carOptionsEl.append(btn);
    }
  }

  function updateSelectorCheckedState() {
    for (const btn of trackOptionsEl.querySelectorAll('button')) {
      btn.setAttribute('aria-checked', String(btn.dataset.trackId === world.state.selectedTrackId));
    }
    for (const btn of carOptionsEl.querySelectorAll('button')) {
      btn.setAttribute('aria-checked', String(btn.dataset.carId === world.state.selectedCarId));
    }
  }

  function syncAudioIcon() {
    const on = !audio.isMuted();
    btnAudio.setAttribute('aria-pressed', String(on));
    iconAudioOn.hidden = !on;
    iconAudioOff.hidden = on;
  }

  function syncCameraButton() {
    const isChase = world.state.cameraMode === CAMERA_MODE.CHASE;
    btnCamera.setAttribute('aria-pressed', String(isChase));
    btnCamera.setAttribute('aria-label', isChase ? 'Switch to full circuit view (C)' : 'Switch to chase camera (C)');
  }

  function beginRace() {
    audio.ensureStarted();
    world.startRace(seed);
    accumulator = 0;
    finishSrSummary.textContent = '';
    syncOverlays();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    audio.playCountdownBeep(false);
    announce(`Starting 3-lap race on ${world.state.track.name} in ${world.state.player.spec.name}.`);
  }

  function openPaddock() {
    world.enterTitle(seed);
    accumulator = 0;
    syncOverlays();
    updateBestRecordDisplay();
    btnStart.focus({ preventScroll: true });
    announce('Paddock open. Choose a circuit and car, then start race.');
  }

  function togglePause() {
    if (world.state.mode === RACE_STATE.PAUSED) {
      world.setPaused(false);
      syncOverlays();
      if (pauseReturnFocus instanceof HTMLElement && !pauseReturnFocus.hidden) {
        pauseReturnFocus.focus({ preventScroll: true });
      }
      pauseReturnFocus = null;
      announce('Race resumed.');
    } else if (world.state.mode === RACE_STATE.RACING || world.state.mode === RACE_STATE.COUNTDOWN) {
      pauseReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      world.setPaused(true);
      syncOverlays();
      btnResume.focus({ preventScroll: true });
      announce('Race paused.');
    }
  }

  function handleToggleCamera() {
    const cam = world.toggleCamera();
    syncCameraButton();
    announce(cam === CAMERA_MODE.CHASE ? 'Chase camera enabled.' : 'Full circuit view enabled.');
  }

  function handleToggleAudio() {
    audio.ensureStarted();
    const muted = audio.setMuted(!audio.isMuted());
    syncAudioIcon();
    announce(muted ? 'Audio muted.' : 'Audio enabled.');
  }

  btnStart.addEventListener('click', beginRace);
  btnRaceAgain.addEventListener('click', beginRace);
  btnOpenPaddock.addEventListener('click', openPaddock);
  btnResume.addEventListener('click', togglePause);
  btnPauseClose.addEventListener('click', togglePause);
  btnPauseRestart.addEventListener('click', beginRace);
  btnPauseMenu.addEventListener('click', openPaddock);
  btnCamera.addEventListener('click', handleToggleCamera);
  btnAudio.addEventListener('click', handleToggleAudio);
  btnPause.addEventListener('click', togglePause);
  btnRestart.addEventListener('click', beginRace);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (world.state.mode === RACE_STATE.RACING || world.state.mode === RACE_STATE.COUNTDOWN)) {
      world.setPaused(true);
      syncOverlays();
      audio.updateEngineSynth(world.state.player, false);
    }
  });

  function handleInputActions() {
    const actions = input.consumeActions();
    if (actions & INPUT_ACTION.TOGGLE_CAM) handleToggleCamera();
    if (actions & INPUT_ACTION.TOGGLE_MUTE) handleToggleAudio();
    if (actions & INPUT_ACTION.RESTART && world.state.mode !== RACE_STATE.TITLE) beginRace();
    if (actions & INPUT_ACTION.PAUSE) {
      if (
        world.state.mode === RACE_STATE.RACING ||
        world.state.mode === RACE_STATE.COUNTDOWN ||
        world.state.mode === RACE_STATE.PAUSED
      ) {
        togglePause();
      }
    }
    if (actions & INPUT_ACTION.CONFIRM) {
      if (world.state.mode === RACE_STATE.TITLE || world.state.mode === RACE_STATE.FINISHED) {
        beginRace();
      } else if (world.state.mode === RACE_STATE.PAUSED) {
        togglePause();
      }
    }
  }

  function dispatchEvents(events) {
    if (!events) return;
    if (events & RACE_EVENT.LIGHT_TICK) {
      audio.playCountdownBeep(false);
    }
    if (events & RACE_EVENT.GO_SIGNAL) {
      audio.playCountdownBeep(true);
      announce('Lights out! Go!');
    }
    if (events & RACE_EVENT.LAP_COMPLETE) {
      audio.playLapChime(false);
      announce(`Lap ${world.state.player.lap} of ${GAME_INFO.laps}.`);
    }
    if (events & RACE_EVENT.FINAL_LAP) {
      audio.playLapChime(true);
      announce(`Final lap! Lap ${GAME_INFO.laps} of ${GAME_INFO.laps}.`);
    }
    if (events & (RACE_EVENT.SCRAPE | RACE_EVENT.CAR_BUMP)) {
      audio.playScrapeBurst(world.state.lastScrapeIntensity);
    }
    if (events & RACE_EVENT.RACE_FINISH) {
      audio.playFinishFanfare();
      saveBestRaceTime(world.state.selectedTrackId, world.state.player.finishTime);
      updateBestRecordDisplay();
      syncOverlays();
      const p = world.state.player;
      const splits = p.lapTimes.map((t, i) => `Lap ${i + 1} ${formatRaceTime(t)}`).join(', ');
      const order = world.state.standings.map((c, i) => `${i + 1}. ${c.label} (${c.spec.name})`).join(', ');
      finishSrSummary.textContent = `Race complete. Finished ${p.place} of 4 in ${formatRaceTime(p.finishTime)}. Best lap ${formatRaceTime(p.bestLap)}. Splits: ${splits}. Standings: ${order}.`;
      announce(`Race complete! Finished position ${p.place} of 4 in ${formatRaceTime(p.finishTime)}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min((now - lastTimestamp) / 1000, GAME_INFO.maxFrameDelta);
    lastTimestamp = now;

    handleInputActions();

    if (world.state.mode !== RACE_STATE.PAUSED) {
      accumulator += delta;
      while (accumulator >= GAME_INFO.fixedStep) {
        const controls = input.readControls(world.state.player, world.state);
        const events = world.step(GAME_INFO.fixedStep, controls);
        dispatchEvents(events);
        accumulator -= GAME_INFO.fixedStep;
      }
    } else {
      accumulator = 0;
    }

    const activeAudio =
      world.state.mode === RACE_STATE.RACING || world.state.mode === RACE_STATE.COUNTDOWN;
    audio.updateEngineSynth(world.state.player, activeAudio);

    renderer.draw(world.state, {
      reducedMotion: reducedMotionQuery.matches,
    });
  }

  // Expose lightweight read-only state snapshot for automated QA verification.
  window.__apexDebug = {
    getState: () => ({
      mode: world.state.mode,
      track: world.state.selectedTrackId,
      car: world.state.selectedCarId,
      lap: world.state.player.lap,
      place: world.state.player.place,
      speedKmh: Math.round(world.state.player.speed * 0.614),
      raceTime: Number(world.state.raceTime.toFixed(2)),
      finished: world.state.player.finished,
      cameraMode: world.state.cameraMode,
    }),
  };

  world.enterTitle(seed);
  buildSelectorButtons();
  updateBestRecordDisplay();
  syncAudioIcon();
  syncCameraButton();
  syncOverlays();
  announce('Apex Circuit loaded. Choose a circuit and car, then press Start Race.');
  requestAnimationFrame(frame);
}

if (shotParam) {
  runScreenshotMode(shotParam);
} else {
  runInteractiveGame();
}
