// ==========================================
// ДЕТАЛИ ПОЛЯНЫ ДОМА, ЛЕСНОЙ ТРОПЫ, ФОНАРЕЙ И СТАРТОВОЙ ПОЗИЦИИ МАШИНЫ
// ==========================================
import { GAME_CONSTANTS, cars, boxColliders } from './state.js';
import { scene, registerEnvLight, addCircleCollider } from './engine.js';
import { getCabinPathSampleAtDist } from './road.js';

function buildCabinYardProps() {
  const { x: cx, z: cz } = GAME_CONSTANTS.CABIN_POS;
  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);

  const woodDark = new THREE.MeshLambertMaterial({ color: 0x4b2f1c, flatShading: true });
  const woodMid  = new THREE.MeshLambertMaterial({ color: 0x624026, flatShading: true });
  const barkMat  = new THREE.MeshLambertMaterial({ color: 0x3b2517, flatShading: true });
  const cutMat   = new THREE.MeshLambertMaterial({ color: 0xc29e6c, flatShading: true });
  const snowMat  = new THREE.MeshLambertMaterial({ color: 0xe0ecfa, flatShading: true });
  const steelMat = new THREE.MeshLambertMaterial({ color: 0x7b8594, flatShading: true });

  // Ступеньки с крыльца на тропу
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 1.55), woodMid);
  step1.position.set(3.92, 0.04, 0.3);
  grp.add(step1);

  // Заснеженная поленница у южной стены дома
  const pileX = -0.35;
  const pileZ = 2.75;
  const pileBase = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.86, 0.62), woodDark);
  pileBase.position.set(pileX, 0.43, pileZ);
  const pileSnow = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.14, 0.68), snowMat);
  pileSnow.position.set(pileX, 0.90, pileZ);
  grp.add(pileBase, pileSnow);

  for (let row = 0; row < 3; row++) {
    for (let col = -3; col <= 3; col++) {
      const logEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.66, 5), cutMat);
      logEnd.rotation.x = Math.PI / 2;
      logEnd.position.set(pileX + col * 0.27, 0.16 + row * 0.24, pileZ);
      grp.add(logEnd);
    }
  }
  boxColliders.push({
    minX: cx + pileX - 1.08,
    maxX: cx + pileX + 1.08,
    minZ: cz + pileZ - 0.38,
    maxZ: cz + pileZ + 0.38
  });

  // Чурбак для колки дров и воткнутый топор возле крыльца
  const stumpX = 2.35;
  const stumpZ = 2.55;
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.62, 7), barkMat);
  stump.position.set(stumpX, 0.31, stumpZ);
  const stumpTop = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 7), cutMat);
  stumpTop.position.set(stumpX, 0.63, stumpZ);

  const axeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.07), woodMid);
  axeHandle.position.set(stumpX + 0.12, 0.86, stumpZ);
  axeHandle.rotation.z = -0.52;
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.04), steelMat);
  axeHead.position.set(stumpX - 0.02, 0.68, stumpZ);
  axeHead.rotation.z = -0.35;
  grp.add(stump, stumpTop, axeHandle, axeHead);
  addCircleCollider(cx + stumpX, cz + stumpZ, 0.42);

  // Покосившийся деревянный забор с северной стороны крыльца
  const fenceZ = -2.55;
  for (const fx of [3.5, 5.1, 6.7]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 0.14), woodDark);
    post.position.set(fx, 0.52, fenceZ);
    post.rotation.z = (fx === 5.1 ? -0.06 : 0.04);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.18), snowMat);
    cap.position.set(fx, 1.07, fenceZ);
    grp.add(post, cap);
  }
  for (const ry of [0.38, 0.78]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.09, 0.07), woodMid);
    rail.position.set(5.1, ry, fenceZ);
    rail.rotation.z = -0.02;
    grp.add(rail);
  }
  boxColliders.push({
    minX: cx + 3.4,
    maxX: cx + 6.85,
    minZ: cz + fenceZ - 0.22,
    maxZ: cz + fenceZ + 0.22
  });

  scene.add(grp);
}

