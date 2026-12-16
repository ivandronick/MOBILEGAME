// ==========================================
// ГОРНЫЙ ХРЕБЕТ СПРАВА, СКАЛЬНЫЙ ОБРЫВ СЛЕВА, ТОЧНАЯ КОЛЛИЗИЯ И ЛЁГКАЯ ДЕТАЛИЗАЦИЯ
// ==========================================
import { GAME_CONSTANTS } from './state.js';
import { scene, addCircleCollider, mulberry32 } from './engine.js';
import { roadSamples, gasSample } from './road.js';

// Главные настройки границ трассы — меняй здесь
export const RIDGE_CONFIG = {
  RIGHT_BASE_DIST: 70.0,     // Базовое расстояние от трассы до горного хребта справа (м)
  LEFT_CLIFF_DIST: 70.0,     // Базовое расстояние от трассы до края обрыва слева (м)

  // Ломаность контура (амплитуды по 3 масштабам, чтобы скала не шла прямой линией)
  JAG_LARGE: 9.0,            // Крупные изломы (~75 м)
  JAG_MED: 4.6,              // Средние выступы (~30 м)
  JAG_SMALL: 2.1,            // Мелкие зубцы (~13 м)

  // Параметры правой каменной стены (хребта)
  WALL_SPAN: 12.0,           // Горизонтальная ширина почти отвесного подъёма (~79°)
  WALL_HEIGHT: 62.0,         // Базовая высота скальной стены (м)
  RIDGE_EXTRA_HEIGHT: 26.0,  // Дополнительная высота вершин хребта за стеной (м)

  // Параметры левого скального обрыва
  CLIFF_SPAN: 12.0,          // Горизонтальная ширина почти отвесного срыва вниз (~78°)
  CLIFF_DEPTH: 60.0,         // Глубина обрыва вниз (м)
  ABYSS_FLOOR_Y: -64.0,      // Уровень тёмного дна пропасти под обрывом

  // Сетка рельефа (оптимизировано для iPhone)
  GRID_STEP: 9.0,            // Шаг сетки (м)
  VERTEX_JITTER: 2.1,        // Хаотичное смещение вершин скал (убирает "лесенку")
  ACTIVE_RADIUS: 142.0,      // Радиус генерации меша от оси трассы (м)
  END_EXTENSION: 140.0,      // Продление рельефа за начало и конец трассы (м)

  // Плавный отступ от защищённых локаций
  SAFE_BLEND_WIDTH: 12.0,

  // Плотность детализации (шаг в индексах roadSamples, 1 шаг = 2.5 м)
  DETAIL_SAMPLE_STEP: 5      // Каждые 12.5 м (очень лёгкий бюджет инстансов)
};

const SDF_CELL = 36;
let sdfGrid = null;
let safeZones = null;
let terrainBuilt = false;

// Данные построенной сетки для точного барицентрического расчёта высоты и коллизий
let meshGridVerts = null;
let meshMinX = 0;
let meshMinZ = 0;
let meshNx = 0;
let meshNz = 0;
let meshStep = RIDGE_CONFIG.GRID_STEP;

// 8 направлений по кругу для точной проверки периметра игрока и машины
const PROBE_DIRS = [
  [ 1,  0],
  [-1,  0],
  [ 0,  1],
  [ 0, -1],
  [ 0.7071,  0.7071],
  [-0.7071,  0.7071],
  [ 0.7071, -0.7071],
  [-0.7071, -0.7071]
];

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

// Кусочно-линейный 2D-шум (даёт именно ломаную геометрию скалы, а не мягкие волны)
function brokenNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}

function getJaggedEdge(x, z, baseDist, seed) {
  const n1 = brokenNoise2D(x * 0.013 + seed, z * 0.013 - seed) * 2 - 1;
  const n2 = brokenNoise2D(x * 0.034 - seed, z * 0.034 + seed) * 2 - 1;
  const n3 = brokenNoise2D(x * 0.078 + seed, z * 0.078 + seed) * 2 - 1;
  return (
    baseDist +
    n1 * RIDGE_CONFIG.JAG_LARGE +
    n2 * RIDGE_CONFIG.JAG_MED +
    n3 * RIDGE_CONFIG.JAG_SMALL
  );
}

