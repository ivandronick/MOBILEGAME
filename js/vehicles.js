// ==========================================
// МАШИНЫ, САЛОН ОТ 1-ГО ЛИЦА, ПЕРСОНАЖ И КОЛЛИЗИИ
// ==========================================
import { GAME_CONSTANTS, cars, boxColliders, camState, player, netState } from './state.js';
import {
  scene,
  queryCircleColliders,
  circleVsCirclePush,
  circleVsAABBPush
} from './engine.js';
import { resolveMountainWallCollision } from './location-ridge.js';

// Модель персонажа (для мультиплеера и NPC)
export function createCharacterMesh(jacketHex) {
  const root = new THREE.Group();
  const jacketMat = new THREE.MeshLambertMaterial({ color: jacketHex, flatShading: true });
  const pantsMat = new THREE.MeshLambertMaterial({ color: 0x202633, flatShading: true });
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xe6be9e, flatShading: true });
  const hatMat = new THREE.MeshLambertMaterial({ color: 0x1e2229, flatShading: true });
  const scarfMat = new THREE.MeshLambertMaterial({ color: 0xb83333, flatShading: true });

  const legGeo = new THREE.BoxGeometry(0.18, 0.72, 0.2);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.13, 0.72, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.36;
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.13, 0.72, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.36;
  rightLegPivot.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.28), jacketMat);
  torso.position.y = 1.04;
  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.3), scarfMat);
  scarf.position.y = 1.38;

  const armGeo = new THREE.BoxGeometry(0.14, 0.56, 0.16);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.32, 1.3, 0);
  const leftArm = new THREE.Mesh(armGeo, jacketMat);
  leftArm.position.y = -0.26;
  leftArmPivot.add(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.32, 1.3, 0);
  const rightArm = new THREE.Mesh(armGeo, jacketMat);
  rightArm.position.y = -0.26;
  rightArmPivot.add(rightArm);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), skinMat);
  head.position.y = 1.56;
  const hat = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.14, 0.31), hatMat);
  hat.position.y = 1.72;

  root.add(leftLegPivot, rightLegPivot, torso, scarf, leftArmPivot, rightArmPivot, head, hat);
  return { root, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot };
}