function buildWoodenLanternPost(wx, wz, yaw, poleHeight, lightColor, intensity, distance) {
  const grp = new THREE.Group();
  grp.position.set(wx, 0, wz);
  grp.rotation.y = yaw;

  const poleMat = new THREE.MeshLambertMaterial({ color: 0x452d1d, flatShading: true });
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x20242c, flatShading: true });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xe0ecfa, flatShading: true });
  const beamMat = new THREE.MeshBasicMaterial({
    color: lightColor,
    transparent: true,
    opacity: 0.09,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, poleHeight, 6), poleMat);
  pole.position.y = poleHeight * 0.5;

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.09), poleMat);
  arm.position.set(0.42, poleHeight - 0.18, 0);

  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.07), poleMat);
  brace.position.set(0.24, poleHeight - 0.44, 0);
  brace.rotation.z = 0.78;

  const armSnow = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.12), snowMat);
  armSnow.position.set(0.42, poleHeight - 0.11, 0);

  const lampX = 0.82;
  const lampY = poleHeight - 0.42;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.16, 6), ironMat);
  hood.position.set(lampX, lampY + 0.16, 0);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), bulbMat);
  bulb.position.set(lampX, lampY, 0);

  const beamH = Math.max(2.2, lampY - 0.2);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.9, beamH, 7, 1, true), beamMat);
  beam.position.set(lampX, beamH * 0.5, 0);

  grp.add(pole, arm, brace, armSnow, hood, bulb, beam);
  scene.add(grp);

  addCircleCollider(wx, wz, 0.26);

  const lx = wx + Math.cos(yaw) * lampX;
  const lz = wz - Math.sin(yaw) * lampX;
  registerEnvLight(lx, lampY - 0.15, lz, lightColor, intensity, distance);
}

function buildTrailMarkersAndProps() {
  const stakeMat = new THREE.MeshLambertMaterial({ color: 0x573b26, flatShading: true });
  const snowMat  = new THREE.MeshLambertMaterial({ color: 0xdfecfa, flatShading: true });
  const tagMat   = new THREE.MeshBasicMaterial({ color: 0xd96b27 });
  const rockMat  = new THREE.MeshLambertMaterial({ color: 0x4b5666, flatShading: true });

  // Деревянные вешки вдоль изгибов тропинки
  const stakes = [
    { s:  5.0, side:  1 },
    { s: 10.5, side: -1 },
    { s: 16.5, side:  1 },
    { s: 22.0, side: -1 }
  ];
  stakes.forEach((st, idx) => {
    const p = getCabinPathSampleAtDist(st.s);
    const ox = p.x + p.rx * st.side * 1.55;
    const oz = p.z + p.rz * st.side * 1.55;

    const g = new THREE.Group();
    g.position.set(ox, 0, oz);
    g.rotation.z = (idx % 2 === 0 ? 0.08 : -0.07);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.05, 5), stakeMat);
    post.position.y = 0.50;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.13, 5), tagMat);
    band.position.y = 0.84;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.14), snowMat);
    cap.position.y = 1.04;

    g.add(post, band, cap);
    scene.add(g);
  });

  // Фонарь на середине лесной тропы (ориентир в тумане)
  const midP = getCabinPathSampleAtDist(13.8);
  const midX = midP.x - midP.rx * 1.95;
  const midZ = midP.z - midP.rz * 1.95;
  const midYaw = Math.atan2(-(midP.z - midZ), midP.x - midX);
  buildWoodenLanternPost(midX, midZ, midYaw, 3.25, 0xffb454, 1.55, 18);

  // Придорожный фонарь у кармана с машиной
  const cl = GAME_CONSTANTS.CAR_LANTERN_POS;
  const mainCar = GAME_CONSTANTS.CAR_CONFIGS[0];
  const carYaw = mainCar ? Math.atan2(-(mainCar.z - cl.z), mainCar.x - cl.x) : 0;
  buildWoodenLanternPost(cl.x, cl.z, carYaw, 4.45, 0xffba60, 1.85, 22);

  // Заснеженные валуны по краям тропы
  const rocks = [
    { s:  7.8, side: -1, off: 2.35, r: 0.62 },
    { s: 18.8, side:  1, off: 2.45, r: 0.55 }
  ];
  rocks.forEach((rk) => {
    const p = getCabinPathSampleAtDist(rk.s);
    const rx = p.x + p.rx * rk.side * rk.off;
    const rz = p.z + p.rz * rk.side * rk.off;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rk.r, 0), rockMat);
    rock.position.set(rx, rk.r * 0.45, rz);
    rock.scale.set(1.25, 0.72, 1.0);
    const rSnow = new THREE.Mesh(new THREE.DodecahedronGeometry(rk.r * 0.78, 0), snowMat);
    rSnow.position.set(rx, rk.r * 0.68, rz);
    rSnow.scale.set(1.1, 0.35, 0.9);
    scene.add(rock, rSnow);
    addCircleCollider(rx, rz, rk.r * 0.95);
  });
}

function applyInitialCarRotations() {
  GAME_CONSTANTS.CAR_CONFIGS.forEach((cfg, idx) => {
    const car = cars[idx];
    if (!car || typeof cfg.rotY !== 'number') return;
    car.rotY = cfg.rotY;
    car.predRotY = cfg.rotY;
    car.mesh.rotation.y = cfg.rotY;
  });
}

export function initCabinTrail() {
  buildCabinYardProps();
  buildTrailMarkersAndProps();
  applyInitialCarRotations();
}