function ensureRoadField() {
  if (sdfGrid) return;

  sdfGrid = new Map();
  const extPts = [];

  // Плавное продление оси трассы на юг (под будущую горную дорогу к туннелю) и на север
  const first = roadSamples[0];
  for (let d = RIDGE_CONFIG.END_EXTENSION; d > 0; d -= 5) {
    extPts.push({ x: first.x - first.tx * d, z: first.z - first.tz * d });
  }
  for (let i = 0; i < roadSamples.length; i++) {
    extPts.push({ x: roadSamples[i].x, z: roadSamples[i].z });
  }
  const last = roadSamples[roadSamples.length - 1];
  for (let d = 5; d <= RIDGE_CONFIG.END_EXTENSION; d += 5) {
    extPts.push({ x: last.x + last.tx * d, z: last.z + last.tz * d });
  }

  for (let i = 0; i < extPts.length; i++) {
    const p = extPts[i];
    const p0 = extPts[Math.max(0, i - 1)];
    const p1 = extPts[Math.min(extPts.length - 1, i + 1)];
    const dx = p1.x - p0.x;
    const dz = p1.z - p0.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    const rx = -tz;
    const rz = tx;

    const gx = Math.floor(p.x / SDF_CELL);
    const gz = Math.floor(p.z / SDF_CELL);
    const key = gx + ',' + gz;
    let list = sdfGrid.get(key);
    if (!list) {
      list = [];
      sdfGrid.set(key, list);
    }
    list.push({ x: p.x, z: p.z, rx, rz });
  }

  // Защищённые зоны: существующие локации всегда остаются на ровном плато (y = 0)
  const cab = GAME_CONSTANTS.CABIN_POS;
  const gsCenterX = gasSample.x + gasSample.rx * 18.0;
  const gsCenterZ = gasSample.z + gasSample.rz * 18.0;
  safeZones = [
    { x: cab.x, z: cab.z, r: 24.0 },          // Дом в лесу + поляна + поленница + запас
    { x: -19.0, z: 5.0, r: 15.0 },            // Лесная тропа к машине
    { x: gsCenterX, z: gsCenterZ, r: 36.0 }   // АЗС-98 + площадка + обход за зданием
  ];
}

function getSignedRoadInfo(x, z) {
  ensureRoadField();
  const gx = Math.floor(x / SDF_CELL);
  const gz = Math.floor(z / SDF_CELL);
  let bestDSq = Infinity;
  let best = null;

  for (let dx = -4; dx <= 4; dx++) {
    for (let dz = -4; dz <= 4; dz++) {
      const list = sdfGrid.get((gx + dx) + ',' + (gz + dz));
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const ddx = x - s.x;
        const ddz = z - s.z;
        const dSq = ddx * ddx + ddz * ddz;
        if (dSq < bestDSq) {
          bestDSq = dSq;
          best = s;
        }
      }
    }
  }

  if (!best) return null;
  const dist = Math.sqrt(bestDSq);
  const lat = (x - best.x) * best.rx + (z - best.z) * best.rz;
  return {
    signedDist: lat >= 0 ? dist : -dist,
    dist,
    rx: best.rx,
    rz: best.rz
  };
}

function getSafeZoneMargin(x, z) {
  ensureRoadField();
  let minMargin = Infinity;
  for (let i = 0; i < safeZones.length; i++) {
    const zc = safeZones[i];
    const m = Math.hypot(x - zc.x, z - zc.z) - zc.r;
    if (m < minMargin) minMargin = m;
  }
  return minMargin;
}

