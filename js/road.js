// ==========================================
// СПЛАЙНОВАЯ ТРАССА, ОБОЧИНЫ, РАЗМЕТКА И ЗНАКИ
// ==========================================
import { GAME_CONSTANTS } from './state.js';
import { scene, makeSignTexture } from './engine.js';

const { ROAD_HALF_WIDTH, ROAD_STEP, ROAD_CELL, GAS_STATION_DIST, FALLEN_TREE_SPECS } = GAME_CONSTANTS;

const ROAD_WAYPOINTS = [
  new THREE.Vector3(   0, 0,    6),
  new THREE.Vector3(   0, 0,  -18),
  new THREE.Vector3(   0, 0,  -55),
  new THREE.Vector3(  35, 0, -115),
  new THREE.Vector3( 105, 0, -135),
  new THREE.Vector3( 150, 0, -100), // Разворот > 120° на юго-восток
  new THREE.Vector3( 170, 0,  -50), // Почти юг (~155° от старта)
  new THREE.Vector3( 220, 0,  -42), // Крутой левый поворот > 100°
  new THREE.Vector3( 248, 0,  -98),
  new THREE.Vector3( 225, 0, -195), // Район 1-го поваленного дерева
  new THREE.Vector3( 145, 0, -255),
  new THREE.Vector3( 110, 0, -340),
  new THREE.Vector3( 150, 0, -425),
  new THREE.Vector3( 185, 0, -505), // Выход на прямую к заправке
  new THREE.Vector3( 185, 0, -585), // Прямая у 1.00 км
  new THREE.Vector3( 185, 0, -675), // Прямая после заправки
  new THREE.Vector3( 185, 0, -745),
  new THREE.Vector3( 140, 0, -820),
  new THREE.Vector3(  60, 0, -830),
  new THREE.Vector3(  12, 0, -775), // 2-й крутой поворот > 125° на юго-запад
  new THREE.Vector3( -40, 0, -805), // Обратная шпилька > 105°
  new THREE.Vector3( -58, 0, -905), // Район 2-го поваленного дерева
  new THREE.Vector3( -15, 0, -995),
  new THREE.Vector3(  75, 0,-1030),
  new THREE.Vector3( 112, 0,-1115),
  new THREE.Vector3(  65, 0,-1200),
  new THREE.Vector3( -25, 0,-1210),
  new THREE.Vector3( -72, 0,-1155), // 3-й поворот > 120°
  new THREE.Vector3(-130, 0,-1195),
  new THREE.Vector3(-140, 0,-1310)
];

const roadCurve = new THREE.CatmullRomCurve3(ROAD_WAYPOINTS, false, 'catmullrom', 0.45);
export const ROAD_TOTAL_LEN = roadCurve.getLength();
const roadSampleCount = Math.floor(ROAD_TOTAL_LEN / ROAD_STEP);
const rawPts = roadCurve.getSpacedPoints(roadSampleCount);

export const roadSamples = [];
const roadGrid = new Map();

for (let i = 0; i < rawPts.length; i++) {
  const p = rawPts[i];
  const pPrev = rawPts[Math.max(0, i - 1)];
  const pNext = rawPts[Math.min(rawPts.length - 1, i + 1)];
  const dx = pNext.x - pPrev.x;
  const dz = pNext.z - pPrev.z;
  const len = Math.hypot(dx, dz) || 1;
  const tx = dx / len;
  const tz = dz / len;
  const rx = -tz;
  const rz = tx;
  const rotY = Math.atan2(-tx, -tz);
  const s = (i / roadSampleCount) * ROAD_TOTAL_LEN;

  const sample = { i, x: p.x, z: p.z, tx, tz, rx, rz, rotY, s };
  roadSamples.push(sample);

  const gx = Math.floor(p.x / ROAD_CELL);
  const gz = Math.floor(p.z / ROAD_CELL);
  const key = gx + ',' + gz;
  let list = roadGrid.get(key);
  if (!list) {
    list = [];
    roadGrid.set(key, list);
  }
  list.push(sample);
}

