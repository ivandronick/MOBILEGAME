// ==========================================
// ОКРУЖЕНИЕ: 3 ВАРИАЦИИ ДЕРЕВЬЕВ (ЛЕС ВОКРУГ ДОМА, ТРОПЫ И ТРАССЫ) И ДВУХСЛОЙНЫЙ СНЕГ
// ==========================================
import { GAME_CONSTANTS, fallenClearZones } from './state.js';
import { scene, addCircleCollider, rand, mulberry32 } from './engine.js';
import {
  roadSamples,
  cabinPathSamples,
  minDistToRoad,
  minDistToCabinPath,
  gasSample
} from './road.js';
import { isOnFlatPlateau } from './location-ridge.js';

let snowNear = null;
let snowFar = null;

function isClearForTree(tx, tz) {
  const cab = GAME_CONSTANTS.CABIN_POS;
  const pk = GAME_CONSTANTS.PARKING_POCKET;
  const cl = GAME_CONSTANTS.CAR_LANTERN_POS;

  // 0) Не ставим деревья на стене хребта и над обрывом
  if (!isOnFlatPlateau(tx, tz, 4.5)) return false;

  // 1) Поляна дома, крыльцо, поленница и забор
  if (Math.hypot(tx - cab.x, tz - cab.z) < 7.4) return false;
  if (Math.hypot(tx - (cab.x + 2.6), tz - (cab.z + 0.3)) < 5.2) return false;

  // 2) Коридор лесной тропинки от дома к дороге
  if (minDistToCabinPath(tx, tz) < 2.65) return false;

  // 3) Парковочный карман с машиной и придорожный фонарь
  if (tx > pk.minX - 1.2 && tx < pk.maxX + 1.0 && tz > pk.minZ - 1.2 && tz < pk.maxZ + 1.2) return false;
  if (Math.hypot(tx - cl.x, tz - cl.z) < 2.3) return false;

  // 4) Южный хвост дороги (z = 6..32)
  if (tz >= 4 && tz <= 36 && Math.abs(tx) < GAME_CONSTANTS.ROAD_HALF_WIDTH + 3.4) return false;

  // 5) Основная трасса, АЗС и зоны поваленных деревьев
  if (minDistToRoad(tx, tz) < GAME_CONSTANTS.ROAD_HALF_WIDTH + 3.2) return false;
  if (Math.hypot(tx - (gasSample.x + 16), tz - gasSample.z) < 28) return false;
  for (let i = 0; i < fallenClearZones.length; i++) {
    const zc = fallenClearZones[i];
    if (Math.hypot(tx - zc.x, tz - zc.z) < zc.r) return false;
  }
  return true;
}

function pushTree(tx, tz, rng, spruceList, pineList, birchList) {
  const rType = rng();
  const rotY = rng() * Math.PI * 2;
  if (rType < 0.48) {
    const scale = 0.8 + rng() * 0.85;
    spruceList.push({ x: tx, z: tz, scale, rotY });
    addCircleCollider(tx, tz, 0.46 * scale);
  } else if (rType < 0.80) {
    const scale = 0.85 + rng() * 0.75;
    pineList.push({ x: tx, z: tz, scale, rotY });
    addCircleCollider(tx, tz, 0.42 * scale);
  } else {
    const scale = 0.8 + rng() * 0.65;
    birchList.push({ x: tx, z: tz, scale, rotY });
    addCircleCollider(tx, tz, 0.34 * scale);
  }
}