export function getTerrainInfo(x, z) {
  const safeMargin = getSafeZoneMargin(x, z);
  const info = getSignedRoadInfo(x, z);

  if (!info) {
    return {
      y: 0,
      kind: 'plateau',
      signedDist: 0,
      dist: 999,
      rightEdge: RIDGE_CONFIG.RIGHT_BASE_DIST,
      leftEdge: RIDGE_CONFIG.LEFT_CLIFF_DIST,
      rx: 1,
      rz: 0,
      safeMargin
    };
  }

  const rightEdge = getJaggedEdge(x, z, RIDGE_CONFIG.RIGHT_BASE_DIST, 13.7);
  const leftEdge = getJaggedEdge(x, z, RIDGE_CONFIG.LEFT_CLIFF_DIST, -29.3);

  if (safeMargin <= 0) {
    return {
      y: 0,
      kind: 'plateau',
      signedDist: info.signedDist,
      dist: info.dist,
      rightEdge,
      leftEdge,
      rx: info.rx,
      rz: info.rz,
      safeMargin
    };
  }

  const safeBlend = Math.min(1, safeMargin / RIDGE_CONFIG.SAFE_BLEND_WIDTH);

  // СПРАВА: почти отвесная заснеженная каменная стена (горный хребет)
  if (info.signedDist >= 0) {
    const into = info.signedDist - rightEdge;
    if (into <= 0) {
      return {
        y: 0,
        kind: 'plateau',
        signedDist: info.signedDist,
        dist: info.dist,
        rightEdge,
        leftEdge,
        rx: info.rx,
        rz: info.rz,
        safeMargin
      };
    }

    const tWall = Math.min(1, into / RIDGE_CONFIG.WALL_SPAN);
    let h = Math.pow(tWall, 0.82) * RIDGE_CONFIG.WALL_HEIGHT;
    if (into > RIDGE_CONFIG.WALL_SPAN) {
      const extra = Math.min(1, (into - RIDGE_CONFIG.WALL_SPAN) / 36.0);
      const ridgeVar = brokenNoise2D(x * 0.024 + 5.1, z * 0.024 - 3.2);
      h += extra * (10.0 + ridgeVar * RIDGE_CONFIG.RIDGE_EXTRA_HEIGHT);
    }
    const crag = (brokenNoise2D(x * 0.072, z * 0.072) - 0.5) * 6.5 * Math.min(1, into / 6.0);
    const y = Math.max(0, (h + crag) * safeBlend);

    return {
      y,
      kind: 'mountain',
      signedDist: info.signedDist,
      dist: info.dist,
      rightEdge,
      leftEdge,
      rx: info.rx,
      rz: info.rz,
      safeMargin
    };
  }

  // СЛЕВА: такая же ломаная скала, уходящая вниз в обрыв
  const intoCliff = -info.signedDist - leftEdge;
  if (intoCliff <= 0) {
    return {
      y: 0,
      kind: 'plateau',
      signedDist: info.signedDist,
      dist: info.dist,
      rightEdge,
      leftEdge,
      rx: info.rx,
      rz: info.rz,
      safeMargin
    };
  }

  const tCliff = Math.min(1, intoCliff / RIDGE_CONFIG.CLIFF_SPAN);
  let drop = Math.pow(tCliff, 0.82) * RIDGE_CONFIG.CLIFF_DEPTH;
  if (intoCliff > RIDGE_CONFIG.CLIFF_SPAN) {
    const extra = Math.min(1, (intoCliff - RIDGE_CONFIG.CLIFF_SPAN) / 28.0);
    drop += extra * 6.0;
  }
  const crag = (brokenNoise2D(x * 0.072 + 11.0, z * 0.072 - 7.0) - 0.5) * 5.0 * Math.min(1, intoCliff / 6.0);
  const y = Math.max(RIDGE_CONFIG.ABYSS_FLOOR_Y, Math.min(0, -(drop + crag) * safeBlend));

  return {
    y,
    kind: y <= RIDGE_CONFIG.ABYSS_FLOOR_Y + 6 ? 'abyss' : 'cliff',
    signedDist: info.signedDist,
    dist: info.dist,
    rightEdge,
    leftEdge,
    rx: info.rx,
    rz: info.rz,
    safeMargin
  };
}

