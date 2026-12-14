// Контроллеры игрока: ходьба, вождение, посадка/выход и камера
const player = {
  mode: 'walk',
  carIdx: -1,
  x: 1.4,
  z: 15.2,
  yaw: 0.12,
  pitch: -0.02,
  walkSpeed: 0,
  walkPhase: 0,
  lastRoadIdx: 0
};

const camState = {
  roll: 0, pitch: 0, latX: 0, bobY: 0,
  lookYaw: 0, shake: 0, driveDist: 0, prevSpeed: 0
};

scene.add(camera);

function updateCarLightsVisual(car) {
  const occupied = car.driverId !== null;
  const isMine = car.driverId === MY_ID;
  car.headMat.color.setHex(occupied ? 0xffffcc : 0x5c584a);
  car.tailMat.color.setHex(car.braking ? 0xff2222 : (occupied ? 0x8a1515 : 0x441010));
  car.lightNear.intensity = isMine ? 2.2 : (occupied ? 1.5 : 0);
  car.driverAvatar.visible = occupied && !isMine;
}

function enterCar(idx) {
  const car = cars[idx];
  if (!car) return;
  if (car.driverId && car.driverId !== MY_ID) {
    UI.showHint('МАШИНА ЗАНЯТА ДРУГОМ');
    return;
  }

  player.mode = 'car';
  player.carIdx = idx;
  car.driverId = MY_ID;
  car.exteriorCabin.visible = false;

  Interior.root.position.y = car.isSUV ? 0.08 : 0;
  Interior.root.visible = true;
  car.mesh.add(Interior.root);
  car.mesh.add(camera);

  camState.roll = camState.pitch = camState.latX = camState.bobY = camState.lookYaw = 0;
  camState.prevSpeed = car.speed;

  UI.setMode('car');
  updateCarLightsVisual(car);
  UI.showHint('В САЛОНЕ: ' + car.name);
  Net.sendMyState(false);
}

function exitCar() {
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
  Interior.root.visible = false;

  player.mode = 'walk';
  player.carIdx = -1;
  player.x = sideX;
  player.z = sideZ;
  player.yaw = car.rotY;
  player.pitch = 0;

  Physics.resolvePlayer();
  scene.add(camera);
  UI.setMode('walk');
  updateCarLightsVisual(car);

  Net.sendCarPark(exitedIdx);
  Net.sendMyState(false);
}

function updateWalk(dt) {
  const look = Input.consumeLook();
  if (look.dx || look.dy) {
    player.yaw -= look.dx * 0.0055;
    player.pitch = Math.max(-0.55, Math.min(0.55, player.pitch - look.dy * 0.004));
  }

  const axis = Input.getWalkAxis();
  const walkMax = 5.4;
  const mag = Math.hypot(axis.fwd, axis.strafe);

  if (mag > 0.01) {
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    player.x += (-sinY * axis.fwd + cosY * axis.strafe) * walkMax * dt;
    player.z += (-cosY * axis.fwd - sinY * axis.strafe) * walkMax * dt;
    player.walkSpeed = walkMax * Math.min(1, mag);
    player.walkPhase += dt * 9.5 * Math.min(1, mag);
  } else {
    player.walkSpeed = 0;
  }

  Physics.resolvePlayer();

  const targetBob = player.walkSpeed > 0.1 ? Math.sin(player.walkPhase) * 0.055 : 0;
  camState.bobY += (targetBob - camState.bobY) * (1 - Math.exp(-12 * dt));
  camera.position.set(player.x, 1.66 + camState.bobY, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);

  Interact.updateWalkPrompt();
  UI.setSpeed('ПЕШКОМ');

  return { focusX: player.x, focusZ: player.z, focusSpeed: 0, isMoving: player.walkSpeed > 0.1, braking: false };
}

