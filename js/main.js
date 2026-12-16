// ==========================================
// ГЛАВНЫЙ ИГРОВОЙ ЦИКЛ И СБОРКА МОДУЛЕЙ
// ==========================================
import { GAME_CONSTANTS, player, camState, input, cars, netState } from './state.js';
import { scene, camera, renderer, moonDisc, updateEnvLightPool, localToWorld } from './engine.js';
import { roadSamples, gasSample, findNearestRoadSample } from './road.js';
import { initWorldLocations, worldLocations } from './world-locations.js';
import { getTerrainHeight, getTerrainSurface } from './location-ridge.js';
import { initEnvironment, updateWeather } from './world-environment.js';
import {
  initVehicles,
  steeringWheel,
  speedNeedlePivot,
  wiperL,
  wiperR,
  updateCarLightsVisual,
  resolveCarCollisions,
  resolvePlayerCollisions
} from './vehicles.js';
import { initCabinTrail } from './cabin-trail.js';
import {
  showHint,
  showStorySubtitle,
  updateFuelHUD,
  updateEnterButton,
  updateHUD,
  updateFriendHUD,
  updateOnlineHUD
} from './ui.js';
import { sendMyState, initNetwork } from './network.js';
import { initControls } from './controls.js';
import { updateInteractions } from './interactions.js';
import { feedbackFuelEmpty, feedbackFallImpact } from './feedback.js';

// Инициализация мира и сети
initWorldLocations();
initEnvironment();
initVehicles();
initCabinTrail();
initControls();
initNetwork();

const fallFadeEl = document.getElementById('fall-fade');

// Состояние плавного падения с обрыва и респавна с затемнением
const fallState = {
  active: false,
  phase: 'none', // 'none' | 'falling' | 'fading_out' | 'holding' | 'fading_in'
  fadeAlpha: 0,
  fallTimer: 0,
  holdTimer: 0,
  fallVx: 0,
  fallVz: 0,
  camPitchBias: 0,
  camRollBias: 0,
  safeRoadIdx: 0
};

function setFallFadeVisual(alpha) {
  if (fallFadeEl) {
    fallFadeEl.style.opacity = Math.max(0, Math.min(1, alpha)).toFixed(3);
  }
}

function respawnToLastSafeRoad() {
  const safeIdx = Math.max(0, Math.min(roadSamples.length - 1, fallState.safeRoadIdx));
  const safeRoad = roadSamples[safeIdx];

  if (player.mode === 'car' && player.carIdx >= 0) {
    const car = cars[player.carIdx];
    car.x = safeRoad.x;
    car.z = safeRoad.z;
    car.y = 0;
    car.vy = 0;
    car.pitch = 0;
    car.roll = 0;
    car.rotY = safeRoad.rotY;
    car.speed = 0;
    car.angVel = 0;
    car.steerAngle = 0;
    car.mesh.position.set(car.x, 0, car.z);
    car.mesh.rotation.set(0, car.rotY, 0);

    player.x = car.x;
    player.y = 0;
    player.vy = 0;
    player.z = car.z;
    showHint('ОБРЫВ • ВОЗВРАТ МАШИНЫ НА ТРАССУ', 2800);
  } else {
    player.x = safeRoad.x;
    player.z = safeRoad.z;
    player.y = 0;
    player.vy = 0;
    player.yaw = safeRoad.rotY;
    player.pitch = -0.04;
    showHint('ОБРЫВ • ВОЗВРАТ НА ТРАССУ', 2600);
  }

  fallState.active = false;
  fallState.fallTimer = 0;
  fallState.fallVx = 0;
  fallState.fallVz = 0;
  fallState.camPitchBias = 0;
  fallState.camRollBias = 0;
  camState.shake = 0.09;
  input.gas = false;
  input.brake = false;
}

