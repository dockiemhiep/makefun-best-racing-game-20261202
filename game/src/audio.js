// Pure WebAudio procedural sound synthesizer for Apex Circuit (zero audio files, zero network).
// Generates RPM-tracked engine harmonics, drift tire screech, kerb rumble, scrape sparks,
// 5-light start countdown tones, lap chimes, and checkered finish fanfare.

export function createRaceAudio() {
  let ctx = null;
  let masterGain = null;
  let engineOscA = null;
  let engineOscB = null;
  let engineGain = null;
  let engineFilter = null;
  let skidGain = null;
  let skidFilter = null;
  let rumbleGain = null;
  let rumbleOsc = null;
  let muted = false;
  let initialized = false;

  function ensureStarted() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.24;
      masterGain.connect(ctx.destination);

      // Dual-oscillator harmonic engine note fed through a warm lowpass filter.
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 340;
      engineFilter.Q.value = 2.2;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      engineOscA = ctx.createOscillator();
      engineOscA.type = 'sawtooth';
      engineOscA.frequency.value = 72;

      engineOscB = ctx.createOscillator();
      engineOscB.type = 'triangle';
      engineOscB.frequency.value = 144;

      engineOscA.connect(engineFilter);
      engineOscB.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);

      engineOscA.start();
      engineOscB.start();

      // Deterministic filtered noise buffer for drift tire screech.
      const bufferLen = ctx.sampleRate;
      const noiseBuffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let s = 1337;
      for (let i = 0; i < bufferLen; i += 1) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        data[i] = (s / 2147483648) - 1;
      }

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      noiseSrc.loop = true;

      skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1350;
      skidFilter.Q.value = 4.5;

      skidGain = ctx.createGain();
      skidGain.gain.value = 0.0001;

      noiseSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(masterGain);
      noiseSrc.start();

      // Low-frequency kerb rumble pulse.
      rumbleOsc = ctx.createOscillator();
      rumbleOsc.type = 'square';
      rumbleOsc.frequency.value = 34;
      rumbleGain = ctx.createGain();
      rumbleGain.gain.value = 0.0001;
      rumbleOsc.connect(rumbleGain);
      rumbleGain.connect(masterGain);
      rumbleOsc.start();

      initialized = true;
    } catch {
      initialized = false;
    }
  }

  function updateEngineSynth(player, isActiveRace) {
    if (!initialized || !ctx || !player) return;
    const now = ctx.currentTime;

    if (!isActiveRace || muted) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      skidGain.gain.setTargetAtTime(0.0001, now, 0.04);
      rumbleGain.gain.setTargetAtTime(0.0001, now, 0.04);
      return;
    }

    const baseHz = player.spec.engineBaseHz;
    const peakHz = player.spec.enginePeakHz;
    const pitch = baseHz + (peakHz - baseHz) * Math.min(1.08, Math.max(0, player.rpm));
    engineOscA.frequency.setTargetAtTime(pitch, now, 0.03);
    engineOscB.frequency.setTargetAtTime(pitch * 1.99, now, 0.03);
    engineFilter.frequency.setTargetAtTime(280 + player.rpm * 920 + player.throttle * 260, now, 0.04);
    engineGain.gain.setTargetAtTime(0.11 + player.throttle * 0.09 + player.rpm * 0.05, now, 0.04);

    // Tire screech proportional to drift slip angle.
    const skidLevel = player.drifting
      ? Math.min(0.24, Math.abs(player.slipAngle) * 0.38 * Math.min(1, player.speed / 190))
      : 0.0001;
    skidGain.gain.setTargetAtTime(skidLevel, now, 0.035);
    skidFilter.frequency.setTargetAtTime(1150 + player.speed * 1.8, now, 0.05);

    // Kerb vibration rumble.
    const rumbleLevel = player.kerbRumble > 0.05 ? player.kerbRumble * 0.09 : 0.0001;
    rumbleGain.gain.setTargetAtTime(rumbleLevel, now, 0.025);
  }

  function playTone(freq, duration, type = 'triangle', volume = 0.22, delay = 0) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playCountdownBeep(isGo = false) {
    ensureStarted();
    if (isGo) {
      playTone(880, 0.28, 'triangle', 0.32, 0);
      playTone(1320, 0.34, 'sine', 0.24, 0.04);
    } else {
      playTone(440, 0.14, 'triangle', 0.22, 0);
    }
  }

  function playLapChime(isFinalLap = false) {
    if (isFinalLap) {
      playTone(659.25, 0.12, 'triangle', 0.25, 0);
      playTone(880, 0.14, 'triangle', 0.26, 0.1);
      playTone(1046.5, 0.24, 'triangle', 0.28, 0.2);
    } else {
      playTone(587.33, 0.12, 'triangle', 0.22, 0);
      playTone(880, 0.2, 'triangle', 0.24, 0.09);
    }
  }

  function playScrapeBurst(intensity = 0.5) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190 + intensity * 120, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.12);
    gain.gain.setValueAtTime(Math.min(0.24, 0.08 + intensity * 0.16), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  function playFinishFanfare() {
    playTone(523.25, 0.14, 'triangle', 0.26, 0);
    playTone(659.25, 0.14, 'triangle', 0.26, 0.11);
    playTone(783.99, 0.14, 'triangle', 0.28, 0.22);
    playTone(1046.5, 0.42, 'triangle', 0.32, 0.33);
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.24, ctx.currentTime, 0.03);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return {
    ensureStarted,
    updateEngineSynth,
    playCountdownBeep,
    playLapChime,
    playScrapeBurst,
    playFinishFanfare,
    setMuted,
    isMuted,
  };
}