// ==========================================
// ТОЧНАЯ БАРИЦЕНТРИЧЕСКАЯ ВЫБОРКА ПО РЕАЛЬНЫМ ТРЕУГОЛЬНИКАМ МЕША (O(1))
// ==========================================
function sampleTriangleXZ(p0, p1, p2, x, z) {
  const v0x = p1.x - p0.x;
  const v0z = p1.z - p0.z;
  const v1x = p2.x - p0.x;
  const v1z = p2.z - p0.z;
  const denom = v0x * v1z - v0z * v1x;
  if (Math.abs(denom) < 1e-6) return null;

  const dx = x - p0.x;
  const dz = z - p0.z;
  const inv = 1.0 / denom;
  const u = (dx * v1z - dz * v1x) * inv;
  const v = (v0x * dz - v0z * dx) * inv;

  if (u >= -1e-4 && v >= -1e-4 && (u + v) <= 1.0001) {
    const e1y = p1.y - p0.y;
    const e2y = p2.y - p0.y;
    const y = p0.y + u * e1y + v * e2y;

    let nx = e1y * v1z - v0z * e2y;
    let ny = v0z * v1x - v0x * v1z;
    let nz = v0x * e2y - e1y * v1x;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    if (ny < 0) {
      nx = -nx;
      ny = -ny;
      nz = -nz;
    }
    return { y, nx: nx / nLen, ny: ny / nLen, nz: nz / nLen };
  }
  return null;
}

const CELL_OFFSETS = [0, -1, 1];

function sampleTerrainMesh(x, z) {
  if (!meshGridVerts) return null;
  const baseIx = Math.floor((x - meshMinX) / meshStep);
  const baseIz = Math.floor((z - meshMinZ) / meshStep);

  for (let oxIdx = 0; oxIdx < 3; oxIdx++) {
    const ix = baseIx + CELL_OFFSETS[oxIdx];
    if (ix < 0 || ix >= meshNx - 1) continue;
    for (let ozIdx = 0; ozIdx < 3; ozIdx++) {
      const iz = baseIz + CELL_OFFSETS[ozIdx];
      if (iz < 0 || iz >= meshNz - 1) continue;

      const a = meshGridVerts[ix * meshNz + iz];
      const b = meshGridVerts[(ix + 1) * meshNz + iz];
      const c = meshGridVerts[ix * meshNz + (iz + 1)];
      const d = meshGridVerts[(ix + 1) * meshNz + (iz + 1)];
      if (!a || !b || !c || !d) continue;

      let res;
      if (((ix + iz) & 1) === 0) {
        res = sampleTriangleXZ(a, c, b, x, z) || sampleTriangleXZ(b, c, d, x, z);
      } else {
        res = sampleTriangleXZ(a, c, d, x, z) || sampleTriangleXZ(a, d, b, x, z);
      }
      if (res) return res;
    }
  }
  return null;
}

// Точная поверхность (высота + нормаль реального отрендеренного треугольника)
export function getTerrainSurface(x, z) {
  const meshHit = sampleTerrainMesh(x, z);
  if (meshHit) return meshHit;
  const info = getTerrainInfo(x, z);
  return { y: info.y, nx: 0, ny: 1, nz: 0 };
}

// Точная высота земли под точкой (100% совпадает с визуальным мешем горы и обрыва)
export function getTerrainHeight(x, z) {
  const meshHit = sampleTerrainMesh(x, z);
  if (meshHit) return meshHit.y;
  return getTerrainInfo(x, z).y;
}

// Проверка для генерации леса: дерево ставится только на ровном плато с отступом от реального меша скал и обрыва
export function isOnFlatPlateau(x, z, margin = 4.5) {
  const t = getTerrainInfo(x, z);
  if (t.safeMargin <= 0) return true;
  if (t.signedDist >= 0 && t.signedDist >= t.rightEdge - margin) return false;
  if (t.signedDist < 0 && -t.signedDist >= t.leftEdge - margin) return false;

  if (meshGridVerts) {
    const center = sampleTerrainMesh(x, z);
    if (!center || Math.abs(center.y) > 0.04) return false;
    for (let i = 0; i < 4; i++) {
      const p = sampleTerrainMesh(x + PROBE_DIRS[i][0] * margin, z + PROBE_DIRS[i][1] * margin);
      if (!p || Math.abs(p.y) > 0.08) return false;
    }
  }
  return true;
}

