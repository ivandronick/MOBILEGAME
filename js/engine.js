// ==========================================
// 3D-ДВИЖОК, РЕНДЕРЕР, ПУЛ СВЕТА И КОЛЛИЗИИ
// ==========================================
import { GAME_CONSTANTS, envLightSources, boxColliders } from './state.js';

export const scene = new THREE.Scene();
scene.background = new THREE.Color(GAME_CONSTANTS.FOG_COLOR);
scene.fog = new THREE.FogExp2(GAME_CONSTANTS.FOG_COLOR, 0.0165);

export const camera = new THREE.PerspectiveCamera(
  72,
  window.innerWidth / window.innerHeight,
  0.08,
  220
);
camera.rotation.order = 'YXZ';
scene.add(camera);

export const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance'
});

export function updateResolution() {
  const targetWidth = 320;
  const targetHeight = Math.max(
    180,
    Math.round(targetWidth * (window.innerHeight / window.innerWidth))
  );
  renderer.setSize(targetWidth, targetHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

updateResolution();
window.addEventListener('resize', updateResolution);
document.body.appendChild(renderer.domElement);

// Базовое освещение и луна
scene.add(new THREE.AmbientLight(0x3a5075, 0.68));
const moonLight = new THREE.DirectionalLight(0x8eb3e8, 0.46);
moonLight.position.set(28, 52, 22);
scene.add(moonLight);

export const moonDisc = new THREE.Mesh(
  new THREE.CircleGeometry(7.5, 10),
  new THREE.MeshBasicMaterial({ color: 0xcfe0f8, fog: false })
);
scene.add(moonDisc);

// Генератор пиксельных PS1-вывесок (CanvasTexture)
export function makeSignTexture(lines, opts = {}) {
  const w = opts.w || 256;
  const h = opts.h || 96;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = opts.bg || '#10242c';
  ctx.fillRect(0, 0, w, h);

  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = opts.borderWidth || 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const step = h / (lines.length + 0.5);
  lines.forEach((line, i) => {
    ctx.fillStyle = (opts.lineColors && opts.lineColors[i]) || opts.fg || '#ffe8b6';
    const fontSize = (opts.fontSizes && opts.fontSizes[i]) || Math.floor(step * 0.68);
    ctx.font = 'bold ' + fontSize + 'px Courier New, monospace';
    ctx.fillText(line, w / 2, step * (i + 0.75));
  });

  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

// Пул динамических источников света (оптимизация для iPhone)
const envLightPool = [];
for (let i = 0; i < 4; i++) {
  const pl = new THREE.PointLight(0xffb85c, 0, 26);
  pl.position.set(0, -100, 0);
  scene.add(pl);
  envLightPool.push(pl);
}

export function registerEnvLight(x, y, z, color, intensity, distance) {
  envLightSources.push({ x, y, z, color, intensity, distance });
}

export function updateEnvLightPool(fx, fz) {
  const scored = [];
  for (let i = 0; i < envLightSources.length; i++) {
    const src = envLightSources[i];
    const dSq = (src.x - fx) * (src.x - fx) + (src.z - fz) * (src.z - fz);
    if (dSq < 68 * 68) scored.push({ src, dSq });
  }
  scored.sort((a, b) => a.dSq - b.dSq);

  for (let i = 0; i < envLightPool.length; i++) {
    const pl = envLightPool[i];
    if (i < scored.length) {
      const s = scored[i].src;
      const dist = Math.sqrt(scored[i].dSq);
      const fade = Math.max(0, Math.min(1, 1 - (dist - 40) / 28));
      pl.position.set(s.x, s.y, s.z);
      pl.color.setHex(s.color);
      pl.distance = s.distance;
      pl.intensity = s.intensity * fade;
    } else {
      pl.intensity = 0;
    }
  }
}

// Пространственная сетка для круглых коллайдеров (O(1))
const circleGrid = new Map();

export function addCircleCollider(x, z, r) {
  const obj = { x, z, r };
  const cx = Math.floor(x / GAME_CONSTANTS.CELL_SIZE);
  const cz = Math.floor(z / GAME_CONSTANTS.CELL_SIZE);
  const key = cx + ',' + cz;
  let list = circleGrid.get(key);
  if (!list) {
    list = [];
    circleGrid.set(key, list);
  }
  list.push(obj);
}

export function queryCircleColliders(x, z) {
  const cx = Math.floor(x / GAME_CONSTANTS.CELL_SIZE);
  const cz = Math.floor(z / GAME_CONSTANTS.CELL_SIZE);
  const out = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = circleGrid.get((cx + dx) + ',' + (cz + dz));
      if (list) {
        for (let i = 0; i < list.length; i++) out.push(list[i]);
      }
    }
  }
  return out;
}

export function localToWorld(gx, gz, rotY, lx, lz) {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return {
    x: gx + lx * c + lz * s,
    z: gz - lx * s + lz * c
  };
}

export function addRotatedBoxCollider(gx, gz, rotY, lx, lz, w, d) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const pts = [
    localToWorld(gx, gz, rotY, lx - hw, lz - hd),
    localToWorld(gx, gz, rotY, lx + hw, lz - hd),
    localToWorld(gx, gz, rotY, lx + hw, lz + hd),
    localToWorld(gx, gz, rotY, lx - hw, lz + hd)
  ];
  boxColliders.push({
    minX: Math.min(pts[0].x, pts[1].x, pts[2].x, pts[3].x),
    maxX: Math.max(pts[0].x, pts[1].x, pts[2].x, pts[3].x),
    minZ: Math.min(pts[0].z, pts[1].z, pts[2].z, pts[3].z),
    maxZ: Math.max(pts[0].z, pts[1].z, pts[2].z, pts[3].z)
  });
}

export function circleVsCirclePush(ax, az, ar, bx, bz, br) {
  const dx = ax - bx;
  const dz = az - bz;
  const minD = ar + br;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minD * minD) return null;
  const dist = Math.sqrt(distSq) || 0.0001;
  const depth = minD - dist;
  const nx = dx / dist;
  const nz = dz / dist;
  return { px: nx * depth, pz: nz * depth, nx, nz, depth };
}

export function circleVsAABBPush(cx, cz, cr, box) {
  const closestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
  const dx = cx - closestX;
  const dz = cz - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= cr * cr) return null;

  if (distSq > 0.00001) {
    const dist = Math.sqrt(distSq);
    const depth = cr - dist;
    const nx = dx / dist;
    const nz = dz / dist;
    return { px: nx * depth, pz: nz * depth, nx, nz, depth };
  }
  const dLeft = cx - box.minX;
  const dRight = box.maxX - cx;
  const dMinZ = cz - box.minZ;
  const dMaxZ = box.maxZ - cz;
  const m = Math.min(dLeft, dRight, dMinZ, dMaxZ);
  if (m === dLeft) return { px: -(dLeft + cr), pz: 0, nx: -1, nz: 0, depth: dLeft + cr };
  if (m === dRight) return { px: dRight + cr, pz: 0, nx: 1, nz: 0, depth: dRight + cr };
  if (m === dMinZ) return { px: 0, pz: -(dMinZ + cr), nx: 0, nz: -1, depth: dMinZ + cr };
  return { px: 0, pz: dMaxZ + cr, nx: 0, nz: 1, depth: dMaxZ + cr };
}

// Детерминированный генератор случайных чисел для мира
export function mulberry32(seed) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rand = mulberry32(1998);