function createDetailedCar(cfg, index) {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  group.position.set(cfg.x, 0, cfg.z);

  const paintMat = new THREE.MeshLambertMaterial({ color: cfg.color, flatShading: true });
  const darkTrimMat = new THREE.MeshLambertMaterial({ color: 0x1b1f26, flatShading: true });
  const bumperMat = new THREE.MeshLambertMaterial({ color: 0x7c8594, flatShading: true });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x152236, flatShading: true });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x141519, flatShading: true });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0x9aa4b2, flatShading: true });

  const bodyH = cfg.isSUV ? 0.62 : 0.54;
  const bodyY = cfg.isSUV ? 0.62 : 0.55;
  const cabinH = cfg.isSUV ? 0.66 : 0.56;
  const cabinZ = cfg.isSUV ? 0.25 : 0.18;
  const cabinLen = cfg.isSUV ? 2.15 : 1.85;

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.82, bodyH, 4.15), paintMat);
  lowerBody.position.set(0, bodyY, 0);
  group.add(lowerBody);

  const hoodRidge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 1.25), paintMat);
  hoodRidge.position.set(0, bodyY + bodyH / 2 + 0.02, -1.35);
  group.add(hoodRidge);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 0.08), darkTrimMat);
  grille.position.set(0, bodyY + 0.04, -2.08);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.22), bumperMat);
  frontBumper.position.set(0, 0.34, -2.14);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.22), bumperMat);
  rearBumper.position.set(0, 0.34, 2.14);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.35, 6), bumperMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(-0.55, 0.26, 2.18);
  group.add(grille, frontBumper, rearBumper, exhaust);

  const plateMat = new THREE.MeshBasicMaterial({ color: 0xdce4ed });
  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.04), plateMat);
  plateF.position.set(0, 0.34, -2.25);
  const plateR = plateF.clone();
  plateR.position.set(0, 0.56, 2.09);
  group.add(plateF, plateR);

  const headMat = new THREE.MeshBasicMaterial({ color: 0x6b6758 });
  const headL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), headMat);
  headL.position.set(-0.62, bodyY + 0.06, -2.08);
  const headR = headL.clone();
  headR.position.x = 0.62;
  const blinkMat = new THREE.MeshBasicMaterial({ color: 0xd9822b });
  const blinkL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.08), blinkMat);
  blinkL.position.set(-0.84, bodyY + 0.06, -2.07);
  const blinkR = blinkL.clone();
  blinkR.position.x = 0.84;
  group.add(headL, headR, blinkL, blinkR);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0x551212 });
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), tailMat);
  tailL.position.set(-0.62, bodyY + 0.07, 2.08);
  const tailR = tailL.clone();
  tailR.position.x = 0.62;
  group.add(tailL, tailR);

  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.12, 0.1);
  const mirrorL = new THREE.Mesh(mirrorGeo, darkTrimMat);
  mirrorL.position.set(-0.98, bodyY + bodyH / 2 + 0.14, -0.58);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 0.98;
  group.add(mirrorL, mirrorR);

  const exteriorCabin = new THREE.Group();
  const cabinTopY = bodyY + bodyH / 2;
  const cabinBox = new THREE.Mesh(new THREE.BoxGeometry(1.56, cabinH, cabinLen), glassMat);
  cabinBox.position.set(0, cabinTopY + cabinH / 2, cabinZ);
  const roofPlate = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, cabinLen - 0.1), paintMat);
  roofPlate.position.set(0, cabinTopY + cabinH + 0.02, cabinZ);
  exteriorCabin.add(cabinBox, roofPlate);

  const pillarGeo = new THREE.BoxGeometry(0.1, cabinH, 0.1);
  for (const sx of [-0.74, 0.74]) {
    for (const sz of [cabinZ - cabinLen / 2 + 0.08, cabinZ + 0.05, cabinZ + cabinLen / 2 - 0.08]) {
      const p = new THREE.Mesh(pillarGeo, paintMat);
      p.position.set(sx, cabinTopY + cabinH / 2, sz);
      exteriorCabin.add(p);
    }
  }

  if (cfg.isSUV) {
    const rackY = cabinTopY + cabinH + 0.14;
    const barGeo = new THREE.BoxGeometry(1.38, 0.05, 0.06);
    const railGeo = new THREE.BoxGeometry(0.05, 0.06, 1.5);
    for (const rz of [-0.45, 0.25, 0.95]) {
      const b = new THREE.Mesh(barGeo, darkTrimMat);
      b.position.set(0, rackY, rz);
      exteriorCabin.add(b);
    }
    for (const rx of [-0.66, 0.66]) {
      const r = new THREE.Mesh(railGeo, darkTrimMat);
      r.position.set(rx, rackY, 0.25);
      exteriorCabin.add(r);
    }
  }
  group.add(exteriorCabin);

  const driverAvatar = new THREE.Group();
  const drvHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.26, 0.26),
    new THREE.MeshLambertMaterial({ color: 0xe6be9e, flatShading: true })
  );
  drvHead.position.set(-0.36, cabinTopY + 0.36, 0.08);
  const drvHat = new THREE.Mesh(
    new THREE.BoxGeometry(0.29, 0.12, 0.29),
    new THREE.MeshLambertMaterial({ color: 0x1d222b, flatShading: true })
  );
  drvHat.position.set(-0.36, cabinTopY + 0.51, 0.08);
  driverAvatar.add(drvHead, drvHat);
  driverAvatar.visible = false;
  group.add(driverAvatar);

  const wheelRadius = cfg.isSUV ? 0.36 : 0.32;
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.24, 9);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wheelRadius * 0.52, wheelRadius * 0.52, 0.26, 6);
  hubGeo.rotateZ(Math.PI / 2);

  const frontPivots = [];
  const wheelMeshes = [];
  const wheelCoords = [
    { x: -0.92, z: -1.32, front: true },
    { x:  0.92, z: -1.32, front: true },
    { x: -0.92, z:  1.32, front: false },
    { x:  0.92, z:  1.32, front: false }
  ];
  for (const wc of wheelCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(wc.x, wheelRadius, wc.z);
    const wGroup = new THREE.Group();
    wGroup.add(new THREE.Mesh(wheelGeo, tireMat), new THREE.Mesh(hubGeo, rimMat));
    pivot.add(wGroup);
    group.add(pivot);
    wheelMeshes.push(wGroup);
    if (wc.front) frontPivots.push(pivot);
  }

  const lightNear = new THREE.PointLight(0xfff1cc, 0, 26);
  lightNear.position.set(0, 1.05, -5.8);
  group.add(lightNear);

  scene.add(group);

  return {
    id: index,
    name: cfg.name,
    color: cfg.color,
    isSUV: cfg.isSUV,
    eyeY: cfg.isSUV ? 1.34 : 1.24,
    mesh: group,
    exteriorCabin,
    driverAvatar,
    headMat,
    tailMat,
    lightNear,
    frontPivots,
    wheelMeshes,
    x: cfg.x,
    y: 0,
    vy: 0,
    z: cfg.z,
    rotY: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    angVel: 0,
    steerAngle: 0,
    braking: false,
    predX: cfg.x,
    predZ: cfg.z,
    predRotY: 0,
    driverId: null
  };
}

