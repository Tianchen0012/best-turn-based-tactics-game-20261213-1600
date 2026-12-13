// Emberfall Tactics — generated sound effects (WebAudio, no audio files).

let ctx = null;
let muted = false;
let unlocked = false; // browsers only allow audio after a real user gesture

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

// Call from the first pointer/key handler: creates the context inside the
// gesture so no autoplay warning is logged and sounds play from then on.
export function unlockAudio() {
  unlocked = true;
  audio();
}

function audio() {
  if (!unlocked) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// One oscillator blip with a pitch glide and a soft decay envelope.
function tone(freqFrom, freqTo, seconds, type = 'sine', volume = 0.16, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

// Filtered noise burst for impacts and whooshes.
function noise(seconds, filterFreq, volume = 0.2, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.max(1, ac.sampleRate * seconds), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 880, 0.09, 'triangle', 0.1); },
  moveStep() { noise(0.05, 500, 0.05); },
  confirm() { tone(523, 784, 0.12, 'triangle', 0.12); },
  cancel() { tone(392, 262, 0.12, 'triangle', 0.1); },
  swing() { noise(0.16, 1800, 0.14); },
  hit() { noise(0.18, 300, 0.28); tone(160, 60, 0.2, 'square', 0.12); },
  crit() { noise(0.25, 900, 0.3); tone(880, 1760, 0.22, 'sawtooth', 0.1); tone(160, 50, 0.3, 'square', 0.16); },
  miss() { noise(0.22, 2600, 0.1); tone(900, 1400, 0.16, 'sine', 0.05); },
  heal() { tone(523, 523, 0.14, 'sine', 0.12); tone(659, 659, 0.14, 'sine', 0.12, 0.1); tone(784, 1046, 0.24, 'sine', 0.12, 0.2); },
  death() { tone(330, 55, 0.55, 'sawtooth', 0.14); noise(0.4, 220, 0.16); },
  phasePlayer() { tone(440, 440, 0.12, 'triangle', 0.14); tone(659, 659, 0.18, 'triangle', 0.14, 0.11); },
  phaseEnemy() { tone(233, 233, 0.16, 'sawtooth', 0.1); tone(175, 175, 0.26, 'sawtooth', 0.1, 0.14); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.32, 'triangle', 0.16, i * 0.16)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.94, 0.4, 'triangle', 0.15, i * 0.22)); },
};
