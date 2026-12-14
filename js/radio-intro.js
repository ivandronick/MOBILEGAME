// ==========================================
// СЮЖЕТНОЕ ВСТУПЛЕНИЕ: СТАРОЕ РАДИО -> ПЕРЕДАЧА С ВЫШКИ -> ПРОБУЖДЕНИЕ В ДОМЕ
// ==========================================
import { player } from './state.js';
import { setControlsMode, showStorySubtitle } from './ui.js';
import {
  unlockFeedback,
  startRadioStatic,
  updateRadioStatic,
  stopRadioStatic,
  feedbackRadioTick,
  feedbackRadioVoiceBlip,
  feedbackRadioShriek
} from './feedback.js';

const MIN_FREQ = 88.0;
const MAX_FREQ = 108.0;
const TARGET_FREQ = 104.8;
const LOCK_TOLERANCE = 0.55;

const screenEl = document.getElementById('radio-intro-screen');
const unitEl = document.getElementById('radio-unit');
const lampEl = document.getElementById('radio-lamp');
const needleEl = document.getElementById('radio-needle');
const readoutEl = document.getElementById('radio-freq-readout');
const knobEl = document.getElementById('radio-knob');
const knobCapEl = knobEl ? knobEl.querySelector('.radio-knob-cap') : null;
const promptEl = document.getElementById('radio-prompt');
const voiceBoxEl = document.getElementById('radio-voice-box');
const skipBtnEl = document.getElementById('btn-skip-intro');
const blinkOverlayEl = document.getElementById('blink-overlay');

let currentFreq = 91.4;
let knobAngle = -105; // градусы
let isLocked = false;
let isFinished = false;
let isDragging = false;
let lastDragX = 0;
let lastDragY = 0;
let lastNotch = Math.round(currentFreq * 2);
let lockHoldTimer = null;
const timers = [];

function addTimer(fn, ms) {
  const id = setTimeout(fn, ms);
  timers.push(id);
  return id;
}

function clearAllTimers() {
  while (timers.length > 0) {
    clearTimeout(timers.pop());
  }
  if (lockHoldTimer) {
    clearTimeout(lockHoldTimer);
    lockHoldTimer = null;
  }
}

function updateDialVisuals() {
  const ratio = (currentFreq - MIN_FREQ) / (MAX_FREQ - MIN_FREQ);
  const leftPct = 8 + ratio * 84;
  if (needleEl) needleEl.style.left = leftPct.toFixed(1) + '%';
  if (readoutEl) readoutEl.textContent = currentFreq.toFixed(1) + ' МГц';
  if (knobCapEl) knobCapEl.style.transform = `rotate(${knobAngle.toFixed(1)}deg)`;

  const dist = Math.abs(currentFreq - TARGET_FREQ);
  const proximity = Math.max(0, 1 - dist / 4.2);

  if (!isLocked) {
    updateRadioStatic(proximity, false);
    if (dist <= LOCK_TOLERANCE * 1.6) {
      lampEl.classList.add('near');
    } else {
      lampEl.classList.remove('near');
    }
  }
}

function setFrequency(newFreq) {
  if (isLocked || isFinished) return;
  const clamped = Math.max(MIN_FREQ, Math.min(MAX_FREQ, newFreq));
  const delta = clamped - currentFreq;
  if (Math.abs(delta) < 0.001) return;

  currentFreq = clamped;
  knobAngle += delta * 18;

  const notch = Math.round(currentFreq * 2.5);
  if (notch !== lastNotch) {
    lastNotch = notch;
    feedbackRadioTick();
  }

  updateDialVisuals();

  // Проверка попадания в нужную частоту (104.8 МГц)
  if (Math.abs(currentFreq - TARGET_FREQ) <= LOCK_TOLERANCE) {
    if (!lockHoldTimer) {
      lockHoldTimer = setTimeout(() => {
        if (!isLocked && Math.abs(currentFreq - TARGET_FREQ) <= LOCK_TOLERANCE) {
          triggerSignalBroadcast();
        }
      }, 280);
    }
  } else if (lockHoldTimer) {
    clearTimeout(lockHoldTimer);
    lockHoldTimer = null;
  }
}

function typeRadioMessage(fullText, baseDelayMs, onDone) {
  voiceBoxEl.style.display = 'block';
  voiceBoxEl.textContent = '';
  let idx = 0;

  function step() {
    if (isFinished) return;
    if (idx >= fullText.length) {
      if (onDone) onDone();
      return;
    }
    const ch = fullText[idx++];
    voiceBoxEl.textContent += ch;
    if (ch !== ' ' && idx % 2 === 0) {
      feedbackRadioVoiceBlip();
    }
    const pause = (ch === '.' || ch === ',') ? baseDelayMs * 3.5 : baseDelayMs;
    addTimer(step, pause);
  }
  step();
}

