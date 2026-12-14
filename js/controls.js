// ==========================================
// УПРАВЛЕНИЕ: МУЛЬТИТАЧ, ОБЗОР, ПОСАДКА/ВЫХОД ИЗ АВТО
// (Изолированный модуль для замены кнопок на джойстик)
// ==========================================
import { player, camState, input, cars, netState, uiState } from './state.js';
import { scene, camera, renderer } from './engine.js';
import { fpInterior, updateCarLightsVisual, resolvePlayerCollisions } from './vehicles.js';
import { uiRefs, showHint, setControlsMode } from './ui.js';
import { sendMyState, sendCarPark } from './network.js';

export function enterCar(idx) {
  const car = cars[idx];
  if (!car) return;
  if (car.driverId && car.driverId !== netState.myId) {
    showHint('МАШИНА ЗАНЯТА ДРУГОМ');
    return;
  }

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
  showHint('В САЛОНЕ: ' + car.name);
  sendMyState(false);
}

export function exitCar() {
  if (player.mode !== 'car' || player.carIdx < 0) return;
  const car = cars[player.carIdx];
  const exitedIdx = player.carIdx;

  const sideX = car.x - Math.cos(car.rotY) * 1.65;
  const sideZ = car.z + Math.sin(car.rotY) * 1.65;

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

  scene.add(camera);
  setControlsMode('walk');
  updateCarLightsVisual(car);

  sendCarPark(exitedIdx);
  sendMyState(false);
}

function bindHoldBtn(id, key) {
  const el = document.getElementById(id);
  const onDown = (e) => {
    e.preventDefault();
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
  bindHoldBtn('btn-left', 'left');
  bindHoldBtn('btn-right', 'right');
  bindHoldBtn('btn-gas', 'gas');
  bindHoldBtn('btn-brake', 'brake');
  bindHoldBtn('btn-walk-fwd', 'wFwd');
  bindHoldBtn('btn-walk-back', 'wBack');
  bindHoldBtn('btn-walk-left', 'wLeft');
  bindHoldBtn('btn-walk-right', 'wRight');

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
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.left = true; input.wLeft = true; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.right = true; input.wRight = true; }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { input.gas = true; input.wFwd = true; }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { input.brake = true; input.wBack = true; }
    if (e.code === 'KeyE' || e.code === 'KeyF') {
      if (player.mode === 'walk') handleEnterPress();
      else exitCar();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { input.left = false; input.wLeft = false; }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { input.right = false; input.wRight = false; }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { input.gas = false; input.wFwd = false; }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { input.brake = false; input.wBack = false; }
  });

  let lastLookX = 0;
  let lastLookY = 0;

  renderer.domElement.addEventListener('touchstart', (e) => {
    if (input.lookTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      input.lookTouchId = t.identifier;
      lastLookX = t.clientX;
      lastLookY = t.clientY;
    }
  }, { passive: true });

  renderer.domElement.addEventListener('touchmove', (e) => {
    if (input.lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === input.lookTouchId) {
        const dx = t.clientX - lastLookX;
        const dy = t.clientY - lastLookY;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        if (player.mode === 'walk') {
          player.yaw -= dx * 0.0055;
          player.pitch = Math.max(-0.55, Math.min(0.55, player.pitch - dy * 0.004));
        } else if (player.mode === 'car') {
          camState.lookYaw = Math.max(-0.95, Math.min(0.95, camState.lookYaw - dx * 0.0045));
        }
        break;
      }
    }
  }, { passive: true });

  function endLookTouch(e) {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === input.lookTouchId) {
        input.lookTouchId = null;
        break;
      }
    }
  }
  renderer.domElement.addEventListener('touchend', endLookTouch, { passive: true });
  renderer.domElement.addEventListener('touchcancel', endLookTouch, { passive: true });
}
