// ==========================================
// ПРОЦЕДУРНЫЙ ЗВУК (WEB AUDIO) И БЕЗОПАСНАЯ ВИБРАЦИЯ (ANDROID)
// ==========================================

let audioCtx = null;
let audioUnlocked = false;
let lastTickTime = 0;
let lastCollisionTime = 0;
let lastRadioTickTime = 0;

let radioNoiseNode = null;
let radioFilterNode = null;
let radioGainNode = null;

export function unlockFeedback() {
  try {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (audioCtx && !audioUnlocked && audioCtx.state === 'running') {
      const buf = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start(0);
      audioUnlocked = true;
    }
  } catch (_) {}
}

if (typeof window !== 'undefined') {
  window.addEventListener('touchend', unlockFeedback, { passive: true });
}

function vibrateSafe(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch (_) {}
}

function playTone(freqStart, freqEnd, duration, gainPeak, waveType = 'triangle') {
  if (!audioCtx || audioCtx.state !== 'running') return;
  try {
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = waveType;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(t);
    osc.stop(t + duration + 0.01);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch (_) {}
    };
  } catch (_) {}
}

// 1) Лёгкий щелчок при выходе джойстика из мёртвой зоны / проходе центра руля
export function feedbackJoystickEngage() {
  const now = performance.now();
  if (now - lastTickTime < 40) return;
  lastTickTime = now;

  vibrateSafe(10);
  playTone(760, 410, 0.016, 0.032, 'triangle');
}

// 2) Щелчок дверного замка при посадке или выходе из машины
export function feedbackCarLatch(isEntering) {
  vibrateSafe(isEntering ? [18, 22, 24] : 20);
  playTone(isEntering ? 175 : 205, 82, 0.045, 0.085, 'triangle');
  setTimeout(() => {
    playTone(isEntering ? 240 : 150, 95, 0.035, 0.06, 'sine');
  }, 34);
}

// 3) Звук удара и вибрация (Android) при столкновении машины с препятствием
export function feedbackCollision(impactSpeed) {
  const now = performance.now();
  if (now - lastCollisionTime < 190) return;
  lastCollisionTime = now;

  const norm = Math.max(0, Math.min(1, (impactSpeed - 1.4) / 11.0));

  if (norm < 0.35) {
    vibrateSafe(18);
  } else if (norm < 0.75) {
    vibrateSafe(38);
  } else {
    vibrateSafe([48, 24, 34]);
  }

  const peak = 0.06 + norm * 0.24;
  const startFreq = 92 + norm * 48;
  playTone(startFreq, 34, 0.09 + norm * 0.07, peak, 'sine');
  playTone(185, 52, 0.05 + norm * 0.04, peak * 0.42, 'triangle');
}

// 4) Глухой удар при падении с обрыва перед возвратом на трассу
export function feedbackFallImpact() {
  vibrateSafe([45, 35, 65]);
  playTone(95, 26, 0.34, 0.16, 'sine');
  setTimeout(() => {
    playTone(68, 22, 0.28, 0.11, 'triangle');
  }, 90);
}

// ==========================================
// ЗВУКИ ДЛЯ РАДИО, КЛЮЧЕЙ, ДВЕРЕЙ, ТОПЛИВА И ЩИТКА
// ==========================================
export function startRadioStatic() {
  unlockFeedback();
  if (!audioCtx || radioNoiseNode) return;
  try {
    const bufferSize = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.65;
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 1.4;

    const gain = audioCtx.createGain();
    gain.gain.value = 0.001;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    noise.start();

    radioNoiseNode = noise;
    radioFilterNode = filter;
    radioGainNode = gain;
  } catch (_) {}
}

export function updateRadioStatic(proximity01, isLocked = false) {
  if (!audioCtx || !radioGainNode || !radioFilterNode) return;
  try {
    const t = audioCtx.currentTime;
    const targetGain = isLocked ? 0.032 : (0.045 + proximity01 * 0.04);
    const targetFreq = isLocked ? 820 : (950 + proximity01 * 900);
    radioGainNode.gain.setTargetAtTime(targetGain, t, 0.05);
    radioFilterNode.frequency.setTargetAtTime(targetFreq, t, 0.05);
  } catch (_) {}
}

export function stopRadioStatic() {
  if (radioNoiseNode) {
    try {
      radioNoiseNode.stop();
      radioNoiseNode.disconnect();
    } catch (_) {}
    radioNoiseNode = null;
  }
  if (radioFilterNode) {
    try { radioFilterNode.disconnect(); } catch (_) {}
    radioFilterNode = null;
  }
  if (radioGainNode) {
    try { radioGainNode.disconnect(); } catch (_) {}
    radioGainNode = null;
  }
}

export function feedbackRadioTick() {
  const now = performance.now();
  if (now - lastRadioTickTime < 45) return;
  lastRadioTickTime = now;
  vibrateSafe(8);
  playTone(980, 520, 0.014, 0.035, 'square');
}

export function feedbackRadioVoiceBlip(pitchBoost = 0) {
  playTone(230 + pitchBoost + Math.random() * 65, 165 + pitchBoost * 0.5, 0.045, 0.045, 'sawtooth');
}

export function feedbackRadioShriek() {
  vibrateSafe([60, 30, 80]);
  playTone(620, 1480, 0.24, 0.16, 'sawtooth');
  setTimeout(() => {
    playTone(1350, 180, 0.28, 0.18, 'square');
  }, 140);
}

export function feedbackPickupKeys() {
  vibrateSafe([15, 25, 15]);
  playTone(1480, 1820, 0.05, 0.075, 'triangle');
  setTimeout(() => {
    playTone(1960, 1520, 0.06, 0.07, 'sine');
  }, 45);
}

export function feedbackPickupCanister() {
  vibrateSafe(26);
  playTone(220, 310, 0.07, 0.09, 'triangle');
  setTimeout(() => {
    playTone(340, 260, 0.06, 0.07, 'sine');
  }, 55);
}

export function feedbackDoorCreak(opening) {
  vibrateSafe(22);
  playTone(opening ? 135 : 175, opening ? 210 : 105, 0.16, 0.08, 'sawtooth');
}

export function feedbackKeyUnlock() {
  vibrateSafe([18, 20, 28]);
  playTone(1250, 920, 0.05, 0.08, 'square');
  setTimeout(() => {
    playTone(880, 1320, 0.06, 0.08, 'triangle');
  }, 65);
}

export function feedbackFuelEmpty() {
  vibrateSafe([30, 40, 30]);
  playTone(165, 58, 0.18, 0.11, 'sawtooth');
  setTimeout(() => {
    playTone(125, 44, 0.22, 0.10, 'sawtooth');
  }, 190);
}

export function feedbackBreakerSwitch() {
  vibrateSafe([32, 24, 42]);
  playTone(190, 75, 0.06, 0.13, 'square');
  setTimeout(() => {
    playTone(120, 240, 0.18, 0.07, 'sawtooth');
  }, 55);
}