// Салон от 1-го лица
export const fpInterior = new THREE.Group();
const intDashMat = new THREE.MeshLambertMaterial({ color: 0x1a1e26, flatShading: true });
const intTrimMat = new THREE.MeshLambertMaterial({ color: 0x262c38, flatShading: true });

const fpDash = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.34, 0.56), intDashMat);
fpDash.position.set(0, 0.80, -0.56);
const fpHoodCover = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.28), intTrimMat);
fpHoodCover.position.set(-0.36, 1.00, -0.44);
fpInterior.add(fpDash, fpHoodCover);

const gaugeBg = new THREE.Mesh(
  new THREE.PlaneGeometry(0.48, 0.13),
  new THREE.MeshBasicMaterial({ color: 0x0b2618 })
);
gaugeBg.position.set(-0.36, 0.99, -0.295);
gaugeBg.rotation.x = -0.18;

export const speedNeedlePivot = new THREE.Group();
speedNeedlePivot.position.set(-0.46, 0.96, -0.29);
speedNeedlePivot.rotation.x = -0.18;
const speedNeedle = new THREE.Mesh(
  new THREE.BoxGeometry(0.012, 0.085, 0.008),
  new THREE.MeshBasicMaterial({ color: 0xff5533 })
);
speedNeedle.position.y = 0.035;
speedNeedlePivot.add(speedNeedle);

const gaugeGlowStrip = new THREE.Mesh(
  new THREE.PlaneGeometry(0.18, 0.04),
  new THREE.MeshBasicMaterial({ color: 0x28d174 })
);
gaugeGlowStrip.position.set(-0.24, 0.99, -0.293);
gaugeGlowStrip.rotation.x = -0.18;
fpInterior.add(gaugeBg, speedNeedlePivot, gaugeGlowStrip);

const radioBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.06), intTrimMat);
radioBox.position.set(0.06, 0.86, -0.28);
const radioScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(0.16, 0.045),
  new THREE.MeshBasicMaterial({ color: 0xff9f38 })
);
radioScreen.position.set(0.04, 0.86, -0.248);
const shifter = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.34, 6), intTrimMat);
shifter.position.set(0.04, 0.66, -0.12);
shifter.rotation.x = 0.18;
const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), new THREE.MeshLambertMaterial({ color: 0x111111 }));
shiftKnob.position.set(0.04, 0.83, -0.09);
fpInterior.add(radioBox, radioScreen, shifter, shiftKnob);

