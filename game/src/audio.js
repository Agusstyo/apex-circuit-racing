// Synthesized sound: engine hum, tyre skid, countdown beeps and collision
// thuds from WebAudio oscillators and noise. No audio files are loaded,
// and every call is guarded so a silent browser never breaks the race.

export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let skidGain = null;
  let started = false;
  let muted = false;

  function ensureContext() {
    if (context) return true;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      context = new AudioCtor();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();

      const noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const band = context.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      skidGain = context.createGain();
      skidGain.gain.value = 0;
      noise.connect(band);
      band.connect(skidGain);
      skidGain.connect(context.destination);
      noise.start();
      started = true;
      return true;
    } catch (err) {
      context = null;
      return false;
    }
  }

  function beep(frequency, seconds, volume) {
    if (muted) return;
    if (!ensureContext()) return;
    try {
      if (context.state === 'suspended') context.resume();
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'square';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(volume || 0.08, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + seconds);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + seconds);
    } catch (err) {
      // Sound is decoration; a failure here must never stop the game.
    }
  }

  return {
    unlock() {
      ensureContext();
      if (context && context.state === 'suspended') {
        try { context.resume(); } catch (err) { /* stay silent */ }
      }
    },
    updateEngine(speedRatio, drifting, racing) {
      if (!started || !context) return;
      try {
        const targetFreq = 52 + Math.abs(speedRatio) * 165;
        engineOsc.frequency.setTargetAtTime(targetFreq, context.currentTime, 0.05);
        engineGain.gain.setTargetAtTime(racing && !muted ? 0.045 : 0, context.currentTime, 0.08);
        skidGain.gain.setTargetAtTime(drifting && !muted ? 0.05 : 0, context.currentTime, 0.04);
      } catch (err) {
        // Ignore audio graph errors.
      }
    },
    toggleMuted() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    lapChime(finalLap) {
      beep(finalLap ? 740 : 620, 0.12, 0.07);
      setTimeout(() => beep(finalLap ? 990 : 740, 0.16, 0.07), 110);
    },
    countdownBeep(final) {
      beep(final ? 880 : 440, final ? 0.42 : 0.16, 0.09);
    },
    thud() {
      beep(90, 0.12, 0.12);
    },
    fanfare() {
      beep(660, 0.14, 0.08);
      setTimeout(() => beep(880, 0.2, 0.08), 130);
      setTimeout(() => beep(990, 0.3, 0.08), 280);
    },
  };
}
