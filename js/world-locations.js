// ==========================================
// ЛОКАЦИИ МИРА: ПРОРАБОТАННЫЙ ДОМ, ПРОХОДИМАЯ АЗС-98 (ПРИЛАВОК, ПОЛКИ, ПОДСОБКА, КАНИСТРА, ЩИТОК)
// ==========================================
import { GAME_CONSTANTS, player, boxColliders, fallenClearZones } from './state.js';
import {
  scene,
  makeSignTexture,
  registerEnvLight,
  addCircleCollider,
  localToWorld,
  addRotatedBoxCollider
} from './engine.js';
import { ROAD_TOTAL_LEN, getRoadSampleAtDist, gasSample } from './road.js';

export const worldLocations = {
  cabin: null,
  cabinDoorPivot: null,
  cabinDoorCollider: null,
  gasKeysMesh: null,

  gasStation: null,
  stationDoorPivot: null,
  stationDoorCollider: null,
  canisterMesh: null,
  breakerLeverPivot: null,
  breakerLedMat: null,
  stationPowerVisuals: null,
  pumps: []
};

// ==========================================
// 1. НАЧАЛЬНЫЙ БРЕВЕНЧАТЫЙ ДОМ С ПОЛНЫМ ИНТЕРЬЕРОМ И КОСЯКОМ ДВЕРИ
// ==========================================
function buildLogCabin(cx, cz) {
  const cabin = new THREE.Group();
  cabin.position.set(cx, 0, cz);

  const logDark = new THREE.MeshLambertMaterial({ color: 0x5c3a21, flatShading: true });
  const logLight = new THREE.MeshLambertMaterial({ color: 0x6f4729, flatShading: true });
  const innerWood = new THREE.MeshLambertMaterial({ color: 0x4c301c, flatShading: true });
  const trimWood = new THREE.MeshLambertMaterial({ color: 0x362011, flatShading: true });
  const floorWood = new THREE.MeshLambertMaterial({ color: 0x382315, flatShading: true });
  const roofWood = new THREE.MeshLambertMaterial({ color: 0x3b2414, flatShading: true });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xe2eefc, flatShading: true });
  const windowGlow = new THREE.MeshBasicMaterial({ color: 0xffc764 });
  const windowInnerPane = new THREE.MeshBasicMaterial({ color: 0x18263b });
  const doorMat = new THREE.MeshLambertMaterial({ color: 0x462916, flatShading: true });
  const handleMat = new THREE.MeshBasicMaterial({ color: 0xd9b25f });
  const chimneyMat = new THREE.MeshLambertMaterial({ color: 0x595252, flatShading: true });
  const ironMat = new THREE.MeshLambertMaterial({ color: 0x22262e, flatShading: true });

  const W = 5.4;
  const D = 4.6;
  const logH = 0.36;
  const rows = 7;

  // Деревянный пол внутри дома
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.08, D - 0.1), floorWood);
  floor.position.set(0, 0.04, 0);
  cabin.add(floor);

  const beamXGeo = new THREE.BoxGeometry(W + 0.85, logH * 0.94, 0.34);
  const beamZGeo = new THREE.BoxGeometry(0.34, logH * 0.94, D + 0.85);

  const doorLocalZ = 0.3;
  const doorWidth = 1.05;
  const doorHeight = 1.94;

  for (let i = 0; i < rows; i++) {
    const y = logH * 0.5 + i * logH;
    const mat = i % 2 === 0 ? logDark : logLight;

    const frontLog = new THREE.Mesh(beamXGeo, mat);
    frontLog.position.set(0, y, D / 2);
    const backLog = new THREE.Mesh(beamXGeo, mat);
    backLog.position.set(0, y, -D / 2);
    const leftLog = new THREE.Mesh(beamZGeo, mat);
    leftLog.position.set(-W / 2, y + logH * 0.45, 0);
    cabin.add(frontLog, backLog, leftLog);

    // Правая стена: ряды 0..4 расступаются под дверь, а начиная с 5-го ряда (y >= 1.95) идут цельные брёвна без дырок
    const logYRight = y + logH * 0.45;
    if (logYRight >= 1.95) {
      const rightFull = new THREE.Mesh(beamZGeo, mat);
      rightFull.position.set(W / 2, logYRight, 0);
      cabin.add(rightFull);
    } else {
      const seg1Start = -D / 2 - 0.42;
      const seg1End = doorLocalZ - doorWidth * 0.5;
      const seg1Len = seg1End - seg1Start;
      const rightSeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, logH * 0.94, seg1Len), mat);
      rightSeg1.position.set(W / 2, logYRight, (seg1Start + seg1End) * 0.5);

      const seg2Start = doorLocalZ + doorWidth * 0.5;
      const seg2End = D / 2 + 0.42;
      const seg2Len = seg2End - seg2Start;
      const rightSeg2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, logH * 0.94, seg2Len), mat);
      rightSeg2.position.set(W / 2, logYRight, (seg2Start + seg2End) * 0.5);

      cabin.add(rightSeg1, rightSeg2);
    }
  }

  // Массивный дверной косяк, порог и верхняя перемычка (притолока) — полностью закрывают стыки вокруг двери
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.38, doorHeight + 0.06, 0.08), trimWood);
  jambL.position.set(W / 2, 0.08 + doorHeight * 0.5, doorLocalZ - doorWidth * 0.5 + 0.02);
  const jambR = jambL.clone();
  jambR.position.z = doorLocalZ + doorWidth * 0.5 - 0.02;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.14, doorWidth + 0.14), trimWood);
  lintel.position.set(W / 2, 0.08 + doorHeight, doorLocalZ);
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, doorWidth + 0.1), trimWood);
  threshold.position.set(W / 2, 0.09, doorLocalZ);
  cabin.add(jambL, jambR, lintel, threshold);

  // Потолок и стропила внутри дома
  const wallTop = rows * logH + 0.15;
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(W - 0.2, 0.14, D - 0.2), innerWood);
  ceiling.position.set(0, wallTop, 0);
  cabin.add(ceiling);

  for (let step = 0; step < 4; step++) {
    const wStep = W - step * 1.15;
    const yStep = wallTop + step * 0.36;
    const g1 = new THREE.Mesh(new THREE.BoxGeometry(wStep, 0.35, 0.32), logDark);
    g1.position.set(0, yStep, D / 2);
    const g2 = g1.clone();
    g2.position.z = -D / 2;
    cabin.add(g1, g2);
  }

  const slopeLen = 3.6;
  const slopeGeo = new THREE.BoxGeometry(slopeLen, 0.22, D + 1.4);
  const snowSlopeGeo = new THREE.BoxGeometry(slopeLen + 0.12, 0.16, D + 1.5);

  const leftRoof = new THREE.Mesh(slopeGeo, roofWood);
  leftRoof.position.set(-1.42, wallTop + 0.72, 0);
  leftRoof.rotation.z = 0.52;
  const leftSnow = new THREE.Mesh(snowSlopeGeo, snowMat);
  leftSnow.position.set(-1.46, wallTop + 0.87, 0);
  leftSnow.rotation.z = 0.52;

  const rightRoof = new THREE.Mesh(slopeGeo, roofWood);
  rightRoof.position.set(1.42, wallTop + 0.72, 0);
  rightRoof.rotation.z = -0.52;
  const rightSnow = new THREE.Mesh(snowSlopeGeo, snowMat);
  rightSnow.position.set(1.46, wallTop + 0.87, 0);
  rightSnow.rotation.z = -0.52;
  cabin.add(leftRoof, leftSnow, rightRoof, rightSnow);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 0.65), chimneyMat);
  chimney.position.set(-1.1, wallTop + 1.55, -0.8);
  cabin.add(chimney);

  // Открываемая дверь на петлях с ручками с обеих сторон
  const doorPivot = new THREE.Group();
  doorPivot.position.set(W / 2 + 0.04, 0.10, doorLocalZ - doorWidth * 0.5 + 0.05);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.11, doorHeight - 0.08, doorWidth - 0.10), doorMat);
  doorLeaf.position.set(0, (doorHeight - 0.08) * 0.5, (doorWidth - 0.10) * 0.5);
  const handleOut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.12), handleMat);
  handleOut.position.set(0, 0.94, doorWidth - 0.22);
  doorPivot.add(doorLeaf, handleOut);
  cabin.add(doorPivot);
  worldLocations.cabinDoorPivot = doorPivot;

  // Крыльцо
  const porch = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.9), logLight);
  porch.position.set(W / 2 + 0.62, 0.08, doorLocalZ);
  cabin.add(porch);

  // Окна (снаружи тёплые, изнутри видна морозная ночь)
  function makeWindow(x, y, z, rotY) {
    const wg = new THREE.Group();
    const outerPane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.85), windowGlow);
    outerPane.position.z = 0.06;
    const innerPane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.85), windowInnerPane);
    innerPane.position.z = -0.06;
    innerPane.rotation.y = Math.PI;
    const frameH = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.09, 0.16), roofWood);
    const frameV = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.95, 0.16), roofWood);
    wg.add(outerPane, innerPane, frameH, frameV);
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    cabin.add(wg);
  }
  makeWindow(0, 1.45, D / 2 + 0.14, 0);
  makeWindow(0, 1.45, -D / 2 - 0.14, Math.PI);
  makeWindow(W / 2 + 0.14, 1.45, -1.15, Math.PI / 2);

  // ==========================================
  // ИНТЕРЬЕР ДОМА: СТОЛ, КЛЮЧИ, КРОВАТЬ, ПЕЧКА-БУРЖУЙКА, ПОЛОВИК
  // ==========================================
  // 1) Деревянный стол с лампой, радио и ключами от АЗС
  const tableLocalX = -1.45;
  const tableLocalZ = -1.05;
  const tableGroup = new THREE.Group();
  tableGroup.position.set(tableLocalX, 0.08, tableLocalZ);

  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.55), logLight);
  tableTop.position.y = 0.78;
  tableGroup.add(tableTop);

  for (const lx of [-0.46, 0.46]) {
    for (const lz of [-0.68, 0.68]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.78, 0.09), logDark);
      leg.position.set(lx, 0.39, lz);
      tableGroup.add(leg);
    }
  }

  // Старое радио на столе
  const tableRadio = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, 0.38), innerWood);
  tableRadio.position.set(-0.22, 0.92, -0.42);
  tableRadio.rotation.y = 0.25;
  const tableRadioDial = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.07),
    new THREE.MeshBasicMaterial({ color: 0x3b6e4c })
  );
  tableRadioDial.position.set(-0.078, 0.94, -0.42);
  tableRadioDial.rotation.y = Math.PI / 2 + 0.25;
  tableGroup.add(tableRadio, tableRadioDial);

  // Керосиновая лампа на углу стола
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 7), chimneyMat);
  lampBase.position.set(-0.18, 0.88, 0.45);
  const lampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.20, 7), windowGlow);
  lampGlass.position.set(-0.18, 1.03, 0.45);
  tableGroup.add(lampBase, lampGlass);

  // 3D Ключи от АЗС на столе
  const keysGroup = new THREE.Group();
  keysGroup.position.set(0.18, 0.84, 0.02);

  const keyMetalMat = new THREE.MeshBasicMaterial({ color: 0xffd65c });
  const keyTagMat = new THREE.MeshBasicMaterial({ color: 0x2a7de1 });

  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 5, 10), keyMetalMat);
  keyRing.rotation.x = Math.PI / 2;
  const keyBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.024), keyMetalMat);
  keyBlade1.position.set(0.09, 0, 0.02);
  keyBlade1.rotation.y = 0.22;
  const keyBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.022), keyMetalMat);
  keyBlade2.position.set(0.08, 0.004, -0.03);
  keyBlade2.rotation.y = -0.35;
  const keyTag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.055), keyTagMat);
  keyTag.position.set(-0.08, 0.003, 0.03);
  keyTag.rotation.y = 0.4;

  keysGroup.add(keyRing, keyBlade1, keyBlade2, keyTag);
  tableGroup.add(keysGroup);
  worldLocations.gasKeysMesh = keysGroup;
  cabin.add(tableGroup);

  // 2) Половик в центре комнаты и табурет
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.02, 1.35),
    new THREE.MeshLambertMaterial({ color: 0x6b2c2c, flatShading: true })
  );
  rug.position.set(0.25, 0.09, 0.25);
  const stoolTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), logDark);
  stoolTop.position.set(0.45, 0.46, -0.35);
  cabin.add(rug, stoolTop);

  // 3) Деревянная кровать у южной стены (local x = -1.45, z = +1.55)
  const bedGroup = new THREE.Group();
  bedGroup.position.set(-1.45, 0.08, 1.55);
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 0.92), logDark);
  bedFrame.position.y = 0.17;
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.12, 0.84),
    new THREE.MeshLambertMaterial({ color: 0x2d4a3e, flatShading: true })
  );
  blanket.position.set(0.18, 0.38, 0);
  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.12, 0.62),
    new THREE.MeshLambertMaterial({ color: 0xc8d2de, flatShading: true })
  );
  pillow.position.set(-0.68, 0.40, 0);
  bedGroup.add(bedFrame, blanket, pillow);
  cabin.add(bedGroup);

  // 4) Чугунная печка-буржуйка в дальнем северо-восточном углу (local x = +1.75, z = -1.55)
  const stoveGroup = new THREE.Group();
  stoveGroup.position.set(1.75, 0.08, -1.55);
  const stoveBody = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.68), ironMat);
  stoveBody.position.y = 0.36;
  const stoveEmber = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.16),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f })
  );
  stoveEmber.position.set(-0.345, 0.34, 0);
  stoveEmber.rotation.y = -Math.PI / 2;
  const stovePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.85, 6), ironMat);
  stovePipe.position.set(0.12, 1.62, -0.12);
  stoveGroup.add(stoveBody, stoveEmber, stovePipe);
  cabin.add(stoveGroup);

  // Фонарь на крыльце
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), windowGlow);
  lantern.position.set(W / 2 + 0.35, 2.2, doorLocalZ);
  cabin.add(lantern);

  // Тёплый свет внутри дома и на крыльце
  registerEnvLight(cx + tableLocalX + 0.2, 1.55, cz + tableLocalZ + 0.3, 0xffbe6b, 1.9, 14);
  registerEnvLight(cx + W / 2 + 1.5, 2.3, cz + 0.5, 0xffb85c, 2.1, 22);

  scene.add(cabin);

  // Коллайдеры стен дома (с проёмом под дверь), мебели и закрытой двери
  const wallT = 0.42;
  const doorWorldZ = cz + doorLocalZ;

  boxColliders.push({
    minX: cx - W / 2 - wallT,
    maxX: cx - W / 2 + 0.18,
    minZ: cz - D / 2 - wallT,
    maxZ: cz + D / 2 + wallT
  });
  boxColliders.push({
    minX: cx - W / 2 - wallT,
    maxX: cx + W / 2 + wallT,
    minZ: cz - D / 2 - wallT,
    maxZ: cz - D / 2 + 0.18
  });
  boxColliders.push({
    minX: cx - W / 2 - wallT,
    maxX: cx + W / 2 + wallT,
    minZ: cz + D / 2 - 0.18,
    maxZ: cz + D / 2 + wallT
  });
  boxColliders.push({
    minX: cx + W / 2 - 0.16,
    maxX: cx + W / 2 + wallT,
    minZ: cz - D / 2 - wallT,
    maxZ: doorWorldZ - 0.62
  });
  boxColliders.push({
    minX: cx + W / 2 - 0.16,
    maxX: cx + W / 2 + wallT,
    minZ: doorWorldZ + 0.62,
    maxZ: cz + D / 2 + wallT
  });

  const doorCol = {
    minX: cx + W / 2 - 0.12,
    maxX: cx + W / 2 + 0.18,
    minZ: doorWorldZ - 0.62,
    maxZ: doorWorldZ + 0.62
  };
  boxColliders.push(doorCol);
  worldLocations.cabinDoorCollider = doorCol;

  // Коллайдер стола, кровати и печки
  boxColliders.push({
    minX: cx + tableLocalX - 0.58,
    maxX: cx + tableLocalX + 0.58,
    minZ: cz + tableLocalZ - 0.80,
    maxZ: cz + tableLocalZ + 0.80
  });
  boxColliders.push({
    minX: cx - 1.45 - 0.98,
    maxX: cx - 1.45 + 0.98,
    minZ: cz + 1.55 - 0.50,
    maxZ: cz + 1.55 + 0.50
  });
  boxColliders.push({
    minX: cx + 1.75 - 0.38,
    maxX: cx + 1.75 + 0.38,
    minZ: cz - 1.55 - 0.38,
    maxZ: cz - 1.55 + 0.38
  });

  worldLocations.cabin = {
    group: cabin,
    cx,
    cz,
    W,
    D,
    keysWorldX: cx + tableLocalX + 0.18,
    keysWorldZ: cz + tableLocalZ + 0.02,
    doorWorldX: cx + W / 2,
    doorWorldZ
  };
}

