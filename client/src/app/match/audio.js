let audioContext = null;
let activeNodes = [];

const NOTE_FREQUENCIES = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
};

function getContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioContext) audioContext = new AudioCtx();
  return audioContext;
}

export function unlockAudio() {
  const ctx = getContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

export function stopMelody() {
  for (const node of activeNodes) {
    try {
      node.stop();
    } catch {
      // Le node est déjà arrêté.
    }
  }
  activeNodes = [];
}

export function playMelody(melody) {
  const ctx = getContext();
  if (!ctx || !melody) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  stopMelody();

  const beat = 0.35;
  let time = ctx.currentTime + 0.05;
  for (const note of melody.split(/\s+/)) {
    const frequency = NOTE_FREQUENCIES[note];
    if (!frequency) {
      time += beat;
      continue;
    }
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.25, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + beat * 0.9);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(time);
    oscillator.stop(time + beat);
    activeNodes.push(oscillator);
    time += beat;
  }
}