function updateDrive(dt) {
  const car = cars[player.carIdx];
  const look = Input.consumeLook();
  if (look.dx) {
    camState.lookYaw = Math.max(-0.95, Math.min(0.95, camState.lookYaw - look.dx * 0.0045));
  } else if (!Input.isLooking) {
    camState.lookYaw *= Math.exp(-6.0 * dt);
  }

  const axis = Input.getDriveAxis();
  const accel = car.isSUV ? 13.5 : 15.0;
  const maxSpeed = car.isSUV ? 26 : 29;
  const hasFuel = car.fuel > 0;

  if (axis.gas > 0.05 && hasFuel) car.speed += accel * axis.gas * dt;
  else if (axis.brake > 0.05) car.speed -= accel * 1.45 * axis.brake * dt;
  else car.speed *= Math.max(0, 1 - 1.15 * dt);

  car.speed = Math.max(-8.5, Math.min(maxSpeed, car.speed));
  car.braking = axis.brake > 0.05;

  car.steerAngle += (axis.steer - car.steerAngle) * (1 - Math.exp(-8.5 * dt));

  car.angVel = 0;
  if (Math.abs(car.speed) > 0.2) {
    const dir = car.speed >= 0 ? 1 : -1;
    const turnScale = Math.min(1, Math.abs(car.speed) / 5.5);
    car.angVel = car.steerAngle * 1.44 * dir * turnScale;
    car.rotY += car.angVel * dt;
  }

  car.x -= Math.sin(car.rotY) * car.speed * dt;
  car.z -= Math.cos(car.rotY) * car.speed * dt;
  Physics.resolveCar(car);

  car.mesh.position.set(car.x, 0, car.z);
  car.mesh.rotation.y = car.rotY;

  Interior.steeringWheel.rotation.z = car.steerAngle * 1.15;
  for (const fp of car.frontPivots) fp.rotation.y = car.steerAngle * 0.44;
  const wheelSpin = (car.speed * dt) / (car.isSUV ? 0.36 : 0.32);
  for (const wm of car.wheelMeshes) wm.rotation.x -= wheelSpin;

  const speedRatio = Math.min(1, Math.abs(car.speed) / maxSpeed);
  Interior.speedNeedlePivot.rotation.z = 1.1 - speedRatio * 2.2;

  const wipe = Math.sin(GameState.totalTime * 2.6);
  const wipeAngle = -0.35 + (wipe * 0.5 + 0.5) * 1.15;
  Interior.wiperL.rotation.z = -wipeAngle;
  Interior.wiperR.rotation.z = -wipeAngle;

  updateCarLightsVisual(car);

  const smoothK = 1 - Math.exp(-5.5 * dt);
  camState.driveDist += Math.abs(car.speed) * dt;
  const accelDelta = (car.speed - camState.prevSpeed) / Math.max(0.008, dt);
  camState.prevSpeed = car.speed;

  const spdFactor = Math.min(1, Math.abs(car.speed) / 9);
  const targetPitch = Math.max(-0.045, Math.min(0.045, accelDelta * 0.0022));
  const targetRoll = -car.steerAngle * (car.speed / maxSpeed) * 0.048 + Math.sin(camState.driveDist * 0.24) * 0.009 * spdFactor;
  const targetLatX = car.steerAngle * (car.speed / maxSpeed) * 0.032;
  const targetBobY = (Math.sin(camState.driveDist * 0.42) * 0.015 + Math.sin(camState.driveDist * 0.17) * 0.010) * spdFactor;

  camState.pitch += (targetPitch - camState.pitch) * smoothK;
  camState.roll += (targetRoll - camState.roll) * smoothK;
  camState.latX += (targetLatX - camState.latX) * smoothK;
  camState.bobY += (targetBobY - camState.bobY) * smoothK;

  camState.shake *= Math.exp(-8.5 * dt);
  const shakeX = (Math.random() - 0.5) * camState.shake;
  const shakeY = (Math.random() - 0.5) * camState.shake;

  camera.position.set(-0.36 + camState.latX + shakeX, car.eyeY + camState.bobY + shakeY, 0.12);
  camera.rotation.set(camState.pitch, camState.lookYaw, camState.roll);

  player.x = car.x;
  player.z = car.z;
  UI.setSpeed(Math.round(Math.abs(car.speed) * 3.6) + ' КМ/Ч');

  return {
    focusX: car.x,
    focusZ: car.z,
    focusSpeed: car.speed,
    isMoving: Math.abs(car.speed) > 0.12 || Math.abs(car.angVel) > 0.01,
    braking: car.braking
  };
}