const fpPillarGeo = new THREE.BoxGeometry(0.085, 0.78, 0.085);
const fpPillarL = new THREE.Mesh(fpPillarGeo, intDashMat);
fpPillarL.position.set(-0.77, 1.28, -0.58);
fpPillarL.rotation.x = 0.44;
const fpPillarR = fpPillarL.clone();
fpPillarR.position.x = 0.77;
const fpRoofBar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.12, 0.42), intDashMat);
fpRoofBar.position.set(0, 1.56, -0.32);
const rearMirror = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.04), intTrimMat);
rearMirror.position.set(0, 1.43, -0.46);
fpInterior.add(fpPillarL, fpPillarR, fpRoofBar, rearMirror);

export const steeringWheel = new THREE.Group();
steeringWheel.position.set(-0.36, 0.96, -0.21);
steeringWheel.rotation.x = -0.32;
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x12141a, flatShading: true });
steeringWheel.add(
  new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.021, 6, 14), wheelMat),
  new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.034, 0.022), intTrimMat),
  new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.16, 0.022), intTrimMat),
  new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 8).rotateX(Math.PI / 2), wheelMat)
);
fpInterior.add(steeringWheel);

const wiperMat = new THREE.MeshBasicMaterial({ color: 0x0b0d12 });
export const wiperL = new THREE.Group();
wiperL.position.set(-0.50, 0.96, -0.82);
wiperL.rotation.x = 0.42;
const wiperBladeL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.48, 0.015), wiperMat);
wiperBladeL.position.y = 0.24;
wiperL.add(wiperBladeL);

export const wiperR = new THREE.Group();
wiperR.position.set(0.12, 0.96, -0.82);
wiperR.rotation.x = 0.42;
const wiperBladeR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.48, 0.015), wiperMat);
wiperBladeR.position.y = 0.24;
wiperR.add(wiperBladeR);
fpInterior.add(wiperL, wiperR);

const fpLightFar = new THREE.PointLight(0xdceaff, 1.55, 46);
fpLightFar.position.set(0, 1.4, -19);
const cabinGlow = new THREE.PointLight(0x38b870, 0.42, 2.0);
cabinGlow.position.set(-0.36, 1.06, -0.18);
fpInterior.add(fpLightFar, cabinGlow);
fpInterior.visible = false;

export function initVehicles() {
  GAME_CONSTANTS.CAR_CONFIGS.forEach((cfg, idx) => {
    cars.push(createDetailedCar(cfg, idx));
  });
}

export function updateCarLightsVisual(car) {
  const occupied = car.driverId !== null;
  const isMine = car.driverId === netState.myId;
  car.headMat.color.setHex(occupied ? 0xffffcc : 0x5c584a);
  car.tailMat.color.setHex(car.braking ? 0xff2222 : (occupied ? 0x8a1515 : 0x441010));
  car.lightNear.intensity = isMine ? 2.2 : (occupied ? 1.5 : 0);
  car.driverAvatar.visible = occupied && !isMine;
}

export function getCarSpheres(car) {
  const s = Math.sin(car.rotY);
  const c = Math.cos(car.rotY);
  const off = 1.15;
  const r = 0.92;
  return [
    { x: car.x - s * off, z: car.z - c * off, r },
    { x: car.x + s * off, z: car.z + c * off, r }
  ];
}