function buildForest() {
  const spruceList = [];
  const pineList = [];
  const birchList = [];

  // 1) Лес вдоль основной трассы
  for (let i = 2; i < roadSamples.length - 2; i += 2) {
    const s = roadSamples[i];
    for (const side of [-1, 1]) {
      if (rand() < 0.22) continue;
      const offset = GAME_CONSTANTS.ROAD_HALF_WIDTH + 4.0 + rand() * 24;
      const tx = s.x + s.rx * side * offset + (rand() - 0.5) * 4;
      const tz = s.z + s.rz * side * offset + (rand() - 0.5) * 4;
      if (!isClearForTree(tx, tz)) continue;
      pushTree(tx, tz, rand, spruceList, pineList, birchList);
    }
  }

  // 2) Плотный лесной массив вокруг дома в глубине леса и вдоль тропы
  const forestRand = mulberry32(2098);
  for (let gx = -66; gx <= 22; gx += 5.4) {
    for (let gz = -18; gz <= 40; gz += 5.4) {
      if (forestRand() < 0.18) continue;
      const tx = gx + (forestRand() - 0.5) * 3.8;
      const tz = gz + (forestRand() - 0.5) * 3.8;
      if (!isClearForTree(tx, tz)) continue;
      pushTree(tx, tz, forestRand, spruceList, pineList, birchList);
    }
  }

  // Обрамление тропинки елями и соснами по обе стороны, чтобы создать лесной коридор
  for (let i = 2; i < cabinPathSamples.length - 3; i += 3) {
    const p = cabinPathSamples[i];
    for (const side of [-1, 1]) {
      if (forestRand() < 0.2) continue;
      const offset = 3.0 + forestRand() * 2.1;
      const tx = p.x + p.rx * side * offset + (forestRand() - 0.5) * 0.9;
      const tz = p.z + p.rz * side * offset + (forestRand() - 0.5) * 0.9;
      if (!isClearForTree(tx, tz)) continue;
      pushTree(tx, tz, forestRand, spruceList, pineList, birchList);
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
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 1.15, 6), snowM, n), y: 4.9, rOff: 0.5 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(1.15, 2.0, 6), leafM, n), y: 5.8, rOff: 1.0 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(0.95, 1.35, 6), snowM, n), y: 6.25, rOff: 1.0 }
    ];
    parts.forEach(p => { p.im.frustumCulled = false; scene.add(p.im); });

    spruceList.forEach((t, i) => {
      dummy.scale.setScalar(t.scale);
      for (const p of parts) {
        dummy.position.set(t.x, p.y * t.scale, t.z);
        dummy.rotation.set(0, t.rotY + p.rOff, 0);
        dummy.updateMatrix();
        p.im.setMatrixAt(i, dummy.matrix);
      }
    });
  }

  // Вариация 2: Высокая северная сосна
  {
    const n = pineList.length;
    const trunkM = new THREE.MeshLambertMaterial({ color: 0x5c3824, flatShading: true });
    const leafM  = new THREE.MeshLambertMaterial({ color: 0x204233, flatShading: true });
    const snowM  = new THREE.MeshLambertMaterial({ color: 0xd9e7f5, flatShading: true });

    const trunkIM  = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.32, 6.2, 5), trunkM, n);
    const crown1IM = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 1.6, 6), leafM, n);
    const snow1IM  = new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 0.9, 6), snowM, n);
    const crown2IM = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 1.5, 6), leafM, n);
    const snow2IM  = new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 0.85, 6), snowM, n);
    const stubIM   = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), trunkM, n);

    [trunkIM, crown1IM, snow1IM, crown2IM, snow2IM, stubIM].forEach(im => {
      im.frustumCulled = false;
      scene.add(im);
    });

    pineList.forEach((t, i) => {
      const s = t.scale;
      dummy.scale.setScalar(s);

      dummy.position.set(t.x, 3.1 * s, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.updateMatrix();
      trunkIM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + Math.cos(t.rotY) * 0.45 * s, 3.6 * s, t.z - Math.sin(t.rotY) * 0.45 * s);
      dummy.rotation.set(0, t.rotY, 0.35);
      dummy.updateMatrix();
      stubIM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + Math.sin(t.rotY) * 0.25 * s, 5.4 * s, t.z + Math.cos(t.rotY) * 0.25 * s);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.updateMatrix();
      crown1IM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + Math.sin(t.rotY) * 0.25 * s, 5.85 * s, t.z + Math.cos(t.rotY) * 0.25 * s);
      dummy.updateMatrix();
      snow1IM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x - Math.sin(t.rotY) * 0.2 * s, 6.7 * s, t.z - Math.cos(t.rotY) * 0.2 * s);
      dummy.rotation.set(0, t.rotY + 0.7, 0);
      dummy.updateMatrix();
      crown2IM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x - Math.sin(t.rotY) * 0.2 * s, 7.12 * s, t.z - Math.cos(t.rotY) * 0.2 * s);
      dummy.updateMatrix();
      snow2IM.setMatrixAt(i, dummy.matrix);
    });
  }

  // Вариация 3: Зимняя береза в инее
  {
    const n = birchList.length;
    const whiteBark = new THREE.MeshLambertMaterial({ color: 0xd8dfe8, flatShading: true });
    const darkStripe = new THREE.MeshLambertMaterial({ color: 0x262b33, flatShading: true });
    const frostCanopy = new THREE.MeshLambertMaterial({ color: 0xc2d4e8, flatShading: true });

    const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.24, 5.2, 5), whiteBark, n);
    const band1IM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.21, 0.22, 0.28, 5), darkStripe, n);
    const band2IM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.18, 0.24, 5), darkStripe, n);
    const br1IM   = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.10, 2.2, 5), whiteBark, n);
    const br2IM   = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.09, 2.0, 5), whiteBark, n);
    const top1IM  = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.15, 0), frostCanopy, n);
    const top2IM  = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.95, 0), frostCanopy, n);

    [trunkIM, band1IM, band2IM, br1IM, br2IM, top1IM, top2IM].forEach(im => {
      im.frustumCulled = false;
      scene.add(im);
    });

    birchList.forEach((t, i) => {
      const s = t.scale;
      const c = Math.cos(t.rotY), sn = Math.sin(t.rotY);
      dummy.scale.setScalar(s);

      dummy.position.set(t.x, 2.6 * s, t.z);
      dummy.rotation.set(0, t.rotY, 0.04);
      dummy.updateMatrix();
      trunkIM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 1.3 * s, t.z);
      dummy.rotation.set(0, t.rotY, 0.04);
      dummy.updateMatrix();
      band1IM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 2.8 * s, t.z);
      dummy.updateMatrix();
      band2IM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + c * 0.55 * s, 4.4 * s, t.z - sn * 0.55 * s);
      dummy.rotation.set(0, t.rotY, -0.52);
      dummy.updateMatrix();
      br1IM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x - c * 0.5 * s, 4.8 * s, t.z + sn * 0.5 * s);
      dummy.rotation.set(0, t.rotY, 0.48);
      dummy.updateMatrix();
      br2IM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x + c * 0.95 * s, 5.4 * s, t.z - sn * 0.95 * s);
      dummy.rotation.set(0.3, t.rotY, 0.2);
      dummy.updateMatrix();
      top1IM.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x - c * 0.85 * s, 5.8 * s, t.z + sn * 0.85 * s);
      dummy.rotation.set(-0.2, t.rotY + 1, 0.4);
      dummy.updateMatrix();
      top2IM.setMatrixAt(i, dummy.matrix);
    });
  }
}

