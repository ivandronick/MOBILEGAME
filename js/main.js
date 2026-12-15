// ==========================================
// ГЛАВНЫЙ ИГРОВОЙ ЦИКЛ И СБОРКА МОДУЛЕЙ
// ==========================================
import { GAME_CONSTANTS, player, camState, input, cars, netState } from './state.js';
import { scene, camera, renderer, moonDisc, updateEnvLightPool } from './engine.js';
import { roadSamples, gasSample, findNearestRoadSample } from './road.js';
import { initWorldLocations, worldLocations } from './world-locations.js';
import { getTerrainHeight } from './location-ridge.js';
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
import { feedbackFuelEmpty } from './feedback.js';

// Инициализация мира и сети
initWorldLocations();
initEnvironment();
initVehicles();
initCabinTrail();
initControls();
initNetwork();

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

  // ---------- РЕЖИМ: ВСТУПЛЕНИЕ С РАДИО ----------
  if (player.mode === 'intro') {
    camera.position.set(player.x, 1.66, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    updateInteractions();
  }

  // ---------- РЕЖИМ: ПЕШКОМ (АНАЛОГОВЫЙ ДЖОЙСТИК) ----------
  else if (player.mode === 'walk') {
    const keyF = (input.wFwd ? 1 : 0) - (input.wBack ? 1 : 0);
    const keyS = (input.wRight ? 1 : 0) - (input.wLeft ? 1 : 0);

    const moveF = keyF !== 0 ? keyF : -input.joyWalkY;
    const moveS = keyS !== 0 ? keyS : input.joyWalkX;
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
      player.walkPhase += dt * (4.5 + 5.0 * clampedMag);
    } else {
      player.walkSpeed = 0;
    }

    player.x += vx * dt;
    player.z += vz * dt;
    resolvePlayerCollisions();

    // Гравитация при сходе за левый обрыв + безопасный возврат на трассу
    const groundY = getTerrainHeight(player.x, player.z);
    if (groundY < -0.25 || player.y < -0.05) {
      player.vy -= 26.0 * dt;
      player.y += player.vy * dt;
      if (player.y < groundY) {
        player.y = groundY;
        player.vy = 0;
      }
      if (player.y <= -16.0) {
        const safeRoad = findNearestRoadSample(player.x, player.z, player.lastRoadIdx);
        player.x = safeRoad.x;
        player.z = safeRoad.z;
        player.y = 0;
        player.vy = 0;
        player.yaw = safeRoad.rotY;
        camState.shake = 0.14;
        looped = true;
        showHint('ОБРЫВ! ВОЗВРАТ НА ТРАССУ', 2600);
      }
    } else {
      player.y = 0;
      player.vy = 0;
    }

    const speedRatio = player.walkSpeed / walkMax;
    const targetBob = speedRatio > 0.05 ? Math.sin(player.walkPhase) * 0.055 * speedRatio : 0;
    camState.bobY += (targetBob - camState.bobY) * (1 - Math.exp(-12 * dt));
    camState.shake *= Math.exp(-8.5 * dt);
    const walkShakeY = (Math.random() - 0.5) * camState.shake;

    camera.position.set(player.x, player.y + 1.66 + camState.bobY + walkShakeY, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);

    focusX = player.x;
    focusZ = player.z;

    updateInteractions();

    let bestIdx = -1;
    let bestDist = 4.0;
    for (let i = 0; i < cars.length; i++) {
      const d = Math.hypot(cars[i].x - player.x, cars[i].z - player.z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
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

    if (player.fuel <= 0) {
      input.gas = false;
      if (input.brake) {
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
    car.braking = input.brake;

    const keySteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    let targetSteer = 0;
    if (keySteer !== 0) {
      targetSteer = keySteer;
    } else if (input.joySteerX !== 0) {
      const ax = Math.abs(input.joySteerX);
      targetSteer = -Math.sign(input.joySteerX) * Math.pow(ax, 1.15);
    }

    car.steerAngle += (targetSteer - car.steerAngle) * (1 - Math.exp(-11.0 * dt));

    car.angVel = 0;
    if (Math.abs(car.speed) > 0.2) {
      const dir = car.speed >= 0 ? 1 : -1;
      const turnScale = Math.min(1, Math.abs(car.speed) / 5.5);
      car.angVel = car.steerAngle * 1.44 * dir * turnScale;
      car.rotY += car.angVel * dt;
    }

    car.x -= Math.sin(car.rotY) * car.speed * dt;
    car.z -= Math.cos(car.rotY) * car.speed * dt;

    resolveCarCollisions(car);

    // Гравитация при вылете машины за левый обрыв + безопасный возврат на трассу
    const carGroundY = getTerrainHeight(car.x, car.z);
    if (carGroundY < -0.25 || car.y < -0.05) {
      car.vy -= 26.0 * dt;
      car.y += car.vy * dt;
      if (car.y < carGroundY) {
        car.y = carGroundY;
        car.vy = 0;
      }
      if (car.y <= -16.0) {
        const safeRoad = findNearestRoadSample(car.x, car.z, player.lastRoadIdx);
        car.x = safeRoad.x;
        car.z = safeRoad.z;
        car.y = 0;
        car.vy = 0;
        car.rotY = safeRoad.rotY;
        car.speed = 0;
        car.angVel = 0;
        camState.shake = 0.16;
        looped = true;
        showHint('ОБРЫВ! МАШИНА ВОЗВРАЩЕНА НА ТРАССУ', 2800);
      }
    } else {
      car.y = 0;
      car.vy = 0;
    }

    car.mesh.position.set(car.x, car.y, car.z);
    car.mesh.rotation.y = car.rotY;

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

    camState.shake *= Math.exp(-8.5 * dt);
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

  // Прогресс вдоль сплайновой трассы и расход топлива до 0.90 км (за 100 м до АЗС)
  const nearRoad = findNearestRoadSample(focusX, focusZ, player.lastRoadIdx);
  player.lastRoadIdx = nearRoad.i;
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
    car.z = -16;
    car.rotY = 0;
    car.mesh.position.set(car.x, 0, car.z);
    car.mesh.rotation.y = 0;
    player.lastRoadIdx = 8;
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
        c.mesh.rotation.y = c.rotY;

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
