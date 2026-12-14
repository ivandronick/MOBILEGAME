// ==========================================
// СПЛАЙНОВАЯ ТРАССА, ЛЕСНАЯ ТРОПА ОТ ДОМА, КАРМАН ДЛЯ МАШИНЫ, РАЗМЕТКА И ЗНАКИ
// ==========================================
import { GAME_CONSTANTS } from './state.js';
import { scene, makeSignTexture } from './engine.js';

const {
  ROAD_HALF_WIDTH,
  ROAD_STEP,
  ROAD_CELL,
  GAS_STATION_DIST,
  FALLEN_TREE_SPECS,
  CABIN_POS,
  CABIN_PATH_WAYPOINTS,
  CAR_CONFIGS
} = GAME_CONSTANTS;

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

// ==========================================
// СПЛАЙНОВАЯ ЛЕСНАЯ ТРОПА ОТ ДОМА К ДОРОГЕ И МАШИНЕ
// ==========================================
const cabinPathCurve = new THREE.CatmullRomCurve3(
  CABIN_PATH_WAYPOINTS.map((p) => new THREE.Vector3(p.x, 0, p.z)),
  false,
  'catmullrom',
  0.5
);
export const CABIN_PATH_LEN = cabinPathCurve.getLength();
const cabinPathCount = Math.max(28, Math.floor(CABIN_PATH_LEN / 0.9));
const rawPathPts = cabinPathCurve.getSpacedPoints(cabinPathCount);

export const cabinPathSamples = [];
for (let i = 0; i < rawPathPts.length; i++) {
  const p = rawPathPts[i];
  const pPrev = rawPathPts[Math.max(0, i - 1)];
  const pNext = rawPathPts[Math.min(rawPathPts.length - 1, i + 1)];
  const dx = pNext.x - pPrev.x;
  const dz = pNext.z - pPrev.z;
  const len = Math.hypot(dx, dz) || 1;
  const tx = dx / len;
  const tz = dz / len;
  const rx = -tz;
  const rz = tx;
  const rotY = Math.atan2(-tx, -tz);
  const s = (i / cabinPathCount) * CABIN_PATH_LEN;
  cabinPathSamples.push({ i, x: p.x, z: p.z, tx, tz, rx, rz, rotY, s });
}

export function getCabinPathSampleAtDist(distMeters) {
  const clamped = Math.max(0, Math.min(CABIN_PATH_LEN, distMeters));
  const idx = Math.round((clamped / CABIN_PATH_LEN) * (cabinPathSamples.length - 1));
  return cabinPathSamples[idx];
}

export function minDistToCabinPath(x, z) {
  let bestSq = Infinity;
  for (let i = 0; i < cabinPathSamples.length; i++) {
    const dx = x - cabinPathSamples[i].x;
    const dz = z - cabinPathSamples[i].z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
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

// Снежная земля
const groundMat = new THREE.MeshLambertMaterial({ color: 0xb7cbe0, flatShading: true });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(920, 2100), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(50, 0, -680);
scene.add(ground);

// Расчищенная снежная поляна у дома в глубине леса
const cabinYard = new THREE.Mesh(
  new THREE.CircleGeometry(5.8, 12),
  new THREE.MeshLambertMaterial({ color: 0x93a8c0, flatShading: true })
);
cabinYard.rotation.x = -Math.PI / 2;
cabinYard.position.set(CABIN_POS.x + 1.4, 0.015, CABIN_POS.z + 0.3);
scene.add(cabinYard);

function buildRibbonFromSamples(samples, leftOff, rightOff, yLeft, yRight, colorHex, opts = {}) {
  const positions = [];
  const dashed = !!opts.dashed;
  const skipFn = opts.skipFn || null;
  const stepIdx = opts.stepIdx || 1;

  for (let i = 0; i < samples.length - stepIdx; i += stepIdx) {
    const a = samples[i];
    const b = samples[i + stepIdx];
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

// Основная трасса: обочина, асфальт, разметка и сугробы
buildRibbonFromSamples(roadSamples, -(ROAD_HALF_WIDTH + 1.7), ROAD_HALF_WIDTH + 1.7, 0.02, 0.02, 0x889cb4);
buildRibbonFromSamples(roadSamples, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.04, 0.04, 0x252d39);
buildRibbonFromSamples(roadSamples, -0.15, 0.15, 0.06, 0.06, 0xd4dfed, { dashed: true, basic: true });

buildRibbonFromSamples(roadSamples, -(ROAD_HALF_WIDTH + 3.1), -(ROAD_HALF_WIDTH + 1.6), 0.34, 0.02, 0xdce8f6, {
  stepIdx: 2,
  skipFn: (s) => s.s < 23 || Math.abs(s.s - FALLEN_TREE_SPECS[0].dist) < 22
});
buildRibbonFromSamples(roadSamples, ROAD_HALF_WIDTH + 1.6, ROAD_HALF_WIDTH + 3.1, 0.02, 0.34, 0xdce8f6, {
  stepIdx: 2,
  skipFn: (s) => s.s < 20 || Math.abs(s.s - GAS_STATION_DIST) < 34 || Math.abs(s.s - FALLEN_TREE_SPECS[1].dist) < 22
});

// Визуальное продолжение трассы на юг (z = 6..32) — задел под будущую дорогу в гору и туннель
{
  const tailLen = 26;
  const tailZ = 6 + tailLen * 0.5;
  const tailShoulder = new THREE.Mesh(
    new THREE.PlaneGeometry((ROAD_HALF_WIDTH + 1.7) * 2, tailLen),
    new THREE.MeshLambertMaterial({ color: 0x889cb4, flatShading: true })
  );
  tailShoulder.rotation.x = -Math.PI / 2;
  tailShoulder.position.set(0, 0.02, tailZ);

  const tailAsphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, tailLen),
    new THREE.MeshLambertMaterial({ color: 0x252d39, flatShading: true })
  );
  tailAsphalt.rotation.x = -Math.PI / 2;
  tailAsphalt.position.set(0, 0.04, tailZ);
  scene.add(tailShoulder, tailAsphalt);

  const dashMat = new THREE.MeshBasicMaterial({ color: 0xd4dfed });
  for (const dz of [10, 19, 28]) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 4.4), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.06, dz);
    scene.add(dash);
  }

  const bankMat = new THREE.MeshLambertMaterial({ color: 0xdce8f6, flatShading: true });
  for (const side of [-1, 1]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, tailLen), bankMat);
    bank.position.set(side * (ROAD_HALF_WIDTH + 2.35), 0.14, tailZ);
    scene.add(bank);
  }
}

