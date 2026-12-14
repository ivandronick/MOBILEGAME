// PS1-сцена, камера, рендерер, генератор вывесок и пул динамического света
const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.fogColor);
scene.fog = new THREE.FogExp2(CONFIG.fogColor, CONFIG.fogDensity);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 160);
camera.rotation.order = 'YXZ';

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
function updateResolution() {
  const targetWidth = 320;
  const targetHeight = Math.max(180, Math.round(targetWidth * (window.innerHeight / window.innerWidth)));
  renderer.setSize(targetWidth, targetHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
updateResolution();
window.addEventListener('resize', updateResolution);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0x3a5075, 0.68));
const moonLight = new THREE.DirectionalLight(0x8eb3e8, 0.44);
moonLight.position.set(28, 52, 22);
scene.add(moonLight);

const moonDisc = new THREE.Mesh(
  new THREE.CircleGeometry(7.5, 10),
  new THREE.MeshBasicMaterial({ color: 0xcfe0f8, fog: false })
);
scene.add(moonDisc);

function mulberry32(seed) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(1998);

function makeSignTexture(lines, opts = {}) {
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
    ctx.font = 'bold ' + ((opts.fontSizes && opts.fontSizes[i]) || Math.floor(step * 0.68)) + 'px Courier New, monospace';
    ctx.fillText(line, w / 2, step * (i + 0.75));
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

const EnvLights = (() => {
  const sources = [];
  const pool = [];
  let frame = 0;

  for (let i = 0; i < 4; i++) {
    const pl = new THREE.PointLight(0xffb85c, 0, 26);
    pl.position.set(0, -100, 0);
    scene.add(pl);
    pool.push(pl);
  }

  return {
    register(x, y, z, color, intensity, distance, id = null, enabled = true) {
      const item = { id, x, y, z, color, intensity, distance, enabled };
      sources.push(item);
      return item;
    },
    setEnabled(id, enabled) {
      for (let i = 0; i < sources.length; i++) {
        if (sources[i].id === id) sources[i].enabled = enabled;
      }
    },
    update(fx, fz) {
      if ((frame++ % 3) !== 0) return;
      const scored = [];
      for (let i = 0; i < sources.length; i++) {
        const src = sources[i];
        if (!src.enabled) continue;
        const dSq = (src.x - fx) * (src.x - fx) + (src.z - fz) * (src.z - fz);
        if (dSq < 68 * 68) scored.push({ src, dSq });
      }
      scored.sort((a, b) => a.dSq - b.dSq);
      for (let i = 0; i < pool.length; i++) {
        const pl = pool[i];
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
  };
})();
