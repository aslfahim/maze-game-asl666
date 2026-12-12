// All sound is synthesized with WebAudio — no audio files, no network.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noiseBurst(dur, gain, filterFreq, when = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq; filter.Q.value = 0.8;
  const amp = ac.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  unlockAudio() { ensure(); },
  toggleMute() { muted = !muted; return muted; },
  isMuted() { return muted; },
  step() { noiseBurst(0.05, 0.025, 900); },
  page() { noiseBurst(0.22, 0.10, 2600); tone(880, 0.18, 'triangle', 0.07, 0.03); tone(1318, 0.26, 'triangle', 0.06, 0.12); },
  dust() { noiseBurst(0.35, 0.10, 500); tone(196, 0.3, 'sawtooth', 0.035, 0, 147); },
  shelfShift() { noiseBurst(0.4, 0.07, 320); tone(98, 0.4, 'triangle', 0.05, 0, 73); },
  locked() { tone(220, 0.12, 'square', 0.045); tone(220, 0.12, 'square', 0.045, 0.16); },
  unlocked() { [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, i * 0.11)); },
  candleLow() { tone(392, 0.2, 'sine', 0.05, 0, 330); },
  levelClear() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, i * 0.12)); },
  win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.42, 'triangle', 0.09, i * 0.15)); noiseBurst(0.6, 0.04, 3200, 0.2); },
};