// Точная коллизия с реальным визуальным склоном горного хребта справа (нулевое проникновение в скалу)
export function resolveMountainWallCollision(x, z, radius) {
  const MAX_STEP_Y = 0.08;
  let bestPush = null;
  let maxDepth = 0;

  function testProbe(px, pz) {
    const surf = sampleTerrainMesh(px, pz);
    if (!surf || surf.y <= MAX_STEP_Y) return;

    const horiz = Math.hypot(surf.nx, surf.nz);
    let nx, nz, depth;

    if (horiz > 0.06) {
      // Точное направление спуска по плоскости треугольника (строго наружу от скалы)
      nx = surf.nx / horiz;
      nz = surf.nz / horiz;
      const slope = Math.max(0.28, horiz / Math.max(0.05, surf.ny));
      depth = Math.min(4.2, (surf.y - 0.03) / slope + 0.05);
    } else {
      // Резервный вектор в сторону трассы, если точка каким-то образом попала на плоский верх хребта
      const info = getSignedRoadInfo(px, pz);
      if (!info) return;
      nx = -info.rx;
      nz = -info.rz;
      depth = 1.6;
    }

    if (depth > maxDepth) {
      maxDepth = depth;
      bestPush = {
        px: nx * depth,
        pz: nz * depth,
        nx,
        nz,
        depth
      };
    }
  }

  // Проверяем центр + 8 точек по окружности коллайдера
  testProbe(x, z);
  for (let i = 0; i < PROBE_DIRS.length; i++) {
    testProbe(x + PROBE_DIRS[i][0] * radius, z + PROBE_DIRS[i][1] * radius);
  }

  return bestPush;
}

function pushColoredTriangle(positions, colors, p0, p1, p2) {
  const e1x = p1.x - p0.x, e1y = p1.y - p0.y, e1z = p1.z - p0.z;
  const e2x = p2.x - p0.x, e2y = p2.y - p0.y, e2z = p2.z - p0.z;
  const nx = e1y * e2z - e1z * e2y;
  const ny = e1z * e2x - e1x * e2z;
  const nz = e1x * e2y - e1y * e2x;
  const nLen = Math.hypot(nx, ny, nz) || 1;
  const upN = ny / nLen;

  const avgX = (p0.x + p1.x + p2.x) / 3;
  const avgY = (p0.y + p1.y + p2.y) / 3;
  const avgZ = (p0.z + p1.z + p2.z) / 3;
  const facet = hash2(Math.floor(avgX * 0.27), Math.floor(avgZ * 0.27));

  let r, g, b;

  if (Math.abs(avgY) < 0.25 && upN > 0.94) {
    // Ровное снежное плато (точное совпадение со старым цветом снега 0xb7cbe0)
    r = 0.718;
    g = 0.796;
    b = 0.878;
  } else if (avgY >= 0.25) {
    // Правый горный хребет: тёмно-серый гранит + заснеженные уступы и шапка
    if (upN > 0.72 || (avgY > 44 && upN > 0.48)) {
      const k = 0.84 + facet * 0.14;
      r = 0.76 * k;
      g = 0.84 * k;
      b = 0.93 * k;
    } else if (upN > 0.45) {
      const k = 0.85 + facet * 0.18;
      r = 0.43 * k;
      g = 0.51 * k;
      b = 0.61 * k;
    } else {
      const snowStreak = facet > 0.84 ? 0.16 : 0;
      const shade = 0.18 + facet * 0.13 + snowStreak;
      r = shade * 0.92;
      g = shade * 1.05;
      b = shade * 1.24;
    }
  } else {
    // Левый скальный обрыв вниз в пропасть
    if (avgY < -44) {
      r = 0.055;
      g = 0.082;
      b = 0.135;
    } else if (avgY > -3.5 && upN > 0.68) {
      const k = 0.82 + facet * 0.14;
      r = 0.56 * k;
      g = 0.65 * k;
      b = 0.76 * k;
    } else {
      const depthFade = Math.max(0.28, 1 - Math.abs(avgY) / 68.0);
      const shade = (0.16 + facet * 0.12) * depthFade;
      r = shade * 0.86;
      g = shade * 1.02;
      b = shade * 1.26;
    }
  }

  positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
  colors.push(r, g, b, r, g, b, r, g, b);
}

