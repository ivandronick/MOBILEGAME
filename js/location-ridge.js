// ==========================================
// ГОРНЫЙ ХРЕБЕТ СПРАВА И СКАЛЬНЫЙ ОБРЫВ СЛЕВА (ОТДЕЛЬНЫЙ МОДУЛЬ НАСТРОЙКИ)
// ==========================================
import { GAME_CONSTANTS } from './state.js';
import { scene } from './engine.js';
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
  SAFE_BLEND_WIDTH: 12.0
};

const SDF_CELL = 36;
let sdfGrid = null;
let safeZones = null;
let terrainBuilt = false;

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

export function getTerrainHeight(x, z) {
  return getTerrainInfo(x, z).y;
}

// Проверка для генерации леса: дерево ставится только на ровном плато с отступом от стены и обрыва
export function isOnFlatPlateau(x, z, margin = 4.5) {
  const t = getTerrainInfo(x, z);
  if (t.safeMargin <= 0) return true;
  if (t.signedDist >= 0) {
    return t.signedDist < t.rightEdge - margin;
  }
  return -t.signedDist < t.leftEdge - margin;
}

// Непрерывная коллизия с каменной стеной хребта справа (для игрока и машины)
export function resolveMountainWallCollision(x, z, radius) {
  const t = getTerrainInfo(x, z);
  if (t.safeMargin <= 0 || t.signedDist <= 0) return null;

  const limit = t.rightEdge - radius;
  if (t.signedDist <= limit) return null;

  const depth = t.signedDist - limit;
  const nx = -t.rx;
  const nz = -t.rz;
  return {
    px: nx * depth,
    pz: nz * depth,
    nx,
    nz,
    depth
  };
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
      // Заснеженные полки и вершина хребта
      const k = 0.84 + facet * 0.14;
      r = 0.76 * k;
      g = 0.84 * k;
      b = 0.93 * k;
    } else if (upN > 0.45) {
      // Припорошенная снегом наклонная скала
      const k = 0.85 + facet * 0.18;
      r = 0.43 * k;
      g = 0.51 * k;
      b = 0.61 * k;
    } else {
      // Почти отвесная тёмная каменная стена (с лёгкими снежными прожилками)
      const snowStreak = facet > 0.84 ? 0.16 : 0;
      const shade = 0.18 + facet * 0.13 + snowStreak;
      r = shade * 0.92;
      g = shade * 1.05;
      b = shade * 1.24;
    }
  } else {
    // Левый скальный обрыв вниз в пропасть
    if (avgY < -44) {
      // Глубина пропасти, растворяющаяся в тумане
      r = 0.055;
      g = 0.082;
      b = 0.135;
    } else if (avgY > -3.5 && upN > 0.68) {
      // Заснеженная бровка обрыва
      const k = 0.82 + facet * 0.14;
      r = 0.56 * k;
      g = 0.65 * k;
      b = 0.76 * k;
    } else {
      // Отвесные скалы обрыва, темнеющие с глубиной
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
  minX = Math.floor((minX - pad) / RIDGE_CONFIG.GRID_STEP) * RIDGE_CONFIG.GRID_STEP;
  maxX = Math.ceil((maxX + pad) / RIDGE_CONFIG.GRID_STEP) * RIDGE_CONFIG.GRID_STEP;
  minZ = Math.floor((minZ - RIDGE_CONFIG.END_EXTENSION) / RIDGE_CONFIG.GRID_STEP) * RIDGE_CONFIG.GRID_STEP;
  maxZ = Math.ceil((maxZ + RIDGE_CONFIG.END_EXTENSION) / RIDGE_CONFIG.GRID_STEP) * RIDGE_CONFIG.GRID_STEP;

  const step = RIDGE_CONFIG.GRID_STEP;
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

  // Глубокое тёмное дно пропасти на дальний горизонт за обрывом (чтобы не просвечивало небо снизу)
  const abyssPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 2600),
    new THREE.MeshBasicMaterial({ color: GAME_CONSTANTS.FOG_COLOR })
  );
  abyssPlane.rotation.x = -Math.PI / 2;
  abyssPlane.position.set(50, RIDGE_CONFIG.ABYSS_FLOOR_Y - 1.5, -680);
  scene.add(abyssPlane);
}
