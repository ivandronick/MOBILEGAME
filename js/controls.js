// ==========================================
// УПРАВЛЕНИЕ: ДЖОЙСТИКИ С ПЛАВАЮЩИМ ЦЕНТРОМ, ПЕДАЛИ, СВОБОДНЫЙ ОБЗОР, ВЗАИМОДЕЙСТВИЕ
// ==========================================
import { player, camState, input, cars, netState, uiState } from './state.js';
import { scene, camera, renderer } from './engine.js';
import { fpInterior, updateCarLightsVisual, resolvePlayerCollisions } from './vehicles.js';
import { getTerrainHeight } from './location-ridge.js';
import { uiRefs, showHint, setControlsMode } from './ui.js';
import { sendMyState, sendCarPark } from './network.js';
import { triggerCurrentInteraction } from './interactions.js';
import {
  unlockFeedback,
  feedbackJoystickEngage,
  feedbackCarLatch
} from './feedback.js';

let walkJoystick = null;
let carJoystick = null;

function resetAllInputs() {
  input.left = false;
  input.right = false;
  input.gas = false;
  input.brake = false;
  input.wFwd = false;
  input.wBack = false;
  input.wLeft = false;
  input.wRight = false;
  input.joyWalkX = 0;
  input.joyWalkY = 0;
  input.joySteerX = 0;
  input.lookTouchId = null;
  if (walkJoystick) walkJoystick.reset();
  if (carJoystick) carJoystick.reset();
}

export function enterCar(idx) {
  const car = cars[idx];
  if (!car) return;
  if (car.driverId && car.driverId !== netState.myId) {
    showHint('МАШИНА ЗАНЯТА ДРУГОМ');
    return;
  }

  unlockFeedback();
  feedbackCarLatch(true);

  resetAllInputs();
  player.mode = 'car';
  player.carIdx = idx;
  car.driverId = netState.myId;
  car.exteriorCabin.visible = false;

  fpInterior.position.y = car.isSUV ? 0.08 : 0;
  fpInterior.visible = true;
  car.mesh.add(fpInterior);
  car.mesh.add(camera);

  camState.roll = 0;
  camState.pitch = 0;
  camState.latX = 0;
  camState.bobY = 0;
  camState.lookYaw = 0;
  camState.prevSpeed = car.speed;

  setControlsMode('car');
  updateCarLightsVisual(car);
  showHint(player.fuel <= 0 ? 'В БАКЕ ПУСТО' : ('В САЛОНЕ: ' + car.name));
  sendMyState(false);
}

export function exitCar() {
  if (player.mode !== 'car' || player.carIdx < 0) return;
  const car = cars[player.carIdx];
  const exitedIdx = player.carIdx;

  unlockFeedback();
  feedbackCarLatch(false);

  const sideX = car.x - Math.cos(car.rotY) * 1.65;
  const sideZ = car.z + Math.sin(car.rotY) * 1.65;

  resetAllInputs();
  car.driverId = null;
  car.speed = 0;
  car.angVel = 0;
  car.braking = false;
  car.exteriorCabin.visible = true;
  fpInterior.visible = false;

  player.mode = 'walk';
  player.carIdx = -1;
  player.x = sideX;
  player.z = sideZ;
  player.yaw = car.rotY;
  player.pitch = 0;

  resolvePlayerCollisions();

  // Синхронизируем высоту выхода с реальной поверхностью, чтобы не зависать над обрывом
  const exitGroundY = getTerrainHeight(player.x, player.z);
  player.y = Math.min(car.y, exitGroundY > -0.15 ? exitGroundY : car.y);
  player.vy = car.vy || 0;

  scene.add(camera);
  setControlsMode('walk');
  updateCarLightsVisual(car);

  sendCarPark(exitedIdx);
  sendMyState(false);
}