// ==========================================
// ЛЁГКАЯ ДЕТАЛИЗАЦИЯ ХРЕБТА И ОБРЫВА (ВСЕГО 5 INSTANCEDMESH DRAW CALL)
// ==========================================
function buildRidgeDetails() {
  const rng = mulberry32(8498);
  const boulders = [];      // Гранитные глыбы + мелкая осыпь у подножия правой стены
  const boulderSnows = [];  // Снежные шапки на крупных глыбах
  const cornices = [];      // Снежные козырьки, свисающие с бровки левого обрыва
  const barrierPosts = [];  // Покосившиеся старые бетонные/деревянные тумбы у обрыва
  const barrierRails = [];  // Обрывки старых отбойников между тумбами

  const step = RIDGE_CONFIG.DETAIL_SAMPLE_STEP;
  let lastBarrierPt = null;
  let lastBarrierCluster = -1;

  for (let i = 4; i < roadSamples.length - 4; i += step) {
    const s = roadSamples[i];

    // --- 1) СПРАВА: поиск точного визуального подножия стены -> каменная осыпь и глыбы ---
    let footPt = null;
    for (let d = 44; d <= 96; d += 2) {
      const px = s.x + s.rx * d;
      const pz = s.z + s.rz * d;
      const m = sampleTerrainMesh(px, pz);
      if (m && m.y > 0.25) {
        // Сдвигаем на 1.1..2.6 м на ровное плато прямо перед скалой
        const inset = 1.1 + rng() * 1.5;
        footPt = { x: px - s.rx * inset, z: pz - s.rz * inset };
        break;
      }
    }

    if (footPt && getSafeZoneMargin(footPt.x, footPt.z) > 3.0) {
      const sx = 1.8 + rng() * 2.4;
      const sy = 1.3 + rng() * 2.2;
      const sz = 1.7 + rng() * 2.3;
      const rotY = rng() * Math.PI * 2;
      const rotZ = (rng() - 0.5) * 0.28;

      boulders.push({ x: footPt.x, y: sy * 0.42, z: footPt.z, sx, sy, sz, rotY, rotZ });
      boulderSnows.push({
        x: footPt.x,
        y: sy * 0.86,
        z: footPt.z,
        sx: sx * 0.86,
        sy: Math.max(0.28, sy * 0.32),
        sz: sz * 0.86,
        rotY,
        rotZ
      });

      // Физический коллайдер крупной глыбы
      addCircleCollider(footPt.x, footPt.z, Math.max(sx, sz) * 0.68);

      // Дополнительный осколок осыпи рядом (в тот же draw call!)
      if (rng() < 0.65) {
        const subOff = 2.4 + rng() * 2.8;
        const subLat = (rng() - 0.5) * 4.5;
        const rx = footPt.x - s.rx * subOff + s.tx * subLat;
        const rz = footPt.z - s.rz * subOff + s.tz * subLat;
        if (getSafeZoneMargin(rx, rz) > 2.5) {
          const rs = 0.55 + rng() * 0.85;
          boulders.push({
            x: rx,
            y: rs * 0.35,
            z: rz,
            sx: rs * (1.1 + rng() * 0.4),
            sy: rs * (0.55 + rng() * 0.35),
            sz: rs * (0.9 + rng() * 0.4),
            rotY: rng() * Math.PI * 2,
            rotZ: (rng() - 0.5) * 0.35
          });
          if (rs > 0.95) addCircleCollider(rx, rz, rs * 0.72);
        }
      }
    }

    // --- 2) СЛЕВА: поиск точной визуальной бровки обрыва -> снежные козырьки и старые отбойники ---
    let lipPt = null;
    for (let d = 44; d <= 96; d += 2) {
      const px = s.x - s.rx * d;
      const pz = s.z - s.rz * d;
      const m = sampleTerrainMesh(px, pz);
      if (m && m.y < -0.22) {
        lipPt = { x: px + s.rx * 0.8, z: pz + s.rz * 0.8 };
        break;
      }
    }

    if (lipPt && getSafeZoneMargin(lipPt.x, lipPt.z) > 3.0) {
      // Снежный козырёк, слегка нависающий над краем пропасти
      const cLen = 5.4 + rng() * 4.2;
      const cWidth = 1.65 + rng() * 0.9;
      const cHeight = 0.28 + rng() * 0.22;
      cornices.push({
        x: lipPt.x - s.rx * 0.35,
        y: 0.08,
        z: lipPt.z - s.rz * 0.35,
        rotY: s.rotY + (rng() - 0.5) * 0.22,
        tiltZ: 0.16 + rng() * 0.12, // Нависание вниз в сторону левого обрыва
        sx: cWidth,
        sy: cHeight,
        sz: cLen
      });

      // Разбитые секции старых отбойников и бетонных тумб (кластеры с проёмами)
      const clusterId = Math.floor(i / (step * 5));
      const posInCluster = Math.floor(i / step) % 5;
      if (posInCluster < 3 && (clusterId % 2 === 0)) {
        // Ставим отбойник в 1.8 м от самого края обрыва на твёрдом плато
        const bx = lipPt.x + s.rx * 1.8;
        const bz = lipPt.z + s.rz * 1.8;
        const mB = sampleTerrainMesh(bx, bz);
        if (mB && mB.y > -0.15) {
          const tiltX = (rng() - 0.5) * 0.20;
          const tiltZ = 0.04 + (rng() - 0.35) * 0.22; // Слегка покошены в сторону обрыва
          barrierPosts.push({ x: bx, z: bz, rotY: s.rotY, tiltX, tiltZ });
          addCircleCollider(bx, bz, 0.34);

          // Соединяем ржавой/деревянной балкой с предыдущей тумбой того же кластера (если не сломана)
          if (lastBarrierPt && lastBarrierCluster === clusterId && rng() < 0.72) {
            const dx = bx - lastBarrierPt.x;
            const dz = bz - lastBarrierPt.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 3.0 && dist < 16.5) {
              barrierRails.push({
                x: (bx + lastBarrierPt.x) * 0.5,
                y: 0.62 + (rng() - 0.5) * 0.08,
                z: (bz + lastBarrierPt.z) * 0.5,
                rotY: Math.atan2(-dx, -dz),
                len: dist,
                tiltX: (rng() - 0.5) * 0.08
              });
            }
          }
          lastBarrierPt = { x: bx, z: bz };
          lastBarrierCluster = clusterId;
        }
      } else {
        lastBarrierPt = null;
      }
    } else {
      lastBarrierPt = null;
    }
  }

  const dummy = new THREE.Object3D();

  // Draw Call #1: Гранитные глыбы и каменная осыпь
  if (boulders.length > 0) {
    const rockIM = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.0, 0),
      new THREE.MeshLambertMaterial({ color: 0x3b4452, flatShading: true }),
      boulders.length
    );
    rockIM.frustumCulled = false;
    boulders.forEach((b, idx) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.rotY, b.rotZ);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      rockIM.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(rockIM);
  }

  // Draw Call #2: Снежные шапки на крупных глыбах
  if (boulderSnows.length > 0) {
    const snowCapIM = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.95, 0),
      new THREE.MeshLambertMaterial({ color: 0xdce8f7, flatShading: true }),
      boulderSnows.length
    );
    snowCapIM.frustumCulled = false;
    boulderSnows.forEach((s, idx) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.rotY, s.rotZ);
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      snowCapIM.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(snowCapIM);
  }

  // Draw Call #3: Снежные козырьки по краю обрыва
  if (cornices.length > 0) {
    const corniceIM = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.0, 1.0, 1.0),
      new THREE.MeshLambertMaterial({ color: 0xd8e6f6, flatShading: true }),
      cornices.length
    );
    corniceIM.frustumCulled = false;
    cornices.forEach((c, idx) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(0, c.rotY, c.tiltZ);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      corniceIM.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(corniceIM);
  }

  // Draw Call #4: Покосившиеся старые бетонные тумбы/столбы вдоль обрыва
  if (barrierPosts.length > 0) {
    const postIM = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.32, 1.05, 0.32),
      new THREE.MeshLambertMaterial({ color: 0x7a8594, flatShading: true }),
      barrierPosts.length
    );
    postIM.frustumCulled = false;
    barrierPosts.forEach((p, idx) => {
      dummy.position.set(p.x, 0.46, p.z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(p.tiltX, p.rotY, p.tiltZ);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postIM.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(postIM);
  }

  // Draw Call #5: Старые ржавые/выцветшие балки отбойников
  if (barrierRails.length > 0) {
    const railIM = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.12, 0.22, 1.0),
      new THREE.MeshLambertMaterial({ color: 0x4b433d, flatShading: true }),
      barrierRails.length
    );
    railIM.frustumCulled = false;
    barrierRails.forEach((r, idx) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(r.tiltX, r.rotY, 0);
      dummy.scale.set(1, 1, r.len);
      dummy.updateMatrix();
      railIM.setMatrixAt(idx, dummy.matrix);
    });
    scene.add(railIM);
  }
}

