// ==========================================
// ОКРУЖЕНИЕ: ГУСТОЙ ЛЕС (У ДОМА, ТРОПЫ И ТРАССЫ), ВАЛУНЫ И ДВУХСЛОЙНЫЙ СНЕГ
// ==========================================
import { GAME_CONSTANTS, fallenClearZones } from './state.js';
import { scene, addCircleCollider, queryCircleColliders, rand } from './engine.js';
import {
  roadSamples,
  trailSamples,
  minDistToRoad,
  minDistToTrail,
  isInCabinClearing,
  isInRoadTurnout,
  gasSample
} from './road.js';

let snowNear = null;
let snowFar = null;

function isClearForTree(tx, tz) {
  if (isInCabinClearing(tx, tz)) return false;
  if (minDistToTrail(tx, tz) < 3.0) return false;
  if (isInRoadTurnout(tx, tz)) return false;
  if (minDistToRoad(tx, tz) < GAME_CONSTANTS.ROAD_HALF_WIDTH + 3.1) return false;
  if (Math.hypot(tx - (gasSample.x + 16), tz - gasSample.z) < 28) return false;
  for (let i = 0; i < fallenClearZones.length; i++) {
    const zc = fallenClearZones[i];
    if (Math.hypot(tx - zc.x, tz - zc.z) < zc.r) return false;
  }
  return true;
}

function hasNearbyTree(tx, tz, minSpacing) {
  const nearby = queryCircleColliders(tx, tz);
  const minSq = minSpacing * minSpacing;
  for (let i = 0; i < nearby.length; i++) {
    const dx = tx - nearby[i].x;
    const dz = tz - nearby[i].z;
    if (dx * dx + dz * dz < minSq) return true;
  }
  return false;
}

function buildForest() {
  const spruceList = [];
  const pineList = [];
  const birchList = [];
  const rockList = [];

  function pushTree(tx, tz, checkSpacing = false, spruceBias = 0.46) {
    if (!isClearForTree(tx, tz)) return false;
    if (checkSpacing && hasNearbyTree(tx, tz, 2.5)) return false;

    const rType = rand();
    const rotY = rand() * Math.PI * 2;
    if (rType < spruceBias) {
      const scale = 0.85 + rand() * 0.85;
      spruceList.push({ x: tx, z: tz, scale, rotY });
      addCircleCollider(tx, tz, 0.46 * scale);
    } else if (rType < spruceBias + 0.34) {
      const scale = 0.9 + rand() * 0.75;
      pineList.push({ x: tx, z: tz, scale, rotY });
      addCircleCollider(tx, tz, 0.42 * scale);
    } else {
      const scale = 0.8 + rand() * 0.65;
      birchList.push({ x: tx, z: tz, scale, rotY });
      addCircleCollider(tx, tz, 0.34 * scale);
    }
    return true;
  }

  // 1) Основной лес вдоль всей трассы
  for (let i = 2; i < roadSamples.length - 2; i += 2) {
    const s = roadSamples[i];
    for (const side of [-1, 1]) {
      if (rand() < 0.22) continue;
      const offset = GAME_CONSTANTS.ROAD_HALF_WIDTH + 4.0 + rand() * 24;
      const tx = s.x + s.rx * side * offset + (rand() - 0.5) * 4;
      const tz = s.z + s.rz * side * offset + (rand() - 0.5) * 4;
      pushTree(tx, tz, false, 0.46);
    }
  }

  // 2) Плотная опушка вдоль обеих сторон лесной тропы
  for (let i = 2; i < trailSamples.length - 3; i += 2) {
    const s = trailSamples[i];
    for (const side of [-1, 1]) {
      const off1 = 3.2 + rand() * 2.6;
      const tx1 = s.x + s.rx * side * off1 + (rand() - 0.5) * 1.4;
      const tz1 = s.z + s.rz * side * off1 + (rand() - 0.5) * 1.4;
      pushTree(tx1, tz1, true, 0.58);

      if (rand() < 0.75) {
        const off2 = 6.2 + rand() * 5.2;
        const tx2 = s.x + s.rx * side * off2 + (rand() - 0.5) * 2.5;
        const tz2 = s.z + s.rz * side * off2 + (rand() - 0.5) * 2.5;
        pushTree(tx2, tz2, true, 0.54);
      }

      if (rand() < 0.26) {
        const roff = 2.45 + rand() * 1.8;
        const rx = s.x + s.rx * side * roff + (rand() - 0.5) * 0.9;
        const rz = s.z + s.rz * side * roff + (rand() - 0.5) * 0.9;
        if (!isInCabinClearing(rx, rz) && !isInRoadTurnout(rx, rz) && minDistToTrail(rx, rz) >= 2.2) {
          rockList.push({
            x: rx,
            z: rz,
            scale: 0.45 + rand() * 0.55,
            rotY: rand() * Math.PI * 2
          });
        }
      }
    }
  }

  // 3) Густой массив глухого леса вокруг дома
  const { x: cx, z: cz } = GAME_CONSTANTS.CABIN_POS;
  const gridStep = 5.4;
  for (let gx = cx - 36; gx <= -8; gx += gridStep) {
    for (let gz = -26; gz <= cz + 34; gz += gridStep) {
      if (rand() < 0.14) continue;
      const tx = gx + (rand() - 0.5) * 3.8;
      const tz = gz + (rand() - 0.5) * 3.8;
      pushTree(tx, tz, true, 0.56);
    }
  }

  const dummy = new THREE.Object3D();

  // Вариация 1: 3-ярусная заснеженная ель
  {
    const n = spruceList.length;
    const trunkM = new THREE.MeshLambertMaterial({ color: 0x3b261a, flatShading: true });
    const leafM  = new THREE.MeshLambertMaterial({ color: 0x19382d, flatShading: true });
    const snowM  = new THREE.MeshLambertMaterial({ color: 0xdbe8f7, flatShading: true });

    const parts = [
      { im: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.34, 2.2, 5), trunkM, n), y: 1.1, rOff: 0 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 2.6, 6), leafM, n), y: 2.7, rOff: 0 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(1.95, 1.3, 6), snowM, n), y: 3.35, rOff: 0 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(1.75, 2.3, 6), leafM, n), y: 4.3, rOff: 0.5 },
      { im: new THREE.Instanced