function createDynamicJoystick(zoneId, knobId, opts) {
  const zone = document.getElementById(zoneId);
  const base = zone.querySelector('.joystick-base');
  const knob = document.getElementById(knobId);
  const maxRadius = opts.maxRadius || 36;
  const deadzone = opts.deadzone || 0.12;
  const lockY = !!opts.lockY;
  const centerDetent = !!opts.centerDetent;

  let activeTouchId = null;
  let mouseDown = false;
  let originX = 0;
  let originY = 0;
  let wasEngaged = false;
  let lastSteerSign = 0;

  function applyDeadzone(val) {
    const abs = Math.abs(val);
    if (abs <= deadzone) return 0;
    return Math.sign(val) * ((abs - deadzone) / (1 - deadzone));
  }

  function updateFromClient(clientX, clientY) {
    let dx = clientX - originX;
    let dy = lockY ? 0 : clientY - originY;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      const scale = maxRadius / dist;
      dx *= scale;
      dy *= scale;
    }

    knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

    const normX = applyDeadzone(dx / maxRadius);
    const normY = lockY ? 0 : applyDeadzone(dy / maxRadius);

    const isEngaged = Math.hypot(normX, normY) > 0;
    if (isEngaged && !wasEngaged) {
      feedbackJoystickEngage();
    }
    wasEngaged = isEngaged;

    if (centerDetent && normX !== 0) {
      const sign = Math.sign(normX);
      if (lastSteerSign !== 0 && sign !== lastSteerSign) {
        feedbackJoystickEngage();
      }
      lastSteerSign = sign;
    }

    opts.onChange(normX, normY);
  }

  function reset() {
    activeTouchId = null;
    mouseDown = false;
    wasEngaged = false;
    lastSteerSign = 0;
    zone.classList.remove('active');
    if (base) base.style.transform = 'translate3d(0px, 0px, 0)';
    knob.style.transform = 'translate3d(0px, 0px, 0)';
    opts.onChange(0, 0);
  }

  function beginAt(clientX, clientY) {
    unlockFeedback();
    const rect = zone.getBoundingClientRect();
    const restX = rect.left + rect.width * 0.5;
    const restY = rect.top + rect.height * 0.5;

    const edgeMargin = 60;
    originX = Math.max(edgeMargin, Math.min(window.innerWidth * 0.48, clientX));
    originY = Math.max(window.innerHeight * 0.42, Math.min(window.innerHeight - edgeMargin, clientY));

    const baseShiftX = originX - restX;
    const baseShiftY = originY - restY;

    zone.classList.add('active');
    if (base) {
      base.style.transform = `translate3d(${baseShiftX.toFixed(1)}px, ${baseShiftY.toFixed(1)}px, 0)`;
    }
    updateFromClient(clientX, clientY);
  }

  zone.addEventListener('touchstart', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (activeTouchId !== null || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    activeTouchId = t.identifier;
    beginAt(t.clientX, t.clientY);
  }, { passive: false });

  zone.addEventListener('touchmove', (e) => {
    if (activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === activeTouchId) {
        e.preventDefault();
        e.stopPropagation();
        updateFromClient(t.clientX, t.clientY);
        break;
      }
    }
  }, { passive: false });

  function onTouchEnd(e) {
    if (activeTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === activeTouchId) {
        e.preventDefault();
        reset();
        break;
      }
    }
  }

  zone.addEventListener('touchend', onTouchEnd, { passive: false });
  zone.addEventListener('touchcancel', onTouchEnd, { passive: false });

  zone.addEventListener('mousedown', (e) => {
    e.preventDefault();
    mouseDown = true;
    beginAt(e.clientX, e.clientY);
  });

  window.addEventListener('mousemove', (e) => {
    if (!mouseDown) return;
    updateFromClient(e.clientX, e.clientY);
  });

  window.addEventListener('mouseup', () => {
    if (mouseDown) reset();
  });

  return {
    reset,
    getTouchId: () => activeTouchId
  };
}

function bindHoldBtn(id, key) {
  const el = document.getElementById(id);
  const onDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    unlockFeedback();
    if (key === 'gas' && player.fuel <= 0) {
      input.gas = false;
      el.classList.remove('active');
      return;
    }
    input[key] = true;
    el.classList.add('active');
  };
  const onUp = (e) => {
    e.preventDefault();
    input[key] = false;
    el.classList.remove('active');
  };
  el.addEventListener('touchstart', onDown, { passive: false });
  el.addEventListener('touchend', onUp, { passive: false });
  el.addEventListener('touchcancel', onUp, { passive: false });
  el.addEventListener('mousedown', onDown);
  window.addEventListener('mouseup', () => {
    input[key] = false;
    el.classList.remove('active');
  });
}