export function resolveCarCollisions(car) {
  const fwdX = -Math.sin(car.rotY);
  const fwdZ = -Math.cos(car.rotY);
  let maxImpact = 0;

  function applyHit(hit) {
    if (!hit) return;
    car.x += hit.px;
    car.z += hit.pz;
    const vx = fwdX * car.speed;
    const vz = fwdZ * car.speed;
    const into = -(vx * hit.nx + vz * hit.nz);
    if (into > 0) {
      maxImpact = Math.max(maxImpact, into);
      const factor = Math.max(0.1, 1 - (into / (Math.abs(car.speed) + 0.1)) * 0.85);
      car.speed *= factor;
      if (into > 4.5) car.speed *= -0.18;
    }
  }

  const nearby = queryCircleColliders(car.x, car.z);
  let spheres = getCarSpheres(car);
  for (let i = 0; i < nearby.length; i++) {
    const t = nearby[i];
    if (Math.abs(t.z - car.z) > 8 || Math.abs(t.x - car.x) > 8) continue;
    for (const sp of spheres) {
      const hit = circleVsCirclePush(sp.x, sp.z, sp.r, t.x, t.z, t.r);
      if (hit) {
        applyHit(hit);
        spheres = getCarSpheres(car);
      }
    }
  }

  for (let i = 0; i < boxColliders.length; i++) {
    const box = boxColliders[i];
    for (const sp of spheres) {
      const hit = circleVsAABBPush(sp.x, sp.z, sp.r, box);
      if (hit) {
        applyHit(hit);
        spheres = getCarSpheres(car);
      }
    }
  }

  for (let j = 0; j < cars.length; j++) {
    if (j === car.id) continue;
    const other = cars[j];
    if (Math.abs(other.z - car.z) > 6 || Math.abs(other.x - car.x) > 6) continue;
    const otherSpheres = getCarSpheres(other);
    for (const sp of spheres) {
      for (const osp of otherSpheres) {
        const hit = circleVsCirclePush(sp.x, sp.z, sp.r, osp.x, osp.z, osp.r);
        if (hit) {
          applyHit(hit);
          spheres = getCarSpheres(car);
        }
      }
    }
  }

  // Точная 2-проходная коллизия с визуальной скалой горного хребта справа
  for (let pass = 0; pass < 2; pass++) {
    let anyHit = false;
    spheres = getCarSpheres(car);
    for (const sp of spheres) {
      const wallHit = resolveMountainWallCollision(sp.x, sp.z, sp.r + 0.22);
      if (wallHit) {
        applyHit(wallHit);
        anyHit = true;
      }
    }
    if (!anyHit) break;
  }

  if (maxImpact > 2.2) {
    camState.shake = Math.min(0.11, camState.shake + maxImpact * 0.009);
  }
}

export function resolvePlayerCollisions() {
  const pr = 0.42;
  const nearby = queryCircleColliders(player.x, player.z);
  for (let i = 0; i < nearby.length; i++) {
    const t = nearby[i];
    const hit = circleVsCirclePush(player.x, player.z, pr, t.x, t.z, t.r);
    if (hit) {
      player.x += hit.px;
      player.z += hit.pz;
    }
  }
  for (let i = 0; i < boxColliders.length; i++) {
    const hit = circleVsAABBPush(player.x, player.z, pr, boxColliders[i]);
    if (hit) {
      player.x += hit.px;
      player.z += hit.pz;
    }
  }
  for (const car of cars) {
    if (Math.abs(car.z - player.z) > 5 || Math.abs(car.x - player.x) > 5) continue;
    for (const sp of getCarSpheres(car)) {
      const hit = circleVsCirclePush(player.x, player.z, pr, sp.x, sp.z, sp.r);
      if (hit) {
        player.x += hit.px;
        player.z += hit.pz;
      }
    }
  }

  // Точная 2-проходная коллизия с визуальной скалой горного хребта справа (с запасом под камеру)
  for (let pass = 0; pass < 2; pass++) {
    const wallHit = resolveMountainWallCollision(player.x, player.z, pr + 0.28);
    if (!wallHit) break;
    player.x += wallHit.px;
    player.z += wallHit.pz;
  }
}
