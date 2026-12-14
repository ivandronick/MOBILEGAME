// ==========================================
// ПРОЦЕДУРНЫЙ ЗВУК (WEB AUDIO) И БЕЗОПАСНАЯ ВИБРАЦИЯ (ANDROID)
// На iPhone WebKit блокирует вибрацию для сайтов — здесь работает только звук
// ==========================================

let audioCtx = null;
let audioUnlocked = false;
let lastTickTime = 0;
let lastCollisionTime = 0;

// Разблокировка Web Audio API при первом касании экрана (учитывает требования iOS Safari)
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

// Безопасная вибрация (сработает на Android, на iPhone тихо проигнорируется)
function vibrateSafe(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch (_) {}
}

// Синтезированный микро-звук без внешних аудиофайлов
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