export function setCabinDoorOpen(isOpen) {
  player.storyFlags.cabinDoorOpen = isOpen;
  const col = worldLocations.cabinDoorCollider;
  if (!col) return;

  const idx = boxColliders.indexOf(col);
  if (isOpen) {
    if (idx !== -1) boxColliders.splice(idx, 1);
  } else {
    if (idx === -1) boxColliders.push(col);
  }
}

// ==========================================
// 2. ПРОРАБОТАННАЯ АЗС-98 (МАГАЗИН, ПРИЛАВОК, ПОЛКИ, ПОДСОБКА, КАНИСТРА, ЩИТОК)
// ==========================================
function buildGasStation(sample) {
  const gs = new THREE.Group();
  const gx = sample.x;
  const gz = sample.z;
  const rot = sample.rotY;
  gs.position.set(gx, 0, gz);
  gs.rotation.y = rot;

  const apronMat = new THREE.MeshLambertMaterial({ color: 0x303845, flatShading: true });
  const concreteMat = new THREE.MeshLambertMaterial({ color: 0x8994a3, flatShading: true });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xc2ccd6, flatShading: true });
  const wallLowerMat = new THREE.MeshLambertMaterial({ color: 0x4b5c6b, flatShading: true });
  const innerWallMat = new THREE.MeshLambertMaterial({ color: 0x9aa8b5, flatShading: true });
  const floorTileMat = new THREE.MeshLambertMaterial({ color: 0x6c7785, flatShading: true });
  const tealMat = new THREE.MeshLambertMaterial({ color: 0x1a535c, flatShading: true });
  const orangeMat = new THREE.MeshLambertMaterial({ color: 0xe66f28, flatShading: true });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x20252e, flatShading: true });
  const woodCrateMat = new THREE.MeshLambertMaterial({ color: 0x6e492b, flatShading: true });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xe2eefc, flatShading: true });

  // Материалы освещения АЗС (до включения щитка горят тускло, после — ярко)
  const canopyTubeMat =
