// ==========================================
// СПЛАЙНОВАЯ ТРАССА, ЛЕСНАЯ ТРОПА ОТ ДОМА, КАРМАН У ДОРОГИ, РАЗМЕТКА И ЗНАКИ
// ==========================================
import { GAME_CONSTANTS } from './state.js';
import { scene, makeSignTexture } from './engine.js';

const {
  ROAD_HALF_WIDTH,
  ROAD_STEP,
  ROAD_CELL,
  GAS_STATION_DIST,
  FALLEN_TREE_SPECS,
  CABIN_POS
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

function sampleCurve(curve, stepMeters) {
  const totalLen = curve.getLength();
  const count = Math.max(8, Math.floor(totalLen / stepMeters));
  const rawPts = curve.getSpacedPoints(count);
  const samples = [];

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
    const s = (i / count) * totalLen;
    samples.push({ i, x: p.x, z: p.z, tx, tz, rx, rz, rotY, s });
  }
  return { totalLen, samples };
}

const roadCurve = new THREE.CatmullRomCurve3(ROAD_WAYPOINTS, false, 'catmullrom', 0.45);
const roadData = sampleCurve(roadCurve, ROAD_STEP);
export const ROAD_TOTAL_LEN = roadData.totalLen;
export const roadSamples = roadData.samples;

const roadGrid = new Map();
for (let i = 0; i < roadSamples.length; i++) {
  const sample = roadSamples[i];
  const gx = Math.floor(sample.x / ROAD_CELL);
  const gz = Math.floor(sample.z / ROAD_CELL);
  const key = gx + ',' + gz;
  let list = roadGrid.get(key);
  if (!list) {
    list = [];
    roadGrid.set(key, list);
  }
  list.push(sample);
}

// ==========================================
// ИЗВИЛИСТАЯ ЛЕСНАЯ ТРОПА: КРЫЛЬЦО ДОМА -> КАРМАН С МАШИНОЙ У ДОРОГИ
// ==========================================
const TRAIL_WAYPOINTS = [
  new THREE.Vector3(CABIN_POS.x + 3.9, 0, CABIN_POS.z + 0.3), // (-40.1, 14.3) у крыльца
  new THREE.Vector3(CABIN_POS.x + 9.2, 0, CABIN_POS.z - 0.1), // (-34.8, 13.9) выход с поляны
  new THREE.Vector3(-28.0, 0, 10.6),                          // первый поворот в хвойном лесу
  new THREE.Vector3(-21.2, 0,  5.0),                          // середина тропы (у фонаря)
  new THREE.Vector3(-14.6, 0, -0.4),                          // выход к придорожной опушке
  new THREE.Vector3(-10.4, 0, -2.8),                          // вход на парковочный карман
  new THREE.Vector3( -6.2, 0, -2.5)                           // стык с обочиной трассы
];

const trailCurve = new THREE.CatmullRomCurve3(TRAIL_WAYPOINTS, false, 'catmullrom', 0.5);
const trailData = sampleCurve(trailCurve, 1.2);
export const TRAIL_TOTAL_LEN = trailData.totalLen;
export const trailSamples = trailData.samples;

export function getTrailSampleAtRatio(ratio) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const idx = Math.round(clamped * (trailSamples.length - 1));
  return trailSamples[idx];
}