// ==========================================
// ОБОЧИННЫЙ КАРМАН ДЛЯ МАШИНЫ + СЛЕДЫ КОЛЁС НА СНЕГУ
// ==========================================
{
  const slices = [
    { z:   3.6, xL:  -7.3, xR: -5.5 },
    { z:   1.4, xL: -10.3, xR: -5.5 },
    { z: -10.0, xL: -10.3, xR: -5.5 },
    { z: -12.8, xL:  -7.3, xR: -5.5 }
  ];
  const y = 0.022;
  const pos = [];
  for (let i = 0; i < slices.length - 1; i++) {
    const a = slices[i];
    const b = slices[i + 1];
    pos.push(
      a.xL, y, a.z,  a.xR, y, a.z,  b.xL, y, b.z,
      a.xR, y, a.z,  b.xR, y, b.z,  b.xL, y, b.z
    );
  }
  const pocketGeo = new THREE.BufferGeometry();
  pocketGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pocketGeo.computeVertexNormals();
  const pocketMesh = new THREE.Mesh(
    pocketGeo,
    new THREE.MeshLambertMaterial({ color: 0x7b90a8, flatShading: true })
  );
  scene.add(pocketMesh);

  // Следы шин в снегу от припаркованной машины
  const mainCar = CAR_CONFIGS[0];
  if (mainCar) {
    const rutGroup = new THREE.Group();
    rutGroup.position.set(mainCar.x, 0.036, mainCar.z);
    rutGroup.rotation.y = mainCar.rotY || 0;
    const rutMat = new THREE.MeshLambertMaterial({ color: 0x4e5f73, flatShading: true });
    for (const rx of [-0.74, 0.74]) {
      const rut = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 6.6), rutMat);
      rut.rotation.x = -Math.PI / 2;
      rut.position.set(rx, 0, 0.35);
      rutGroup.add(rut);
    }
    scene.add(rutGroup);
  }
}

// ==========================================
// ГЕОМЕТРИЯ ЛЕСНОЙ ТРОПЫ (УТОПТАННЫЙ СНЕГ, КОЛЕЯ, СУГРОБЫ ПО КРАЯМ)
// ==========================================
buildRibbonFromSamples(cabinPathSamples, -1.08, 1.08, 0.024, 0.024, 0x7d92ab);
buildRibbonFromSamples(cabinPathSamples, -0.44, 0.44, 0.032, 0.032, 0x62758c);
buildRibbonFromSamples(cabinPathSamples, -1.85, -1.04, 0.22, 0.024, 0xdce8f6, {
  skipFn: (s) => s.s < 2.2 || s.s > CABIN_PATH_LEN - 3.2
});
buildRibbonFromSamples(cabinPathSamples, 1.04, 1.85, 0.024, 0.22, 0xdce8f6, {
  skipFn: (s) => s.s < 2.2 || s.s > CABIN_PATH_LEN - 3.2
});

// Светоотражающие столбики и шевроны крутых поворотов
const postList = [];
const chevronList = [];
for (let i = 6; i < roadSamples.length - 6; i += 8) {
  const s = roadSamples[i];
  if (Math.abs(s.s - GAS_STATION_DIST) < 30) continue;
  const edge = ROAD_HALF_WIDTH + 1.05;
  if (s.s >= 22) {
    postList.push({ x: s.x - s.rx * edge, z: s.z - s.rz * edge });
  }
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

// Пара столбиков вдоль южного продолжения дороги
for (const pz of [14, 24]) {
  postList.push({ x: ROAD_HALF_WIDTH + 1.05, z: pz });
  postList.push({ x: -(ROAD_HALF_WIDTH + 1.05), z: pz });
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