export function buildMountainRidgeAndCliff() {
  if (terrainBuilt) return;
  terrainBuilt = true;
  ensureRoadField();

  // Автоматические границы мира по сплайну трассы + запас под скалы и обрыв
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < roadSamples.length; i++) {
    const s = roadSamples[i];
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.z < minZ) minZ = s.z;
    if (s.z > maxZ) maxZ = s.z;
  }

  const pad = RIDGE_CONFIG.ACTIVE_RADIUS;
  const step = RIDGE_CONFIG.GRID_STEP;
  minX = Math.floor((minX - pad) / step) * step;
  maxX = Math.ceil((maxX + pad) / step) * step;
  minZ = Math.floor((minZ - RIDGE_CONFIG.END_EXTENSION) / step) * step;
  maxZ = Math.ceil((maxZ + RIDGE_CONFIG.END_EXTENSION) / step) * step;

  const nx = Math.floor((maxX - minX) / step) + 1;
  const nz = Math.floor((maxZ - minZ) / step) + 1;

  const gridVerts = new Array(nx * nz);
  const jitterSpan = RIDGE_CONFIG.VERTEX_JITTER * 2;

  for (let ix = 0; ix < nx; ix++) {
    const bx = minX + ix * step;
    for (let iz = 0; iz < nz; iz++) {
      const bz = minZ + iz * step;
      const baseInfo = getSignedRoadInfo(bx, bz);
      if (!baseInfo || baseInfo.dist > RIDGE_CONFIG.ACTIVE_RADIUS) continue;

      let vx = bx;
      let vz = bz;
      // Смещаем вершины в зоне скал и обрыва, чтобы убрать регулярную сетку и дать ломаные грани
      if (baseInfo.dist > 46.0) {
        vx += (hash2(ix * 1.37, iz * 2.11) - 0.5) * jitterSpan;
        vz += (hash2(ix * 3.17 + 7.0, iz * 1.73 - 5.0) - 0.5) * jitterSpan;
      }

      const vy = getTerrainInfo(vx, vz).y;
      gridVerts[ix * nz + iz] = { x: vx, y: vy, z: vz };
    }
  }

  // Сохраняем сетку для точных коллизий и выборки высоты по реальным треугольникам
  meshGridVerts = gridVerts;
  meshMinX = minX;
  meshMinZ = minZ;
  meshNx = nx;
  meshNz = nz;
  meshStep = step;

  const positions = [];
  const colors = [];

  for (let ix = 0; ix < nx - 1; ix++) {
    for (let iz = 0; iz < nz - 1; iz++) {
      const a = gridVerts[ix * nz + iz];
      const b = gridVerts[(ix + 1) * nz + iz];
      const c = gridVerts[ix * nz + (iz + 1)];
      const d = gridVerts[(ix + 1) * nz + (iz + 1)];
      if (!a || !b || !c || !d) continue;

      // Чередуем диагонали квада для более живой скальной триангуляции
      if (((ix + iz) & 1) === 0) {
        pushColoredTriangle(positions, colors, a, c, b);
        pushColoredTriangle(positions, colors, b, c, d);
      } else {
        pushColoredTriangle(positions, colors, a, c, d);
        pushColoredTriangle(positions, colors, a, d, b);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true
  });

  const terrainMesh = new THREE.Mesh(geo, mat);
  terrainMesh.frustumCulled = false;
  scene.add(terrainMesh);

  // Глубокое тёмное дно пропасти на дальний горизонт за обрывом
  const abyssPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 2600),
    new THREE.MeshBasicMaterial({ color: GAME_CONSTANTS.FOG_COLOR })
  );
  abyssPlane.rotation.x = -Math.PI / 2;
  abyssPlane.position.set(50, RIDGE_CONFIG.ABYSS_FLOOR_Y - 1.5, -680);
  scene.add(abyssPlane);

  // Лёгкая детализация по точному визуальному контуру меша (осыпь, козырьки, старые отбойники)
  buildRidgeDetails();
}
