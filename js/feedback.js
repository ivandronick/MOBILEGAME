// ==========================================
// УНИВЕРСАЛЬНАЯ ТАКТИЛЬНАЯ ОТДАЧА (HAPTICS) И ПРОЦЕДУРНЫЙ ЗВУК
// Работает безопасно на Android, iOS Safari и ПК (не падает без вибрации)
// ==========================================

let audioCtx = null;
let audioUnlocked = false;
let iosSwitchLabel = null;
let lastTickTime = 0;
let lastCollisionTime = 0;

function initIosSwitchHaptic() {
  if (iosSwitchLabel || typeof document === 'undefined') return;
  try {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (!isTouch) return;

    const wrap = document.createElement('div');
    wrap.style.cssText =
      'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;';

    const inp = document.createElement('input');
    inp.type = 'checkbox';
    inp.setAttribute('switch', '');
    inp.id = 'wd98-haptic-sw';

    const lbl = document.createElement('label');
    lbl.htmlFor = 'wd98-haptic-sw';

    wrap.appendChild(inp);
    wrap.appendChild(lbl);
    document.body.appendChild(wrap);
    iosSwitchLabel = lbl;
  } catch (_) {}
}

// Разблокировка Web Audio и Taptic-переключателя при первом касании экрана
export function unlockFeedback() {
  initIosSwitchHaptic();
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
    if (audioCtx && !audioUnlocked) {
      const buf = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start(0);
      audioUnlocked = true;
    }
  } catch (_) {}
}

// Безопасный вызов вибрации для любых смартфонов и браузеров
function vibrateSafe(pattern, isDirectGesture = false) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
      return;
    }
  } catch (_) {}

  // Резервный Taptic-отклик для iOS 17.4+ при прямом нажатии пальцем
  if (isDirectGesture && iosSwitchLabel) {
    try {
      iosSwitchLabel.click();
    } catch (_) {}
  }
}

// Короткий синтезированный микро-звук (без внешних mp3-файлов)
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

// 1) Лёгкий щелчок при выходе стика из мёртвой зоны или проходе центра руля
export function feedbackJoystickEngage() {
  const now = performance.now();
  if (now - lastTickTime < 40) return;
  lastTickTime = now;

  vibrateSafe(10, true);
  playTone(760, 410, 0.016, 0.032, 'triangle');
}

// 2) Щелчок дверного замка при посадке/выходе из машины
export function feedbackCarLatch(isEntering) {
  vibrateSafe(isEntering ? [18, 22, 24] : 20, true);
  playTone(isEntering ? 175 : 205, 82, 0.045, 0.085, 'triangle');
  setTimeout(() => {
    playTone(isEntering ? 240 : 150, 95, 0.035, 0.06, 'sine');
  }, 34);
}

// 3) Вибрация и глухой удар при столкновении машины с препятствием
export function feedbackCollision(impactSpeed) {
  const now = performance.now();
  // Защита от спама вибрацией при скольжении вдоль стены/дерева
  if (now - lastCollisionTime < 190) return;
  lastCollisionTime = now;

  const norm = Math.max(0, Math.min(1, (impactSpeed - 1.4) / 11.0));

  if (norm < 0.35) {
    vibrateSafe(18, false);
  } else if (norm < 0.75) {
    vibrateSafe(38, false);
  } else {
    vibrateSafe([48, 24, 34], false);
  }

  const peak = 0.06 + norm * 0.24;
  const startFreq = 92 + norm * 48;
  playTone(startFreq, 34, 0.09 + norm * 0.07, peak, 'sine');
  playTone(185, 52, 0.05 + norm * 0.04, peak * 0.42, 'triangle');
}