export function getRoadSampleAtDist(distMeters) {
  const clamped = Math.max(0, Math.min(ROAD_TOTAL_LEN, distMeters));
  const idx = Math.round((clamped / ROAD_TOTAL_LEN) * (roadSamples.length - 1));
  return roadSamples[idx];
}

export function minDistToRoad(x, z) {
  const gx = Math.floor(x / ROAD_CELL);
  const gz = Math.floor(z / ROAD_CELL);
  let bestSq = Infinity;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = roadGrid.get((gx + dx) + ',' + (gz + dz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const ddx = x - list[i].x;
        const ddz = z - list[i].z;
        const dSq = ddx * ddx + ddz * ddz;
        if (dSq < bestSq) bestSq = dSq;
      }
    }
  }
  return Math.sqrt(bestSq);
}

export function findNearestRoadSample(x, z, hintIdx = -1) {
  let bestIdx = 0;
  let bestSq = Infinity;
  if (hintIdx >= 0) {
    const start = Math.max(0, hintIdx - 40);
    const end = Math.min(roadSamples.length - 1, hintIdx + 40);
    for (let i = start; i <= end; i++) {
      const dx = x - roadSamples[i].x;
      const dz = z - roadSamples[i].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) {
        bestSq = dSq;
        bestIdx = i;
      }
    }
    if (bestSq < 900) return roadSamples[bestIdx];
  }
  for (let i = 0; i < roadSamples.length; i += 2) {
    const dx = x - roadSamples[i].x;
    const dz = z - roadSamples[i].z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestSq) {
      bestSq = dSq;
      bestIdx = i;
    }
  }
  return roadSamples[bestIdx];
}

export const gasSample = getRoadSampleAtDist(GAS_STATION_DIST);
export const gasStationCenter = { x: gasSample.x, z: gasSample.z, rotY: gasSample.rotY };

// Снежная земля и двор у домика
const groundMat = new THREE.MeshLambertMaterial({ color: 0xb7cbe0, flatShading: true });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(920, 2100), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(50, 0, -680);
scene.add(ground);

const yard = new THREE.Mesh(
  new THREE.PlaneGeometry(18, 22),
  new THREE.MeshLambertMaterial({ color: 0x99adc4, flatShading: true })
);
yard.rotation.x = -Math.PI / 2;
yard.position.set(0, 0.015, 11);
scene.add(yard);