function triggerSignalBroadcast() {
  isLocked = true;
  isDragging = false;
  currentFreq = TARGET_FREQ;
  updateDialVisuals();
  updateRadioStatic(1, true);

  // Лампочка загорается красным!
  lampEl.classList.remove('near');
  lampEl.classList.add('locked');
  promptEl.classList.remove('visible');

  const msgPart1 = '«Они идут. Людей почти не осталось, я один на радио вышке, здесь есть убежище. Важно, код: 18….»';

  addTimer(() => {
    typeRadioMessage(msgPart1, 46, () => {
      // Напряжённая пауза перед криком
      addTimer(() => {
        if (isFinished) return;
        lampEl.classList.add('scream');
        feedbackRadioShriek();
        voiceBoxEl.textContent =
          '«Они идут. Людей почти не осталось, я один на радио вышке, здесь есть убежище. Важно, код: 18…. ААА!!»';

        // Вещание обрывается в темноту
        addTimer(() => {
          if (isFinished) return;
          stopRadioStatic();
          lampEl.classList.remove('locked', 'scream');
          unitEl.classList.add('power-off');
          voiceBoxEl.style.display = 'none';

          addTimer(() => {
            wakeUpInCabin();
          }, 950);
        }, 1250);
      }, 650);
    });
  }, 350);
}

function playSingleBlink() {
  if (player.storyFlags.blinkPlayed || !blinkOverlayEl) return;
  player.storyFlags.blinkPlayed = true;
  blinkOverlayEl.style.display = 'block';
  // Принудительный reflow, чтобы анимация стартовала чисто
  void blinkOverlayEl.offsetWidth;
  blinkOverlayEl.classList.add('play');

  setTimeout(() => {
    blinkOverlayEl.style.display = 'none';
    blinkOverlayEl.classList.remove('play');
  }, 2800);
}

export function wakeUpInCabin() {
  if (isFinished) return;
  isFinished = true;
  clearAllTimers();
  stopRadioStatic();

  // Ставим игрока внутри дома лицом к столу с ключами
  player.x = -4.35;
  player.z = 8.55;
  player.yaw = 1.15;
  player.pitch = -0.05;
  player.mode = 'walk';
  player.storyFlags.introDone = true;

  screenEl.style.display = 'none';
  setControlsMode('walk');

  // Однократная анимация моргания
  playSingleBlink();

  // Слова героя снизу после открытия глаз
  setTimeout(() => {
    showStorySubtitle(
      'Черт, нужно выбираться отсюда, вышка в 5 км отсюда. На АЗС есть топливо, иначе я не доеду.',
      7200
    );
  }, 1100);
}

export function startRadioIntro() {
  if (player.storyFlags.introDone) {
    setControlsMode('walk');
    return;
  }

  isLocked = false;
  isFinished = false;
  currentFreq = 91.4;
  knobAngle = -105;

  player.mode = 'intro';
  setControlsMode('intro');

  screenEl.style.display = 'flex';
  unitEl.classList.remove('emerged', 'power-off');
  lampEl.classList.remove('near', 'locked', 'scream');
  promptEl.classList.remove('visible');
  voiceBoxEl.style.display = 'none';
  skipBtnEl.classList.remove('visible');
  updateDialVisuals();

  // Плавное появление старого радио из темноты
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      unitEl.classList.add('emerged');
    });
  });

  addTimer(() => {
    promptEl.classList.add('visible');
  }, 1200);

  addTimer(() => {
    skipBtnEl.classList.add('visible');
  }, 2800);
}

// Обработчики вращения ручки частоты (работают и по кругу, и свайпом влево/вправо/вверх/вниз)
function onKnobStart(clientX, clientY) {
  if (isLocked || isFinished) return;
  unlockFeedback();
  startRadioStatic();
  isDragging = true;
  lastDragX = clientX;
  lastDragY = clientY;
}

function onKnobMove(clientX, clientY) {
  if (!isDragging || isLocked || isFinished) return;
  const dx = clientX - lastDragX;
  const dy = clientY - lastDragY;
  lastDragX = clientX;
  lastDragY = clientY;

  // Учитываем и горизонтальное/вертикальное движение, и вращение вокруг центра ручки
  const rect = knobEl.getBoundingClientRect();
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const rx = clientX - cx;
  const ry = clientY - cy;

  // Векторное произведение для интуитивного кручения пальцем по часовой / против часовой
  const cross = rx * dy - ry * dx;
  const rotaryStep = cross * 0.0014;
  const linearStep = (dx - dy) * 0.055;

  setFrequency(currentFreq + rotaryStep + linearStep);
}

function onKnobEnd() {
  isDragging = false;
}

if (knobEl) {
  knobEl.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      onKnobStart(t.clientX, t.clientY);
    }
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    if (e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      onKnobMove(t.clientX, t.clientY);
    }
  }, { passive: true });

  window.addEventListener('touchend', onKnobEnd, { passive: true });
  window.addEventListener('touchcancel', onKnobEnd, { passive: true });

  knobEl.addEventListener('mousedown', (e) => {
    e.preventDefault();
    onKnobStart(e.clientX, e.clientY);
  });

  window.addEventListener('mousemove', (e) => {
    if (isDragging) onKnobMove(e.clientX, e.clientY);
  });

  window.addEventListener('mouseup', onKnobEnd);
}

if (skipBtnEl) {
  skipBtnEl.addEventListener('click', () => {
    unlockFeedback();
    wakeUpInCabin();
  });
}