export function minDistToTrail(x, z) {
  let bestSq = Infinity;
  for (let i = 0; i < trailSamples.length; i++) {
    const dx = x - trailSamples[i].x;
    const dz = z - trailSamples[i].z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

export function isInCabinClearing(x, z) {
  const dx = (x - (CABIN_POS.x + 0.8)) / 9.2;
  const dz = (z - (CABIN_POS.z + 0.2)) / 8.0;
  return (dx * dx + dz * dz) < 1.0;
}

export function isInRoadTurnout(x, z) {
  return x >= -13.6 && x <= -4.6 && z >= -14.2 && z <= 3.8;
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

// ==========================================
// СНЕЖНАЯ ЗЕМЛЯ, ПОЛЯНА У ДОМА И КАРМАН У ДОРОГИ
// ==========================================
const groundMat = new THREE.MeshLambertMaterial({ color: 0xb7cbe0, flatShading: true });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(960, 2100), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(30, 0, -680);
scene.add(ground);

// Утоптанная поляна вокруг лесного дома
const cabinYardOuter = new THREE.Mesh(
  new THREE.CircleGeometry(7.9, 10),
  new THREE.MeshLambertMaterial({ color: 0xa3b7ce, flatShading: true })
);
cabinYardOuter.rotation.x = -Math.PI / 2;
cabinYardOuter.position.set(CABIN_POS.x + 0.6, 0.015, CABIN_POS.z + 0.2);
scene.add(cabinYardOuter);

const cabinPorchApron = new THREE.Mesh(
  new THREE.CircleGeometry(3.2, 8),
  new THREE.MeshLambertMaterial({ color: 0x8ea3ba, flatShading: true })
);
cabinPorchApron.rotation.x = -Math.PI / 2;
cabinPorchApron.position.set(CABIN_POS.x + 4.3, 0.022, CABIN_POS.z + 0.3);
scene.add(cabinPorchApron);

// Трапециевидный придорожный карман (стоянка одной машины у выхода тропы)
function addFlatPolygon(ptsXZ, y, colorHex) {
  const shape = new THREE.Shape();
  shape.moveTo(ptsXZ[0][0], -ptsXZ[0][1]);
  for (let i = 1; i < ptsXZ.length; i++) {
    shape.lineTo(ptsXZ[i][0], -ptsXZ[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true })
  );
  mesh.position.y = y;
  scene.add(mesh);
  return mesh;
}

addFlatPolygon([
  [-5.6,   2.2],
  [-11.8, -0.5],
  [-12.2, -9.2],
  [ -7.6, -13.2],
  [ -5.6, -13.2]
], 0.022, 0x889cb4);

addFlatPolygon([
  [-5.6,   0.4],
  [-10.8, -1.6],
  [-11.0, -8.5],
  [ -7.4, -11.6],
  [ -5.6, -11.6]
], 0.030, 0x556272);

// Следы шин от стоящей машины к выезду на трассу (соосны с rotY = -0.22)
{
  const rutsGroup = new THREE.Group();
  rutsGroup.position.set(-7.35, 0.036, -7.8);
  rutsGroup.rotation.y = -0.22;
  const rutMat = new THREE.MeshLambertMaterial({ color: 0x3b4552, flatShading: true });
  for (const sideOff of [-0.74, 0.74]) {
    const rut = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 7.6), rutMat);
    rut.rotation.x = -Math.PI / 2;
    rut.position.set(sideOff, 0, 0);
    rutsGroup.add(rut);
  }
  scene.add(rutsGroup);
}

// Универсальный построитель сплайновых лент (для трассы и лесной тропы)
function buildSamplesRibbon(samples, leftOff, rightOff, yLeft, yRight, colorHex, opts = {}) {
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

// ==========================================
// ГЕОМЕТРИЯ ЛЕСНОЙ ТРОПЫ И ДЕРЕВЯННЫЕ ВЕШКИ
// ==========================================
buildSamplesRibbon(trailSamples, -1.28, 1.28, 0.025, 0.025, 0x8ea3ba);
buildSamplesRibbon(trailSamples, -0.52, 0.52, 0.033, 0.033, 0x768ca4);
buildSamplesRibbon(trailSamples, -2.25, -1.22, 0.24, 0.02, 0xd8e6f5, {
  skipFn: (s) => s.s < 3.6 || s.s > TRAIL_TOTAL_LEN - 5.5
});
buildSamplesRibbon(trailSamples, 1.22, 2.25, 0.02, 0.24, 0xd8e6f5, {
  skipFn: (s) => s.s < 3.6 || s.s > TRAIL_TOTAL_LEN - 5.5
});

// Невысокие деревянные вешки-ориентиры по краям тропы
{
  const stakeRatios = [0.16, 0.32, 0.56, 0.72, 0.85];
  const stakeWoodMat = new THREE.MeshLambertMaterial({ color: 0x4b311e, flatShading: true });
  const stakePaintMat = new THREE.MeshBasicMaterial({ color: 0xc95238 });
  const stakeSnowMat = new THREE.MeshLambertMaterial({ color: 0xdfeafa, flatShading: true });

  stakeRatios.forEach((r, idx) => {
    const s = getTrailSampleAtRatio(r);
    const side = idx % 2 === 0 ? -1 : 1;
    const off = 1.62 * side;
    const g = new THREE.Group();
    g.position.set(s.x + s.rx * off, 0, s.z + s.rz * off);
    g.rotation.z = side * 0.08;
    g.rotation.x = (idx % 2 === 0 ? 0.05 : -0.05);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.82, 5), stakeWoodMat);
    pole.position.y = 0.41;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.052, 0.14, 5), stakePaintMat);
    band.position.y = 0.68;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.09, 5), stakeSnowMat);
    cap.position.y = 0.84;

    g.add(pole, band, cap);
    scene.add(g);
  });
}

// ==========================================
// ОБОЧИНА, АСФАЛЬТ, РАЗМЕТКА И СУГРОБЫ ОСНОВНОЙ ТРАССЫ
// ==========================================
buildSamplesRibbon(roadSamples, -(ROAD_HALF_WIDTH + 1.7), ROAD_HALF_WIDTH + 1.7, 0.02, 0.02, 0x889cb4);
buildSamplesRibbon(roadSamples, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.04, 0.04, 0x252d39);
buildSamplesRibbon(roadSamples, -0.15, 0.15, 0.06, 0.06, 0xd4dfed, { dashed: true, basic: true });

// Слева оставляем чистый выезд из парковочного кармана (s < 28)
buildSamplesRibbon(roadSamples, -(ROAD_HALF_WIDTH + 3.1), -(ROAD_HALF_WIDTH + 1.6), 0.34, 0.02, 0xdce8f6, {
  stepIdx: 2,
  skipFn: (s) => s.s < 28 || Math.abs(s.s - FALLEN_TREE_SPECS[0].dist) < 22
});
buildSamplesRibbon(roadSamples, ROAD_HALF_WIDTH + 1.6, ROAD_HALF_WIDTH + 3.1, 0.02, 0.34, 0xdce8f6, {
  stepIdx: 2,
  skipFn: (s) => s.s < 16 || Math.abs(s.s - GAS_STATION_DIST) < 34 || Math.abs(s.s - FALLEN_TREE_SPECS[1].dist) < 22
});

// Светоотражающие столбики и шевроны крутых поворотов
const postList = [];
const chevronList = [];
for (let i = 6; i < roadSamples.length - 6; i += 8) {
  const s = roadSamples[i];
  if (Math.abs(s.s - GAS_STATION_DIST) < 30) continue;
  const edge = ROAD_HALF_WIDTH + 1.05;
  if (s.s >= 28) {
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
