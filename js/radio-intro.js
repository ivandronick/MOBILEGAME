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
const targetMarkEl = document.getElementById('radio-target-mark');
const needleEl = document.getElementById('radio-needle');
const readoutEl = document.getElementById('radio-freq-readout');
const knobEl = document.getElementById('radio-knob');
const knobCapEl = knobEl ? knobEl.querySelector('.radio-knob-cap') : null;
const promptEl = document.getElementById('radio-prompt');
const voiceBoxEl = document.getElementById('radio-voice-box');
const skipBtnEl = document.getElementById('btn-skip-intro');
const blinkOverlayEl = document.getElementById('blink-overlay');

let currentFreq = 91.4;
let knobAngle = -105;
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

  // Подкрашиваем нужную частоту на шкале ТОЛЬКО при сильном приближении к ней
  if (targetMarkEl) {
    if (isLocked || dist <= 0.9) {
      targetMarkEl.classList.add('hot');
    } else {
      targetMarkEl.classList.remove('hot');
    }
  }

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

  lampEl.classList.remove('near');
  lampEl.classList.add('locked');
  promptEl.classList.remove('visible');

  const msgPart1 = '«Они идут. Людей почти не осталось, я один на радио вышке, здесь есть убежище. Важно, код: 18….»';

  addTimer(() => {
    typeRadioMessage(msgPart1, 46, () => {
      addTimer(() => {
        if (isFinished) return;
        lampEl.classList.add('scream');
        feedbackRadioShriek();
        voiceBoxEl.textContent =
          '«Они идут. Людей почти не осталось, я один на радио вышке, здесь есть убежище. Важно, код: 18…. ААА!!»';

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
  void blinkOverlayEl.offsetWidth;
  blinkOverlayEl.classList.add('play');

  setTimeout(() => {
    blinkOverlayEl.style.display =
