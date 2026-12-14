// ==========================================
// ПЕРЕНОС ДОМА В ГЛУБЬ ЛЕСА, ОБУСТРОЙСТВО ПОЛЯНЫ И ОСВЕЩЕНИЕ ТРОПЫ
// ==========================================
import { GAME_CONSTANTS, boxColliders, envLightSources } from './state.js';
import { scene, makeSignTexture, registerEnvLight, addCircleCollider } from './engine.js';
import { getTrailSampleAtRatio } from './road.js';
import { worldLocations } from './world-locations.js';

function relocateCabinToForest() {
  const cab = worldLocations.cabin;
  if (!cab) return;

  const oldCx = cab.cx;
  const oldCz = cab.cz;
  const targetX = GAME_CONSTANTS.CABIN_POS.x;
  const targetZ = GAME_CONSTANTS.CABIN_POS.z;
  const dx = targetX - oldCx;
  const dz = targetZ - oldCz;

  if (Math.hypot(dx, dz) < 0.01) return;

  // Сдвигаем 3D-группу дома целиком
  cab.group.position.x += dx;
  cab.group.position.z += dz;

  // Сдвигаем все коллайдеры стен, двери и мебели дома
  for (let i = 0; i < boxColliders.length; i++) {
    const b = boxColliders[i];
    const bcx = (b.minX + b.maxX) * 0.5;
    const bcz = (b.minZ + b.maxZ) * 0.5;
    if (Math.hypot(bcx - oldCx, bcz - oldCz) < 6.0) {
      b.minX += dx;
      b.maxX += dx;
      b.minZ += dz;
      b.maxZ += dz;
    }
  }

  // Сдвигаем внутренний свет лампы и фонарь крыльца
  for (let i = 0; i < envLightSources.length; i++) {
    const src = envLightSources[i];
    if (Math.hypot(src.x - oldCx, src.z - oldCz) < 8.5) {
      src.x += dx;
      src.z += dz;
    }
  }

  // Обновляем мировые координаты интерактивных точек дома
  cab.cx = targetX;
  cab.cz = targetZ;
  cab.keysWorldX += dx;
  cab.keysWorldZ += dz;
  cab.doorWorldX += dx;
  cab.doorWorldZ += dz;
}

function buildCabinClearingDetails(cx, cz) {
  const grp = new THREE.Group();
  grp.position.set(cx, 0, cz);

  const woodDark = new THREE.MeshLambertMaterial({ color: 0x4a2e1a, flatShading: true });
  const woodMid  = new THREE.MeshLambertMaterial({ color: 0x694327, flatShading: true });
  const woodCut  = new THREE.MeshLambertMaterial({ color: 0xb99166, flatShading: true });
  const ironMat  = new THREE.MeshLambertMaterial({ color: 0x454d59, flatShading: true });
  const snowMat  = new THREE.MeshLambertMaterial({ color: 0xdfeafa, flatShading: true });

  // 1) Поленница под заснеженным навесом у южной стены дома
  const shed = new THREE.Group();
  shed.position.set(-0.4, 0, 2.95);

  const logGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.62, 6);
  logGeo.rotateX(Math.PI / 2);
  for (let row = 0; row < 4; row++) {
    const cols = 6 - (row % 2);
    for (let col = 0; col < cols; col++) {
      const log = new THREE.Mesh(logGeo, (row + col) % 2 === 0 ? woodDark : woodMid);
      log.position.set(-0.72 + col * 0.28 + (row % 2) * 0.13, 0.13 + row * 0.21, 0);
      shed.add(log);
    }
  }
  for (const px of [-0.96, 0.96]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.35, 0.10), woodDark);
    post.position.set(px, 0.67, 0.24);
    shed.add(post);
  }
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.08, 0.92), woodDark);
  shedRoof.position.set(0, 1.38, 0.02);
  shedRoof.rotation.x = 0.22;
  const shedSnow = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.95), snowMat);
  shedSnow.position.set(0, 1.47, 0.03);
  shedSnow.rotation.x = 0.22;
  shed.add(shedRoof, shedSnow);
  grp.add(shed);

  boxColliders.push({
    minX: cx - 1.5,
    maxX: cx + 0.7,
    minZ: cz + 2.45,
    maxZ: cz + 3.45
  });

  // 2) Пень для колки дров, воткнутый топор и колотые поленья у крыльца
  const stumpX = 3.5;
  const stumpZ = 3.2;
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.66, 7), woodDark);
  stump.position.set(stumpX, 0.33, stumpZ);
  const stumpTop = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.04, 7), woodCut);
  stumpTop.position.set(stumpX, 0.66, stumpZ);

  const axeGroup = new THREE.Group();
  axeGroup.position.set(stumpX + 0.04, 0.74, stumpZ - 0.02);
  axeGroup.rotation.set(0.15, 0.5, -0.52);
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.04), ironMat);
  const axeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.58, 0.035), woodMid);
  axeHandle.position.set(-0.07, 0.26, 0);
  axeGroup.add(axeHead, axeHandle);

  const split1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.14), woodCut);
  split1.position.set(stumpX - 0.55, 0.06, stumpZ + 0.25);
  split1.rotation.y = 0.6;
  const split2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.13), woodMid);
  split2.position.set(stumpX - 0.42, 0.06, stumpZ - 0.38);
  split2.rotation.y = -0.45;
  grp.add(stump, stumpTop, axeGroup, split1, split2);
  addCircleCollider(cx + stumpX, cz + stumpZ, 0.48);

  // 3) Невысокий деревянный заборчик по краям выхода на тропу (проём ~4.4 м)
  function addFenceSegment(x, zStart, zEnd, tilt) {
    const len = zEnd - zStart;
    const zMid = (zStart + zEnd) * 0.5;
    const postGeo = new THREE.CylinderGeometry(0.065, 0.08, 1.18, 5);
    for (const pz of [zStart, zMid, zEnd]) {
      const p = new THREE.Mesh(postGeo, woodDark);
      p.position.set(x, 0.58, pz);
      p.rotation.z = tilt;
      grp.add(p);
    }
    for (const ry of [0.46, 0.86]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.10, len + 0.18), woodMid);
      rail.position.set(x, ry, zMid);
      grp.add(rail);
    }
    boxColliders.push({
      minX: cx + x - 0.18,
      maxX: cx + x + 0.18,
      minZ: cz + zStart - 0.12,
      maxZ: cz + zEnd + 0.12
    });
  }
  addFenceSegment(5.8, -4.3, -1.9,  0.04);
  addFenceSegment(5.8,  2.5,  4.9, -0.05);

  // 4) Угловые сугробы у основания сруба
  const driftSpecs = [
    { x: -3.1, z: -2.0, sx: 1.4, sy: 0.45, sz: 1.8 },
    { x: -2.6, z:  2.7, sx: 1.7, sy: 0.50, sz: 1.3 },
    { x:  1.9, z: -2.8, sx: 1.6, sy: 0.42, sz: 1.2 },
    { x:  2.7, z:  2.6, sx: 1.1, sy: 0.36, sz: 1.1 }
  ];
  const driftGeo = new THREE.DodecahedronGeometry(0.85, 0);
  for (const d of driftSpecs) {
    const mound = new THREE.Mesh(driftGeo, snowMat);
    mound.position.set(d.x, d.sy * 0.45, d.z);
    mound.scale.set(d.sx, d.sy, d.sz);
    grp.add(mound);
  }

  scene.add(grp);
}