function buildSplineRibbon(leftOff, rightOff, yLeft, yRight, colorHex, opts = {}) {
  const positions = [];
  const dashed = !!opts.dashed;
  const skipFn = opts.skipFn || null;
  const stepIdx = opts.stepIdx || 1;

  for (let i = 0; i < roadSamples.length - stepIdx; i += stepIdx) {
    const a = roadSamples[i];
    const b = roadSamples[i + stepIdx];
    if (dashed && Math.floor(a.s / 4.5) % 2 === 1) continue;
    if (skipFn && skipFn(a)) continue;

    const alx = a.x + a.rx * leftOff,  alz = a.z + a.rz * leftOff;
    const arx = a.x + a.rx * rightOff, arz = a.z + a.rz * rightOff;
    const blx = b.x + b.rx * leftOff,  blz = b.z + b.rz * leftOff;
    const brx = b.x + b.rx * rightOff, brz = b.z + b.rz * rightOff;

    positions.push(
      alx, yLeft,  alz,
      arx, yRight, arz,
      blx, yLeft,  blz,
      arx, yRight, arz,
      brx, yRight, brz,
      blx, yLeft,  blz
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const mat = opts.basic
    ? new THREE.MeshBasicMaterial({ color: colorHex })
    : new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);
  return mesh;
}

// Обочина, асфальт, разметка и сугробы
buildSplineRibbon(-(ROAD_HALF_WIDTH + 1.7), ROAD_HALF_WIDTH + 1.7, 0.02, 0.02, 0x889cb4);
buildSplineRibbon(-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.04, 0.04, 0x252d39);
buildSplineRibbon(-0.15, 0.15, 0.06, 0.06, 0xd4dfed, { dashed: true, basic: true });

buildSplineRibbon(-(ROAD_HALF_WIDTH + 3.1), -(ROAD_HALF_WIDTH + 1.6), 0.34, 0.02, 0xdce8f6, {
  stepIdx: 2,
  skipFn: (s) => s.s < 20 || Math.abs(s.s - FALLEN_TREE_SPECS[0].dist) < 22
});
buildSplineRibbon(ROAD_HALF_WIDTH + 1.6, ROAD_HALF_WIDTH + 3.1, 0.02, 0.34, 0xdce8f6, {
  stepIdx: 2,
  skipFn: (s) => s.s < 20 || Math.abs(s.s - GAS_STATION_DIST) < 34 || Math.abs(s.s - FALLEN_TREE_SPECS[1].dist) < 22
});

// Светоотражающие столбики и шевроны крутых поворотов
const postList = [];
const chevronList = [];
for (let i = 6; i < roadSamples.length - 6; i += 8) {
  const s = roadSamples[i];
  if (Math.abs(s.s - GAS_STATION_DIST) < 30) continue;
  const edge = ROAD_HALF_WIDTH + 1.05;
  postList.push({ x: s.x - s.rx * edge, z: s.z - s.rz * edge });
  postList.push({ x: s.x + s.rx * edge, z: s.z + s.rz * edge });

  const prev = roadSamples[i - 4];
  const next = roadSamples[i + 4];
  let dAng = next.rotY - prev.rotY;
  while (dAng > Math.PI) dAng -= Math.PI * 2;
  while (dAng < -Math.PI) dAng += Math.PI * 2;
  if (Math.abs(dAng) > 0.24) {
    const outerSide = dAng > 0 ? 1 : -1;
    chevronList.push({
      x: s.x + s.rx * outerSide * (ROAD_HALF_WIDTH + 1.5),
      z: s.z + s.rz * outerSide * (ROAD_HALF_WIDTH + 1.5),
      rotY: s.rotY,
      dirLeft: dAng > 0
    });
  }
}

const dummy = new THREE.Object3D();
const postBodyIM = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.14, 0.95, 0.14),
  new THREE.MeshLambertMaterial({ color: 0xc8d4e0, flatShading: true }),
  postList.length
);
const postTipIM = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.16, 0.16, 0.16),
  new THREE.MeshBasicMaterial({ color: 0xff6b35 }),
  postList.length
);
postBodyIM.frustumCulled = false;
postTipIM.frustumCulled = false;

postList.forEach((pt, idx) => {
  dummy.position.set(pt.x, 0.47, pt.z);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  postBodyIM.setMatrixAt(idx, dummy.matrix);
  dummy.position.set(pt.x, 0.85, pt.z);
  dummy.updateMatrix();
  postTipIM.setMatrixAt(idx, dummy.matrix);
});
scene.add(postBodyIM, postTipIM);

const chevTexL = makeSignTexture(['<<<'], { w: 128, h: 64, bg: '#d62828', fg: '#ffffff', border: '#ffffff', fontSizes: [44] });
const chevTexR = makeSignTexture(['>>>'], { w: 128, h: 64, bg: '#d62828', fg: '#ffffff', border: '#ffffff', fontSizes: [44] });
const chevPoleMat = new THREE.MeshLambertMaterial({ color: 0x6c7582, flatShading: true });

chevronList.forEach((ch, idx) => {
  if (idx % 2 === 1) return;
  const g = new THREE.Group();
  g.position.set(ch.x, 0, ch.z);
  g.rotation.y = ch.rotY;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5), chevPoleMat);
  pole.position.y = 0.9;
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.55, 0.08),
    new THREE.MeshBasicMaterial({ map: ch.dirLeft ? chevTexL : chevTexR })
  );
  board.position.y = 1.65;
  g.add(pole, board);
  scene.add(g);
});
