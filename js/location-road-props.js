// ==========================================
// ОБЪЕКТЫ ТРАССЫ: ПОВАЛЕННЫЕ ДЕРЕВЬЯ И УЛИЧНЫЕ ФОНАРИ
// ==========================================
import { GAME_CONSTANTS, fallenClearZones } from './state.js';
import {
  scene,
  registerEnvLight,
  addCircleCollider,
  localToWorld
} from './engine.js';
import { ROAD_TOTAL_LEN, getRoadSampleAtDist } from './road.js';

export function buildFallenTree(spec) {
  const s = getRoadSampleAtDist(spec.dist);
  const side = spec.side;
  const grp = new THREE.Group();
  grp.position.set(s.x, 0, s.z);
  grp.rotation.y = s.rotY;

  const barkMat = new THREE.MeshLambertMaterial({ color: 0x452d1d, flatShading: true });
  const woodCutMat = new THREE.MeshLambertMaterial({ color: 0xb58e63, flatShading: true });
  const pineMat = new THREE.MeshLambertMaterial({ color: 0x1b3a2f, flatShading: true });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xdce8f7, flatShading: true });

  const stumpX = side * 6.5;
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 1.25, 6), barkMat);
  stump.position.set(stumpX, 0.62, 0.4);
  const stumpCut = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 6), woodCutMat);
  stumpCut.position.set(stumpX, 1.25, 0.4);
  grp.add(stump, stumpCut);

  const startX = side * 6.2;
  const startZ = 0.25;
  const endX = -side * 1.25;
  const endZ = -0.95;
  const midX = (startX + endX) * 0.5;
  const midZ = (startZ + endZ) * 0.5;
  const trunkLen = Math.hypot(endX - startX, endZ - startZ);
  const trunkYaw = Math.atan2(endZ - startZ, endX - startX);

  const logPivot = new THREE.Group();
  logPivot.position.set(midX, 0.44, midZ);
  logPivot.rotation.y = -trunkYaw;

  const fallenLog = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.40, trunkLen, 6), barkMat);
  fallenLog.rotation.z = Math.PI / 2;
  const logSnow = new THREE.Mesh(new THREE.BoxGeometry(trunkLen * 0.85, 0.14, 0.44), snowMat);
  logSnow.position.set(0, 0.28, 0);
  logPivot.add(fallenLog, logSnow);

  for (const offset of [trunkLen * 0.18, trunkLen * 0.36, trunkLen * 0.48]) {
    const bough = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.7, 5), pineMat);
    bough.position.set(offset * (-side), 0.18, (offset % 2 === 0 ? 0.35 : -0.35));
    bough.rotation.z = side * 1.3;
    const bSnow = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.1, 5), snowMat);
    bSnow.position.set(offset * (-side), 0.48, (offset % 2 === 0 ? 0.3 : -0.3));
    bSnow.rotation.z = side * 1.3;
    logPivot.add(bough, bSnow);
  }

  grp.add(logPivot);
  scene.add(grp);

  const stW = localToWorld(s.x, s.z, s.rotY, stumpX, 0.4);
  addCircleCollider(stW.x, stW.z, 0.65);

  const steps = 8;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const lx = startX + (endX - startX) * t;
    const lz = startZ + (endZ - startZ) * t;
    const w = localToWorld(s.x, s.z, s.rotY, lx, lz);
    addCircleCollider(w.x, w.z, 0.48);
  }

  fallenClearZones.push({ x: s.x, z: s.z, r: 15 });
}

export function buildStreetLamps() {
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x4d5460, flatShading: true });
  const hoodLampMat = new THREE.MeshLambertMaterial({ color: 0x22262e, flatShading: true });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffb85c,
    transparent: true,
    opacity: 0.10,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });

  const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 6.4, 6);
  const armGeo = new THREE.CylinderGeometry(0.05, 0.06, 2.0, 5);
  const lampHoodGeo = new THREE.BoxGeometry(0.55, 0.14, 0.34);
  const bulbGeo = new THREE.BoxGeometry(0.38, 0.12, 0.22);
  const beamGeo = new THREE.ConeGeometry(2.8, 5.8, 7, 1, true);

  GAME_CONSTANTS.LAMP_DISTANCES.forEach((dist, idx) => {
    if (dist > ROAD_TOTAL_LEN - 25) return;
    const s = getRoadSampleAtDist(dist);
    const side = idx % 2 === 0 ? 1 : -1;
    const lx = side * (GAME_CONSTANTS.ROAD_HALF_WIDTH + 1.55);

    const lamp = new THREE.Group();
    const wBase = localToWorld(s.x, s.z, s.rotY, lx, 0);
    lamp.position.set(wBase.x, 0, wBase.z);
    lamp.rotation.y = s.rotY;

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 3.2;

    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(-side * 0.85, 6.35, 0);
    arm.rotation.z = side * 1.28;

    const headX = -side * 1.65;
    const hood = new THREE.Mesh(lampHoodGeo, hoodLampMat);
    hood.position.set(headX, 6.62, 0);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(headX, 6.53, 0);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(headX, 3.6, 0);

    lamp.add(pole, arm, hood, bulb, beam);
    scene.add(lamp);

    addCircleCollider(wBase.x, wBase.z, 0.25);

    const lightPos = localToWorld(s.x, s.z, s.rotY, lx + headX, 0);
    registerEnvLight(lightPos.x, 5.8, lightPos.z, 0xffb347, 1.9, 25);
  });
}