function buildTrailLighting() {
  const poleWoodMat = new THREE.MeshLambertMaterial({ color: 0x452d1b, flatShading: true });
  const ironMat     = new THREE.MeshLambertMaterial({ color: 0x22262e, flatShading: true });
  const bulbMat     = new THREE.MeshBasicMaterial({ color: 0xffd57a });
  const beamMat     = new THREE.MeshBasicMaterial({
    color: 0xffb85c,
    transparent: true,
    opacity: 0.085,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });

  // 1) Промежуточный лесной фонарь на середине тропы
  const mid = getTrailSampleAtRatio(0.48);
  const lanternX = mid.x + mid.rx * 1.95;
  const lanternZ = mid.z + mid.rz * 1.95;

  const midLamp = new THREE.Group();
  midLamp.position.set(lanternX, 0, lanternZ);
  midLamp.rotation.y = mid.rotY;

  const midPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.25, 6), poleWoodMat);
  midPole.position.y = 1.62;
  const midArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), poleWoodMat);
  midArm.position.set(-0.42, 3.05, 0);
  const midBrace = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), poleWoodMat);
  midBrace.position.set(-0.22, 2.82, 0);
  midBrace.rotation.z = 0.72;

  const cage = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.26), ironMat);
  cage.position.set(-0.82, 2.84, 0);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.20), bulbMat);
  glass.position.set(-0.82, 2.82, 0);
  const midBeam = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.85, 7, 1, true), beamMat);
  midBeam.position.set(-0.82, 1.42, 0);

  midLamp.add(midPole, midArm, midBrace, cage, glass, midBeam);
  scene.add(midLamp);
  addCircleCollider(lanternX, lanternZ, 0.16);
  registerEnvLight(lanternX - mid.rx * 0.82, 2.75, lanternZ - mid.rz * 0.82, 0xffb354, 1.55, 18);

  // 2) Придорожный столб у стоянки машины + указатель направления к АЗС и вышке
  const roadLampX = -11.4;
  const roadLampZ = -0.8;
  const roadLamp = new THREE.Group();
  roadLamp.position.set(roadLampX, 0, roadLampZ);
  roadLamp.rotation.y = -0.42;

  const utilPole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.15, 5.5, 6), poleWoodMat);
  utilPole.position.y = 2.75;
  const utilArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.85, 5), ironMat);
  utilArm.position.set(0.78, 5.42, 0);
  utilArm.rotation.z = -1.25;
  const utilHood = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.32), ironMat);
  utilHood.position.set(1.52, 5.66, 0);
  const utilBulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.22), bulbMat);
  utilBulb.position.set(1.52, 5.58, 0);
  const utilBeam = new THREE.Mesh(new THREE.ConeGeometry(2.8, 5.2, 7, 1, true), beamMat);
  utilBeam.position.set(1.52, 3.0, 0);

  const signTex = makeSignTexture(['АЗС 1 КМ', '← ВЫШКА 5 КМ'], {
    w: 224,
    h: 96,
    bg: '#2c1e14',
    fg: '#f2dfb8',
    border: '#6e523a',
    lineColors: ['#ffd98a', '#dce6f2'],
    fontSizes: [28, 22]
  });
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.48, 1.12),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signBoard.position.set(-0.14, 2.32, 0);
  signBoard.rotation.y = Math.PI;

  roadLamp.add(utilPole, utilArm, utilHood, utilBulb, utilBeam, signBoard);
  scene.add(roadLamp);

  addCircleCollider(roadLampX, roadLampZ, 0.22);
  registerEnvLight(roadLampX + 1.38, 5.0, roadLampZ - 0.62, 0xffb85c, 2.15, 25);
}

export function initCabinArea() {
  relocateCabinToForest();
  buildCabinClearingDetails(GAME_CONSTANTS.CABIN_POS.x, GAME_CONSTANTS.CABIN_POS.z);
  buildTrailLighting();
}