export function initControls() {
  window.addEventListener('touchstart', unlockFeedback, { passive: true, once: true });
  window.addEventListener('mousedown', unlockFeedback, { passive: true, once: true });

  walkJoystick = createDynamicJoystick('joy-walk', 'joy-walk-knob', {
    maxRadius: 36,
    deadzone: 0.14,
    lockY: false,
    centerDetent: false,
    onChange: (nx, ny) => {
      input.joyWalkX = nx;
      input.joyWalkY = ny;
    }
  });

  carJoystick = createDynamicJoystick('joy-car', 'joy-car-knob', {
    maxRadius: 36,
    deadzone: 0.08,
    lockY: true,
    centerDetent: true,
    onChange: (nx) => {
      input.joySteerX = nx;
    }
  });

  bindHoldBtn('btn-gas', 'gas');
  bindHoldBtn('btn-brake', 'brake');

  function handleInteractPress(e) {
    if (e) e.preventDefault();
    unlockFeedback();
    triggerCurrentInteraction();
  }
  if (uiRefs.btnInteractEl) {
    uiRefs.btnInteractEl.addEventListener('touchstart', handleInteractPress, { passive: false });
    uiRefs.btnInteractEl.addEventListener('click', handleInteractPress);
  }

  function handleEnterPress(e) {
    if (e) e.preventDefault();
    if (player.mode === 'walk' && uiState.nearestFreeCarIdx >= 0) {
      enterCar(uiState.nearestFreeCarIdx);
    }
  }
  uiRefs.btnEnterEl.addEventListener('touchstart', handleEnterPress, { passive: false });
  uiRefs.btnEnterEl.addEventListener('click', handleEnterPress);

  function handleExitPress(e) {
    if (e) e.preventDefault();
    exitCar();
  }
  uiRefs.btnExitEl.addEventListener('touchstart', handleExitPress, { passive: false });
  uiRefs.btnExitEl.addEventListener('click', handleExitPress);

  window.addEventListener('keydown', (e) => {
    unlockFeedback();
    if (player.mode === 'intro') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.left = true; input.wLeft = true; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.right = true; input.wRight = true; }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      input.wFwd = true;
      if (player.fuel > 0) input.gas = true;
    }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { input.brake = true; input.wBack = true; }
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      if (player.mode === 'walk') {
        if (!triggerCurrentInteraction()) handleEnterPress();
      } else if (player.mode === 'car') {
        exitCar();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.left = false; input.wLeft = false; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.right = false; input.wRight = false; }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { input.gas = false; input.wFwd = false; }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { input.brake = false; input.wBack = false; }
  });

  // ==========================================
  // СВОБОДНЫЙ ОБЗОР ВО ВРЕМЯ ХОДЬБЫ (БЕЗ ОГРАНИЧЕНИЙ ПО УГЛАМ И БЕЗ КОНФЛИКТА С ДЖОЙСТИКОМ)
  // ==========================================
  const MAX_WALK_PITCH = Math.PI * 0.49; // ~±88° вверх/вниз без переворота камеры
  let lastLookX = 0;
  let lastLookY = 0;
  let mouseLooking = false;

  renderer.domElement.addEventListener('touchstart', (e) => {
    unlockFeedback();
    if (input.lookTouchId !== null || player.mode === 'intro') return;
    const walkTid = walkJoystick ? walkJoystick.getTouchId() : null;
    const carTid = carJoystick ? carJoystick.getTouchId() : null;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier !== walkTid && t.identifier !== carTid) {
        input.lookTouchId = t.identifier;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        break;
      }
    }
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (input.lookTouchId === null || player.mode === 'intro') return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === input.lookTouchId) {
        e.preventDefault();
        const dx = t.clientX - lastLookX;
        const dy = t.clientY - lastLookY;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        if (player.mode === 'walk') {
          player.yaw -= dx * 0.006;
          player.pitch = Math.max(-MAX_WALK_PITCH, Math.min(MAX_WALK_PITCH, player.pitch - dy * 0.005));
        } else if (player.mode === 'car') {
          camState.lookYaw = Math.max(-0.95, Math.min(0.95, camState.lookYaw - dx * 0.0045));
        }
        break;
      }
    }
  }, { passive: false });

  function endLookTouch(e) {
    if (input.lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === input.lookTouchId) {
        input.lookTouchId = null;
        break;
      }
    }
  }
  window.addEventListener('touchend', endLookTouch, { passive: true });
  window.addEventListener('touchcancel', endLookTouch, { passive: true });

  // Свободный обзор мышью при тесте на ПК
  renderer.domElement.addEventListener('mousedown', (e) => {
    if (player.mode === 'intro' || e.button !== 0) return;
    unlockFeedback();
    mouseLooking = true;
    lastLookX = e.clientX;
    lastLookY = e.clientY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!mouseLooking || player.mode === 'intro') return;
    const dx = e.clientX - lastLookX;
    const dy = e.clientY - lastLookY;
    lastLookX = e.clientX;
    lastLookY = e.clientY;
    if (player.mode === 'walk') {
      player.yaw -= dx * 0.0055;
      player.pitch = Math.max(-MAX_WALK_PITCH, Math.min(MAX_WALK_PITCH, player.pitch - dy * 0.0045));
    } else if (player.mode === 'car') {
      camState.lookYaw = Math.max(-0.95, Math.min(0.95, camState.lookYaw - dx * 0.0045));
    }
  });

  window.addEventListener('mouseup', () => {
    mouseLooking = false;
  });
}