function createSnowLayer(count, spread, height, size, opacity) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spread;
    pos[i * 3 + 1] = Math.random() * height;
    pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
    phase[i] = Math.random() * Math.PI * 2;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xeaf4ff, size, transparent: true, opacity })
  );
  pts.frustumCulled = false;
  scene.add(pts);
  return { pts, pos, phase, count, spread, height };
}

function updateSnowLayer(layer, fx, fz, windX, windZ, fallSpeed, totalTime, dt, swirlAmp) {
  const half = layer.spread * 0.5;
  const pos = layer.pos;
  const ph = layer.phase;
  for (let i = 0; i < layer.count; i++) {
    const idx = i * 3;
    pos[idx]     += (windX + Math.sin(totalTime * 1.6 + ph[i]) * swirlAmp) * dt;
    pos[idx + 1] -= fallSpeed * dt;
    pos[idx + 2] += (windZ + Math.cos(totalTime * 1.3 + ph[i]) * swirlAmp) * dt;

    const rx = pos[idx] - fx;
    const rz = pos[idx + 2] - fz;
    if (rx > half) pos[idx] -= layer.spread;
    else if (rx < -half) pos[idx] += layer.spread;
    if (rz > half) pos[idx + 2] -= layer.spread;
    else if (rz < -half) pos[idx + 2] += layer.spread;
    if (pos[idx + 1] < 0) pos[idx + 1] += layer.height;
  }
  layer.pts.geometry.attributes.position.needsUpdate = true;
}

export function initEnvironment() {
  buildForest();
  snowNear = createSnowLayer(460, 34, 14, 0.19, 0.92);
  snowFar  = createSnowLayer(420, 68, 22, 0.12, 0.52);
}

export function updateWeather(focusX, focusZ, focusSpeed, totalTime, dt) {
  if (!snowNear || !snowFar) return;
  const windGust = 1.5 + Math.sin(totalTime * 0.35) * 1.4 + Math.sin(totalTime * 1.05) * 0.5;
  const windZ = 0.7 + Math.cos(totalTime * 0.27) * 0.9;
  updateSnowLayer(snowNear, focusX, focusZ, windGust, windZ, 2.3 + Math.abs(focusSpeed) * 0.04, totalTime, dt, 0.85);
  updateSnowLayer(snowFar,  focusX, focusZ, windGust * 1.5, windZ * 1.4, 1.8, totalTime, dt, 0.4);
}
