// Keyboard (WASD / Arrows / Space / C / M / P / R / Enter) and pointer steer-assist
// input handler with IME composition protection.

import { GAME_INFO } from './config.js';

export const INPUT_ACTION = {
  NONE: 0,
  CONFIRM: 1 << 0,
  PAUSE: 1 << 1,
  RESTART: 1 << 2,
  TOGGLE_CAM: 1 << 3,
  TOGGLE_MUTE: 1 << 4,
};

export function createRaceInput(canvas) {
  const keys = new Set();
  let pendingActions = INPUT_ACTION.NONE;

  // Optional mouse/pointer steering when player holds pointer down on the track canvas.
  const pointer = {
    active: false,
    worldX: 0,
    worldY: 0,
  };

  function updatePointerWorld(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scale = Math.min(rect.width / GAME_INFO.worldWidth, rect.height / GAME_INFO.worldHeight);
    const offsetX = (rect.width - GAME_INFO.worldWidth * scale) * 0.5;
    const offsetY = (rect.height - GAME_INFO.worldHeight * scale) * 0.5;
    pointer.worldX = (event.clientX - rect.left - offsetX) / scale;
    pointer.worldY = (event.clientY - rect.top - offsetY) / scale;
  }

  function onKeyDown(event) {
    if (event.isComposing || event.keyCode === 229) return;

    const code = event.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      // Allow Space/Enter to trigger focused buttons naturally; prevent page scroll on canvas.
      if (document.activeElement === canvas || document.activeElement === document.body) {
        event.preventDefault();
      }
    }

    const onInteractiveControl =
      event.target instanceof Element &&
      Boolean(event.target.closest('button, a, input, select, textarea, [role="button"], [role="radio"]'));

    if (!event.repeat) {
      if (code === 'Enter' && !onInteractiveControl) pendingActions |= INPUT_ACTION.CONFIRM;
      if (code === 'KeyP' || code === 'Escape') pendingActions |= INPUT_ACTION.PAUSE;
      if (code === 'KeyR' && !onInteractiveControl) pendingActions |= INPUT_ACTION.RESTART;
      if (code === 'KeyC' && !onInteractiveControl) pendingActions |= INPUT_ACTION.TOGGLE_CAM;
      if (code === 'KeyM' && !onInteractiveControl) pendingActions |= INPUT_ACTION.TOGGLE_MUTE;
    }

    keys.add(code);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onBlur() {
    keys.clear();
    pointer.active = false;
  }

  function onPointerDown(event) {
    if (event.button !== 0) return;
    pointer.active = true;
    updatePointerWorld(event);
  }

  function onPointerMove(event) {
    if (!pointer.active) return;
    updatePointerWorld(event);
  }

  function onPointerUp() {
    pointer.active = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  function readControls(player, state) {
    const up = keys.has('ArrowUp') || keys.has('KeyW');
    const down = keys.has('ArrowDown') || keys.has('KeyS');
    const left = keys.has('ArrowLeft') || keys.has('KeyA');
    const right = keys.has('ArrowRight') || keys.has('KeyD');
    const handbrake = keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight');

    let throttle = up ? 1 : 0;
    let brake = down ? 1 : 0;
    let steer = (right ? 1 : 0) - (left ? 1 : 0);

    // Mouse/pointer driving support: holding pointer on canvas steers smoothly toward cursor.
    if (pointer.active && player && state && throttle === 0 && steer === 0) {
      const worldX = (pointer.worldX - GAME_INFO.worldWidth * 0.5) / state.camZoom + state.camX;
      const worldY = (pointer.worldY - GAME_INFO.worldHeight * 0.5) / state.camZoom + state.camY;
      const dx = worldX - player.x;
      const dy = worldY - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 18) {
        let diff = Math.atan2(dy, dx) - player.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, diff * 1.9));
        throttle = Math.abs(diff) > 1.35 ? 0.35 : 1.0;
        brake = Math.abs(diff) > 1.65 && player.speed > 140 ? 0.5 : 0;
      }
    }

    return { throttle, brake, steer, handbrake };
  }

  function consumeActions() {
    const out = pendingActions;
    pendingActions = INPUT_ACTION.NONE;
    return out;
  }

  function isKeyPressed(code) {
    return keys.has(code);
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  }

  return { readControls, consumeActions, isKeyPressed, destroy };
}