let totalTime = 0;
let lastTime = performance.now();
let lightUpdateFrame = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  totalTime += dt;

  // Плавная анимация дверей дома и АЗС, рычага щитка и поблёскивания ключей
  if (worldLocations.cabinDoorPivot) {
    const targetDoorRot = player.storyFlags.cabinDoorOpen ? -1.48 : 0;
    worldLocations.cabinDoorPivot.rotation.y +=
      (targetDoorRot - worldLocations.cabinDoorPivot.rotation.y) * (1 - Math.exp(-10 * dt));
  }
  if (worldLocations.stationDoorPivot) {
    const targetStationDoorRot = player.storyFlags.stationDoorOpen ? -1.48 : 0;
    worldLocations.stationDoorPivot.rotation.y +=
      (targetStationDoorRot - worldLocations.stationDoorPivot.rotation.y) * (1 - Math.exp(-10 * dt));
  }
  if (worldLocations.breakerLeverPivot) {
    const targetLeverRot = player.storyFlags.stationPowerOn ? -0.65 : 0.65;
    worldLocations.breakerLeverPivot.rotation.x +=
      (targetLeverRot - worldLocations.breakerLeverPivot.rotation.x) * (1 - Math.exp(-12 * dt));
  }
  if (worldLocations.gasKeysMesh && worldLocations.gasKeysMesh.visible) {
    worldLocations.gasKeysMesh.position.y = 0.84 + Math.sin(totalTime * 3.5) * 0.006;
  }

  let focusX = player.x;
  let focusZ = player.z;
  let focusSpeed = 0;
  let looped = false;
  let speedLabel = 'ПЕШКОМ';

  const inputLocked = fallState.phase === 'fading_out' || fallState.phase === 'holding';

  // ---------- РЕЖИМ: ВСТУПЛЕНИЕ С РАДИО ----------
  if (player.mode === 'intro') {
    camera.position.set(player.x, 1.66, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    updateInteractions();
  }

  // ---------- РЕЖИМ: ПЕШКОМ (АНАЛОГОВЫЙ ДЖОЙСТИК) ----------
  else if (player.mode === 'walk') {
    const keyF = inputLocked ? 0 : (input.wFwd ? 1 : 0) - (input.wBack ? 1 : 0);
    const keyS = inputLocked ? 0 : (input.wRight ? 1 : 0) - (input.wLeft ? 1 : 0);

    const moveF = inputLocked ? 0 : (keyF !== 0 ? keyF : -input.joyWalkY);
    const moveS = inputLocked ? 0 : (keyS !== 0 ? keyS : input.joyWalkX);
    const walkMax = 5.4;

    let vx = 0;
    let vz = 0;
    const rawMag = Math.hypot(moveF, moveS);

    if (rawMag > 0.001) {
      const clampedMag = Math.min(1, rawMag);
      const mf = moveF / rawMag;
      const ms = moveS / rawMag;
      const currentSpeed = walkMax * clampedMag;

      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      vx = (-sinY * mf + cosY * ms) * currentSpeed;
      vz = (-cosY * mf - sinY * ms) * currentSpeed;

      player.walkSpeed = currentSpeed;
      if (!fallState.active) {
        player.walkPhase += dt * (4.5 + 5.0 * clampedMag);
      }
    } else {
      player.walkSpeed = 0;
    }

    if (fallState.phase !== 'holding') {
      const preSurf = getTerrainSurface(player.x, player.z);
      const isStartingFall = preSurf.y < -0.10 || player.y < -0.06 || fallState.active;

      if (isStartingFall) {
        if (!fallState.active) {
          fallState.active = true;
          fallState.phase = 'falling';
          fallState.fallTimer = 0;
          fallState.fallVx = vx;
          fallState.fallVz = vz;
        }
        fallState.fallTimer += dt;

        // Сохраняем плавную горизонтальную инерцию с мягким сопротивлением воздуха
        const airDrag = Math.exp(-1.05 * dt);
        fallState.fallVx = fallState.fallVx * airDrag + vx * 0.22 * dt;
        fallState.fallVz = fallState.fallVz * airDrag + vz * 0.22 * dt;

        player.x += fallState.fallVx * dt;
        player.z += fallState.fallVz * dt;
        resolvePlayerCollisions();

        // Плавная гравитация с мягким пределом скорости падения
        player.vy = Math.max(-22.0, player.vy - 14.0 * dt);
        player.y += player.vy * dt;

        const surf = getTerrainSurface(player.x, player.z);
        if (player.y <= surf.y) {
          player.y = surf.y;
          if (surf.ny < 0.84) {
            // Плавное скольжение по крутой скале без рывков
            const slideAccel = (1 - surf.ny) * 11.5;
            fallState.fallVx += surf.nx * slideAccel * dt;
            fallState.fallVz += surf.nz * slideAccel * dt;
            const alongSlope = Math.min(0, player.vy * 0.88);
            player.vy = alongSlope;
          } else {
            player.vy = 0;
          }
        }

        // Нарастающая мягкая тряска и плавный наклон взгляда в пропасть
        const fallSpeed = Math.abs(player.vy);
        camState.shake = Math.max(camState.shake, Math.min(0.062, fallSpeed * 0.0028));
        const biasSmooth = 1 - Math.exp(-3.2 * dt);
        fallState.camPitchBias += (-0.28 - fallState.camPitchBias) * biasSmooth;
        fallState.camRollBias += (Math.sin(fallState.fallTimer * 2.2) * 0.08 - fallState.camRollBias) * biasSmooth;

        if (fallState.phase === 'falling' && (player.y <= -10.5 || fallState.fallTimer >= 1.55)) {
          fallState.phase = 'fading_out';
        }
      } else {
        player.x += vx * dt;
        player.z += vz * dt;
        resolvePlayerCollisions();

        const surf = getTerrainSurface(player.x, player.z);
        if (surf.y < -0.10) {
          // Только что перешагнули бровку — запускаем плавное падение без резкого скачка
          fallState.active = true;
          fallState.phase = 'falling';
          fallState.fallTimer = 0;
          fallState.fallVx = vx;
          fallState.fallVz = vz;
        } else {
          player.y += (surf.y - player.y) * (1 - Math.exp(-16 * dt));
          player.vy = 0;
          fallState.fallVx = vx;
          fallState.fallVz = vz;
          const biasReset = 1 - Math.exp(-6.0 * dt);
          fallState.camPitchBias *= (1 - biasReset);
          fallState.camRollBias *= (1 - biasReset);
        }
      }
    }

    const speedRatio = fallState.active ? 0 : player.walkSpeed / walkMax;
    const targetBob = speedRatio > 0.05 ? Math.sin(player.walkPhase) * 0.055 * speedRatio : 0;
    camState.bobY += (targetBob - camState.bobY) * (1 - Math.exp(-12 * dt));
    camState.shake *= Math.exp(-7.5 * dt);
    const walkShakeX = (Math.random() - 0.5) * camState.shake;
    const walkShakeY = (Math.random() - 0.5) * camState.shake;

    const finalPitch = Math.max(-Math.PI * 0.49, Math.min(Math.PI * 0.49, player.pitch + fallState.camPitchBias));
    camera.position.set(player.x + walkShakeX, player.y + 1.66 + camState.bobY + walkShakeY, player.z);
    camera.rotation.set(finalPitch, player.yaw, fallState.camRollBias);

    focusX = player.x;
    focusZ = player.z;

    updateInteractions();

    let bestIdx = -1;
    let bestDist = 4.0;
    if (!fallState.active) {
      for (let i = 0; i < cars.length; i++) {
        const d = Math.hypot(cars[i].x - player.x, cars[i].z - player.z);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
    }
    updateEnterButton(bestIdx, bestIdx >= 0 ? cars[bestIdx] : null);
    speedLabel = 'ПЕШКОМ';
  }

  // ---------- РЕЖИМ: ЗА РУЛЕМ ----------
  else if (player.mode === 'car' && player.carIdx >= 0) {
    updateInteractions();
    const car = cars[player.carIdx];
    const accel = car.isSUV ? 13.5 : 15.0;
    const maxSpeed = car.isSUV ? 26 : 29;

    const preSurf = getTerrainSurface(car.x, car.z);
    const fallingBeforeMove = fallState.active || car.y < -0.10 || preSurf.y < -0.20;

    if (fallState.phase !== 'holding') {
      if (player.fuel <= 0 || fallingBeforeMove || inputLocked) {
        if (player.fuel <= 0) input.gas = false;
        if (fallingBeforeMove) {
          // В полёте машина плавно сохраняет инерцию вперёд, а не резко тормозит в воздухе
          car.speed *= Math.exp(-0.85 * dt);
        } else if (input.brake) {
          car.speed *= Math.max(0, 1 - 4.2 * dt);
          if (Math.abs(car.speed) < 0.05) car.speed = 0;
        } else {
          car.speed *= Math.max(0, 1 - 1.15 * dt);
          if (Math.abs(car.speed) < 0.03) car.speed = 0;
        }
      } else {
        if (input.gas) car.speed += accel * dt;
        else if (input.brake) car.speed -= accel * 1.45 * dt;
        else car.speed *= Math.max(0, 1 - 1.15 * dt);
      }

      car.speed = Math.max(-8.5, Math.min(maxSpeed, car.speed));
      car.braking = !inputLocked && input.brake;

      const keySteer = inputLocked ? 0 : (input.left ? 1 : 0) - (input.right ? 1 : 0);
      let targetSteer = 0;
      if (keySteer !== 0) {
        targetSteer = keySteer;
      } else if (!inputLocked && input.joySteerX !== 0) {
        const ax = Math.abs(input.joySteerX);
        targetSteer = -Math.sign(input.joySteerX) * Math.pow(ax, 1.15);
      }

      car.steerAngle += (targetSteer - car.steerAngle) * (1 - Math.exp(-11.0 * dt));

      car.angVel = 0;
      if (Math.abs(car.speed) > 0.2 && !fallingBeforeMove) {
        const dir = car.speed >= 0 ? 1 : -1;
        const turnScale = Math.min(1, Math.abs(car.speed) / 5.5);
        car.angVel = car.steerAngle * 1.44 * dir * turnScale;
        car.rotY += car.angVel * dt;
      }

      car.x -= Math.sin(car.rotY) * car.speed * dt;
      car.z -= Math.cos(car.rotY) * car.speed * dt;

      resolveCarCollisions(car);

      // Точная 4-колёсная проверка контакта с краем обрыва
      const wFL = localToWorld(car.x, car.z, car.rotY, -0.92, -1.32);
      const wFR = localToWorld(car.x, car.z, car.rotY,  0.92, -1.32);
      const wRL = localToWorld(car.x, car.z, car.rotY, -0.92,  1.32);
      const wRR = localToWorld(car.x, car.z, car.rotY,  0.92,  1.32);

      const yFL = getTerrainHeight(wFL.x, wFL.z);
      const yFR = getTerrainHeight(wFR.x, wFR.z);
      const yRL = getTerrainHeight(wRL.x, wRL.z);
      const yRR = getTerrainHeight(wRR.x, wRR.z);
      const centerSurf = getTerrainSurface(car.x, car.z);

      let dropWheels = 0;
      if (yFL < -0.20) dropWheels++;
      if (yFR < -0.20) dropWheels++;
      if (yRL < -0.20) dropWheels++;
      if (yRR < -0.20) dropWheels++;

      const frontY = (yFL + yFR) * 0.5;
      const rearY  = (yRL + yRR) * 0.5;
      const leftY  = (yFL + yRL) * 0.5;
      const rightY = (yFR + yRR) * 0.5;
      const avgWheelY = (yFL + yFR + yRL + yRR) * 0.25;
      const supportY = Math.min(centerSurf.y, avgWheelY);

      const targetCarPitch = Math.max(-0.62, Math.min(0.62, Math.atan2(frontY - rearY, 2.64)));
      const targetCarRoll  = Math.max(-0.62, Math.min(0.62, Math.atan2(rightY - leftY, 1.84)));
      const tiltSmooth = 1 - Math.exp(-4.8 * dt);

      const overCliff = dropWheels >= 2 || centerSurf.y < -0.18 || car.y < -0.06 || fallState.active;
      if (overCliff) {
        if (!fallState.active) {
          fallState.active = true;
          fallState.phase = 'falling';
          fallState.fallTimer = 0;
        }
        fallState.fallTimer += dt;

        // Плавная гравитация и мягкое заваливание кузова в пропасть
        car.vy = Math.max(-23.0, car.vy - 14.5 * dt);
        car.y += car.vy * dt;
        car.pitch += (targetCarPitch - car.pitch) * tiltSmooth;
        car.roll  += (targetCarRoll  - car.roll)  * tiltSmooth;

        if (car.y <= supportY) {
          car.y = supportY;
          if (centerSurf.ny < 0.84) {
            const slide = (1 - centerSurf.ny) * 12.0;
            car.x += centerSurf.nx * slide * dt;
            car.z += centerSurf.nz * slide * dt;
            car.vy = Math.min(0, car.vy * 0.88);
          } else {
            car.vy = 0;
          }
        }

        camState.shake = Math.max(camState.shake, Math.min(0.072, Math.abs(car.vy) * 0.0032));

        if (fallState.phase === 'falling' && (car.y <= -10.5 || fallState.fallTimer >= 1.55)) {
          fallState.phase = 'fading_out';
        }
      } else {
        const ySmooth = 1 - Math.exp(-12.0 * dt);
        car.y += (Math.min(0, supportY) - car.y) * ySmooth;
        car.vy = 0;
        car.pitch += ((dropWheels > 0 ? targetCarPitch * 0.45 : 0) - car.pitch) * tiltSmooth;
        car.roll  += ((dropWheels > 0 ? targetCarRoll  * 0.45 : 0) - car.roll)  * tiltSmooth;
      }
    }

    car.mesh.position.set(car.x, car.y, car.z);
    car.mesh.rotation.set(car.pitch, car.rotY, car.roll);

    steeringWheel.rotation.z = car.steerAngle * 1.15;
    for (const fp of car.frontPivots) fp.rotation.y = car.steerAngle * 0.44;
    const wheelSpin = (car.speed * dt) / (car.isSUV ? 0.36 : 0.32);
    for (const wm of car.wheelMeshes) wm.rotation.x -= wheelSpin;

    const speedRatio = Math.min(1, Math.abs(car.speed) / maxSpeed);
    speedNeedlePivot.rotation.z = 1.1 - speedRatio * 2.2;

    const wipe = Math.sin(totalTime * 2.6);
    const wipeAngle = -0.35 + (wipe * 0.5 + 0.5) * 1.15;
    wiperL.rotation.z = -wipeAngle;
    wiperR.rotation.z = -wipeAngle;

    updateCarLightsVisual(car);

    const smoothK = 1 - Math.exp(-5.5 * dt);
    camState.driveDist += Math.abs(car.speed) * dt;
    const accelDelta = (car.speed - camState.prevSpeed) / Math.max(0.008, dt);
    camState.prevSpeed = car.speed;

    const spdFactor = Math.min(1, Math.abs(car.speed) / 9);
    const targetPitch = Math.max(-0.045, Math.min(0.045, accelDelta * 0.0022));
    const targetRoll =
      -car.steerAngle * (car.speed / maxSpeed) * 0.048 +
      Math.sin(camState.driveDist * 0.24) * 0.009 * spdFactor;
    const targetLatX = car.steerAngle * (car.speed / maxSpeed) * 0.032;
    const targetBobY =
      (Math.sin(camState.driveDist * 0.42) * 0.015 +
       Math.sin(camState.driveDist * 0.17) * 0.010) * spdFactor;

    camState.pitch += (targetPitch - camState.pitch) * smoothK;
    camState.roll += (targetRoll - camState.roll) * smoothK;
    camState.latX += (targetLatX - camState.latX) * smoothK;
    camState.bobY += (targetBobY - camState.bobY) * smoothK;

    if (input.lookTouchId === null) camState.lookYaw *= Math.exp(-6.0 * dt);

    camState.shake *= Math.exp(-7.5 * dt);
    const shakeX = (Math.random() - 0.5) * camState.shake;
    const shakeY = (Math.random() - 0.5) * camState.shake;

    camera.position.set(-0.36 + camState.latX + shakeX, car.eyeY + camState.bobY + shakeY, 0.12);
    camera.rotation.set(camState.pitch, camState.lookYaw, camState.roll);

    player.x = car.x;
    player.y = car.y;
    player.z = car.z;
    focusX = car.x;
    focusZ = car.z;
    focusSpeed = car.speed;

    speedLabel = Math.round(Math.abs(car.speed) * 3.6) + ' КМ/Ч';
  }

  // ---------- ПЛАВНЫЙ FADE-ОVERLAY ПРИ ПАДЕНИИ И ВОЗВРАТ НА ПОСЛЕДНЮЮ БЕЗОПАСНУЮ ТОЧКУ ----------
  const activeY = (player.mode === 'car' && player.carIdx >= 0) ? cars[player.carIdx].y : player.y;

  if (fallState.phase === 'falling') {
    // По мере падения в туман экран начинает мягко темнеть ещё до основного затемнения
    const depthAlpha = Math.max(0, Math.min(0.32, (-activeY - 2.5) / 26.0));
    fallState.fadeAlpha += (depthAlpha - fallState.fadeAlpha) * (1 - Math.exp(-6.0 * dt));
    setFallFadeVisual(fallState.fadeAlpha);
  } else if (fallState.phase === 'fading_out') {
    fallState.fadeAlpha = Math.min(1, fallState.fadeAlpha + dt * 1.45);
    setFallFadeVisual(fallState.fadeAlpha);
    if (fallState.fadeAlpha >= 1) {
      feedbackFallImpact();
      respawnToLastSafeRoad();
      focusX = player.x;
      focusZ = player.z;
      looped = true;
      fallState.phase = 'holding';
      fallState.holdTimer = 0.28;
    }
  } else if (fallState.phase === 'holding') {
    fallState.holdTimer -= dt;
    setFallFadeVisual(1);
    if (fallState.holdTimer <= 0) {
      fallState.phase = 'fading_in';
    }
  } else if (fallState.phase === 'fading_in') {
    fallState.fadeAlpha = Math.max(0, fallState.fadeAlpha - dt * 1.25);
    setFallFadeVisual(fallState.fadeAlpha);
    if (fallState.fadeAlpha <= 0) {
      fallState.phase = 'none';
    }
  } else if (fallState.fadeAlpha > 0) {
    fallState.fadeAlpha = Math.max(0, fallState.fadeAlpha - dt * 2.0);
    setFallFadeVisual(fallState.fadeAlpha);
  }

  // Прогресс вдоль сплайновой трассы, запоминание безопасной точки и расход топлива до 0.90 км
  const nearRoad = findNearestRoadSample(focusX, focusZ, player.lastRoadIdx);
  player.lastRoadIdx = nearRoad.i;
  if (!fallState.active && fallState.phase === 'none' && activeY >= -0.05) {
    fallState.safeRoadIdx = nearRoad.i;
  }
  updateHUD(speedLabel, nearRoad.s / 1000);

  if (player.mode === 'car' && !player.storyFlags.carRefueled) {
    if (!player.storyFlags.fuelOutTriggered && nearRoad.s < GAME_CONSTANTS.FUEL_OUT_DIST) {
      const remainingRatio = Math.max(0, 1 - nearRoad.s / GAME_CONSTANTS.FUEL_OUT_DIST);
      player.fuel = Math.max(1, Math.ceil(28 * remainingRatio));
      updateFuelHUD();
    } else if (!player.storyFlags.fuelOutTriggered && nearRoad.s >= GAME_CONSTANTS.FUEL_OUT_DIST) {
      player.storyFlags.fuelOutTriggered = true;
      player.fuel = 0;
      input.gas = false;
      updateFuelHUD();
      feedbackFuelEmpty();
      showStorySubtitle('Бензин кончился... До АЗС около 100 метров, придется идти пешком.', 6000);
    }
  }

  if (!player.visitedGasStation && Math.hypot(focusX - (gasSample.x + 12), focusZ - gasSample.z) < 28) {
    player.visitedGasStation = true;
    showHint('АЗС-98 (1.0 КМ)', 3000);
  }

  // Зацикливание трассы
  if (player.mode === 'car' && player.carIdx >= 0 && nearRoad.i >= roadSamples.length - 8) {
    const car = cars[player.carIdx];
    car.x = 0;
    car.y = 0;
    car.vy = 0;
    car.pitch = 0;
    car.roll = 0;
    car.z = -16;
    car.rotY = 0;
    car.mesh.position.set(car.x, 0, car.z);
    car.mesh.rotation.set(0, 0, 0);
    player.lastRoadIdx = 8;
    fallState.safeRoadIdx = 8;
    player.visitedGasStation = false;
    looped = true;
    showHint('НОВЫЙ КРУГ ТРАССЫ');
  }

  // ---------- ОТПРАВКА СОСТОЯНИЯ ПО СЕТИ ----------
  if (netState.isConnected) {
    let isMoving = false;
    let brakeChanged = false;
    if (player.mode === 'car' && player.carIdx >= 0) {
      const c = cars[player.carIdx];
      isMoving = Math.abs(c.speed) > 0.12 || Math.abs(c.angVel) > 0.01;
      brakeChanged = c.braking !== netState.lastBrakeSent;
    } else {
      isMoving = player.walkSpeed > 0.1;
    }
    const sendInterval = isMoving ? 75 : 320;
    if (looped || brakeChanged || now - netState.lastSendTime >= sendInterval) {
      sendMyState(looped);
      netState.lastSendTime = now;
    }
  }

  // ---------- ОБНОВЛЕНИЕ ДРУЗЕЙ И ИХ МАШИН ----------
  const posSmooth = 1 - Math.exp(-10 * dt);
  const rotSmooth = 1 - Math.exp(-12 * dt);
  let nearestDist = Infinity;
  let sampleGap = 0;

  for (const [id, p] of netState.remotePlayers.entries()) {
    const age = (now - p.lastSeen) / 1000;
    if (age > 7.5) {
      if (p.carIdx >= 0 && cars[p.carIdx] && cars[p.carIdx].driverId === id) {
        cars[p.carIdx].driverId = null;
        cars[p.carIdx].speed = 0;
        cars[p.carIdx].angVel = 0;
        updateCarLightsVisual(cars[p.carIdx]);
      }
      scene.remove(p.char.root);
      netState.remotePlayers.delete(id);
      updateOnlineHUD();
      continue;
    }

    let fx;
    let fz;

    if (p.mode === 'car' && p.carIdx >= 0 && cars[p.carIdx]) {
      const c = cars[p.carIdx];
      if (c.driverId === id) {
        if (age < 1.5) {
          const damp = age > 0.5 ? Math.max(0, 1 - (age - 0.5)) : 1;
          c.predRotY += c.angVel * dt * damp;
          c.predX -= Math.sin(c.predRotY) * c.speed * dt * damp;
          c.predZ -= Math.cos(c.predRotY) * c.speed * dt * damp;
        }
        c.x += (c.predX - c.x) * posSmooth;
        c.z += (c.predZ - c.z) * posSmooth;

        let dRot = c.predRotY - c.rotY;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        c.rotY += dRot * rotSmooth;

        c.mesh.position.set(c.x, 0, c.z);
        c.mesh.rotation.set(0, c.rotY, 0);

        const ws = (c.speed * dt) / (c.isSUV ? 0.36 : 0.32);
        for (const wm of c.wheelMeshes) wm.rotation.x -= ws;
        for (const fp of c.frontPivots) fp.rotation.y = Math.max(-0.4, Math.min(0.4, c.angVel * 0.3));
        updateCarLightsVisual(c);
      }
      fx = c.x;
      fz = c.z;
    } else {
      p.char.root.position.x += (p.predX - p.char.root.position.x) * posSmooth;
      p.char.root.position.z += (p.predZ - p.char.root.position.z) * posSmooth;

      let dRot = p.predRotY - p.char.root.rotation.y;
      while (dRot > Math.PI) dRot -= Math.PI * 2;
      while (dRot < -Math.PI) dRot += Math.PI * 2;
      p.char.root.rotation.y += dRot * rotSmooth;

      if (p.speed > 0.2 && age < 0.8) {
        p.walkPhase += dt * 9.5;
        const swing = Math.sin(p.walkPhase) * 0.55;
        p.char.leftLegPivot.rotation.x = swing;
        p.char.rightLegPivot.rotation.x = -swing;
        p.char.leftArmPivot.rotation.x = -swing * 0.7;
        p.char.rightArmPivot.rotation.x = swing * 0.7;
      } else {
        p.char.leftLegPivot.rotation.x *= 0.8;
        p.char.rightLegPivot.rotation.x *= 0.8;
        p.char.leftArmPivot.rotation.x *= 0.8;
        p.char.rightArmPivot.rotation.x *= 0.8;
      }
      fx = p.char.root.position.x;
      fz = p.char.root.position.z;
    }

    const dist = Math.hypot(fx - focusX, fz - focusZ);
    if (dist < nearestDist) {
      nearestDist = dist;
      sampleGap = p.avgGap;
    }
  }

  updateFriendHUD(nearestDist, sampleGap);

  // ---------- ПУЛ СВЕТА, ЛУНА И ДИНАМИЧЕСКИЙ СНЕГ ----------
  if ((lightUpdateFrame++ % 3) === 0) {
    updateEnvLightPool(focusX, focusZ);
  }

  moonDisc.position.set(focusX + 42, 58, focusZ - 115);
  moonDisc.lookAt(focusX, 2, focusZ);

  updateWeather(focusX, focusZ, focusSpeed, totalTime, dt);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
