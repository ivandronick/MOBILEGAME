// ==========================================
// ЛОКАЦИИ МИРА: ПРОХОДИМЫЙ ДОМИК С ИНТЕРЬЕРОМ, АЗС-98, ПОВАЛЕННЫЕ ДЕРЕВЬЯ, ФОНАРИ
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
  pumps: []
};

function buildLogCabin(cx, cz) {
  const cabin = new THREE.Group();
  cabin.position.set(cx, 0, cz);

  const logDark = new THREE.MeshLambertMaterial({ color: 0x5c3a21, flatShading: true });
  const logLight = new THREE.MeshLambertMaterial({ color: 0x6f4729, flatShading: true });
  const innerWood = new THREE.MeshLambertMaterial({ color: 0x4c301c, flatShading: true });
  const floorWood = new THREE.MeshLambertMaterial({ color: 0x382315, flatShading: true });
  const roofWood = new THREE.MeshLambertMaterial({ color: 0x3b2414, flatShading: true });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xe2eefc, flatShading: true });
  const windowGlow = new THREE.MeshBasicMaterial({ color: 0xffc764 });
  const windowInnerPane = new THREE.MeshBasicMaterial({ color: 0x18263b });
  const doorMat = new THREE.MeshLambertMaterial({ color: 0x462916, flatShading: true });
  const handleMat = new THREE.MeshBasicMaterial({ color: 0xd9b25f });
  const chimneyMat = new THREE.MeshLambertMaterial({ color: 0x595252, flatShading: true });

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

  // Проём под дверь на правой стене (z от -0.25 до +0.85 в локальных координатах дома)
  const doorLocalZ = 0.3;
  const doorWidth = 1.05;
  const doorHeight = 1.98;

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

    // Правая стена: выше дверного проёма идёт цельное бревно, ниже — два отрезка слева и справа от двери
    const logYRight = y + logH * 0.45;
    if (logYRight - logH * 0.5 >= doorHeight) {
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

  // Потолочные балки внутри дома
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

  // Открываемая дверь на петлях (поворачивается наружу на крыльцо)
  const doorPivot = new THREE.Group();
  doorPivot.position.set(W / 2 + 0.04, 0.08, doorLocalZ - doorWidth * 0.5);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, doorHeight - 0.08, doorWidth - 0.04), doorMat);
  doorLeaf.position.set(0, (doorHeight - 0.08) * 0.5, (doorWidth - 0.04) * 0.5);
  const handleOut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.12), handleMat);
  handleOut.position.set(0, 0.96, doorWidth - 0.18);
  doorPivot.add(doorLeaf, handleOut);
  cabin.add(doorPivot);
  worldLocations.cabinDoorPivot = doorPivot;

  // Крыльцо у входа
  const porch = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.9), logLight);
  porch.position.set(W / 2 + 0.62, 0.08, doorLocalZ);
  cabin.add(porch);

  // Окна (снаружи тёплые, изнутри видна морозная темнота)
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
  // ИНТЕРЬЕР ДОМА: ДЕРЕВЯННЫЙ СТОЛ, ЛАМПА, РАДИО И КЛЮЧИ ОТ АЗС
  // ==========================================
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

  // Старое радио на столе (связь со вступлением)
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

  // Табурет рядом со столом
  const stoolTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), logDark);
  stoolTop.position.set(0.45, 0.46, -0.35);
  cabin.add(stoolTop);

  cabin.add(tableGroup);

  // Фонарь на крыльце снаружи
  const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), windowGlow);
  lantern.position.set(W / 2 + 0.35, 2.2, doorLocalZ);
  cabin.add(lantern);

  // Тёплый свет внутри дома и у крыльца (обслуживается пулом света)
  registerEnvLight(cx + tableLocalX + 0.2, 1.55, cz + tableLocalZ + 0.3, 0xffbe6b, 1.85, 14);
  registerEnvLight(cx + W / 2 + 1.5, 2.3, cz + 0.5, 0xffb85c, 2.1, 22);

  scene.add(cabin);

  // ==========================================
  // КОЛЛИЗИИ СТЕН ДОМА (С ПРОЁМОМ ПОД ДВЕРЬ) + СТОЛ
  // ==========================================
  const wallT = 0.42;
  const doorWorldZ = cz + doorLocalZ;

  // Задняя (левая) стена
  boxColliders.push({
    minX: cx - W / 2 - wallT,
    maxX: cx - W / 2 + 0.18,
    minZ: cz - D / 2 - wallT,
    maxZ: cz + D / 2 + wallT
  });
  // Северная стена
  boxColliders.push({
    minX: cx - W / 2 - wallT,
    maxX: cx + W / 2 + wallT,
    minZ: cz - D / 2 - wallT,
    maxZ: cz - D / 2 + 0.18
  });
  // Южная стена
  boxColliders.push({
    minX: cx - W / 2 - wallT,
    maxX: cx + W / 2 + wallT,
    minZ: cz + D / 2 - 0.18,
    maxZ: cz + D / 2 + wallT
  });
  // Передняя (правая) стена до дверного проёма
  boxColliders.push({
    minX: cx + W / 2 - 0.16,
    maxX: cx + W / 2 + wallT,
    minZ: cz - D / 2 - wallT,
    maxZ: doorWorldZ - 0.62
  });
  // Передняя (правая) стена после дверного проёма
  boxColliders.push({
    minX: cx + W / 2 - 0.16,
    maxX: cx + W / 2 + wallT,
    minZ: doorWorldZ + 0.62,
    maxZ: cz + D / 2 + wallT
  });

  // Коллайдер закрытой двери (убирается при открытии)
  const doorCol = {
    minX: cx + W / 2 - 0.12,
    maxX: cx + W / 2 + 0.18,
    minZ: doorWorldZ - 0.62,
    maxZ: doorWorldZ + 0.62
  };
  boxColliders.push(doorCol);
  worldLocations.cabinDoorCollider = doorCol;

  // Коллайдер стола внутри дома
  boxColliders.push({
    minX: cx + tableLocalX - 0.58,
    maxX: cx + tableLocalX + 0.58,
    minZ: cz + tableLocalZ - 0.80,
    maxZ: cz + tableLocalZ + 0.80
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
  const tealMat = new THREE.MeshLambertMaterial({ color: 0x1a535c, flatShading: true });
  const orangeMat = new THREE.MeshLambertMaterial({ color: 0xe66f28, flatShading: true });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x20252e, flatShading: true });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xe2eefc, flatShading: true });
  const tubeGlow = new THREE.MeshBasicMaterial({ color: 0xfff5db });

  // 1) Асфальтовая площадка
  const mainLot = new THREE.Mesh(new THREE.PlaneGeometry(23.5, 44), apronMat);
  mainLot.rotation.x = -Math.PI / 2;
  mainLot.position.set(16.8, 0.032, 0);
  gs.add(mainLot);

  const laneMarkMat = new THREE.MeshBasicMaterial({ color: 0xd9a74a });
  for (const lz of [-6.5, 0, 6.5]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 0.16), laneMarkMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(13.5, 0.05, lz);
    gs.add(line);
  }

  // 2) Навес над колонками
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 16.0), tealMat);
  canopyRoof.position.set(13.5, 4.45, 0);
  const canopyStripe = new THREE.Mesh(new THREE.BoxGeometry(10.74, 0.22, 16.14), orangeMat);
  canopyStripe.position.set(13.5, 4.30, 0);
  const canopySnow = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.18, 16.1), snowMat);
  canopySnow.position.set(13.5, 4.82, 0);
  const canopyUnderside = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.08, 15.6), wallMat);
  canopyUnderside.position.set(13.5, 4.16, 0);
  gs.add(canopyRoof, canopyStripe, canopySnow, canopyUnderside);

  for (const lz of [-4.5, 0, 4.5]) {
    const lamp1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), tubeGlow);
    lamp1.position.set(11.3, 4.10, lz);
    const lamp2 = lamp1.clone();
    lamp2.position.x = 15.7;
    gs.add(lamp1, lamp2);
  }

  for (const pz of [-6.0, 6.0]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 0.55), tealMat);
    pillar.position.set(13.5, 2.1, pz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.85), concreteMat);
    base.position.set(13.5, 0.175, pz);
    gs.add(pillar, base);
    addRotatedBoxCollider(gx, gz, rot, 13.5, pz, 0.9, 0.9);
  }

  // 3) 2 колонки на островках
  const pumpWhite = new THREE.MeshLambertMaterial({ color: 0xe6ecf2, flatShading: true });
  const pumpScreen = new THREE.MeshBasicMaterial({ color: 0x38e089 });
  const pumpBadge = new THREE.MeshBasicMaterial({ color: 0xffa630 });
  const bollardMat = new THREE.MeshLambertMaterial({ color: 0xe6b830, flatShading: true });

  function makeFuelPump(lz, numLabel) {
    const pg = new THREE.Group();
    pg.position.set(13.5, 0, lz);

    const island = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 3.2), concreteMat);
    island.position.y = 0.09;
    pg.add(island);
    for (const bz of [-1.35, 1.35]) {
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 6), bollardMat);
      b1.position.set(-0.65, 0.36, bz);
      const b2 = b1.clone();
      b2.position.x = 0.65;
      pg.add(b1, b2);
    }

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.75, 0.68), tealMat);
    base.position.y = 0.55;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.60), pumpWhite);
    mid.position.y = 1.32;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.72), orangeMat);
    cap.position.y = 1.82;
    pg.add(base, mid, cap);

    const dispL = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.22), pumpScreen);
    dispL.position.set(-0.415, 1.44, 0);
    dispL.rotation.y = -Math.PI / 2;
    const dispR = dispL.clone();
    dispR.position.x = 0.415;
    dispR.rotation.y = Math.PI / 2;

    const gradeL = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.12), pumpBadge);
    gradeL.position.set(-0.415, 1.16, 0);
    gradeL.rotation.y = -Math.PI / 2;
    const gradeR = gradeL.clone();
    gradeR.position.x = 0.415;
    gradeR.rotation.y = Math.PI / 2;
    pg.add(dispL, dispR, gradeL, gradeR);

    const hoseTop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 5), darkMetal);
    hoseTop.position.set(0, 1.38, 0.44);
    hoseTop.rotation.x = 0.25;
    const hoseBot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 5), darkMetal);
    hoseBot.position.set(0, 0.82, 0.48);
    hoseBot.rotation.x = -0.22;
    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.14), darkMetal);
    nozzle.position.set(0, 1.35, 0.34);
    pg.add(hoseTop, hoseBot, nozzle);

    const numTex = makeSignTexture([numLabel], { w: 64, h: 64, bg: '#10242c', fg: '#ffffff', fontSizes: [42] });
    const numPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.06), new THREE.MeshBasicMaterial({ map: numTex }));
    numPlate.position.set(0, 2.22, 0);
    pg.add(numPlate);

    gs.add(pg);
    addRotatedBoxCollider(gx, gz, rot, 13.5, lz, 1.8, 3.2);

    const worldPos = localToWorld(gx, gz, rot, 13.5, lz);
    worldLocations.pumps.push({ group: pg, worldX: worldPos.x, worldZ: worldPos.z, label: numLabel });
  }

  makeFuelPump(-2.8, '1');
  makeFuelPump( 2.8, '2');

  // 4) Магазинчик при АЗС
  const shopX = 23.2;
  const shopW = 6.4;
  const shopD = 12.2;
  const shopH = 3.5;

  const shopBase = new THREE.Mesh(new THREE.BoxGeometry(shopW, 1.1, shopD), wallLowerMat);
  shopBase.position.set(shopX, 0.55, 0);
  const shopUpper = new THREE.Mesh(new THREE.BoxGeometry(shopW, shopH - 1.1, shopD), wallMat);
  shopUpper.position.set(shopX, 1.1 + (shopH - 1.1) / 2, 0);
  const shopRoof = new THREE.Mesh(new THREE.BoxGeometry(shopW + 0.9, 0.36, shopD + 0.9), tealMat);
  shopRoof.position.set(shopX - 0.15, shopH + 0.18, 0);
  const shopSnow = new THREE.Mesh(new THREE.BoxGeometry(shopW + 0.95, 0.18, shopD + 0.95), snowMat);
  shopSnow.position.set(shopX - 0.15, shopH + 0.45, 0);
  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.4), darkMetal);
  acUnit.position.set(shopX + 0.6, shopH + 0.85, -3.0);
  gs.add(shopBase, shopUpper, shopRoof, shopSnow, acUnit);

  const shopSignTex = makeSignTexture(['АЗС-98', 'МАГАЗИН 24Ч'], {
    w: 256, h: 96, bg: '#10353d', fg: '#ffe7a0', border: '#e66f28', lineColors: ['#ffffff', '#ffba52'], fontSizes: [34, 24]
  });
  const shopSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.15, 5.4),
    new THREE.MeshBasicMaterial({ map: shopSignTex })
  );
  shopSign.position.set(shopX - shopW / 2 - 0.25, shopH + 0.85, 0);
  gs.add(shopSign);

  const shopFrontX = shopX - shopW / 2 - 0.04;
  const glassDark = new THREE.MeshBasicMaterial({ color: 0x162938 });
  const fridgeGlow = new THREE.MeshBasicMaterial({ color: 0x2a546e });
  for (const wz of [-3.6, 3.6]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 3.2), darkMetal);
    frame.position.set(shopFrontX, 1.78, wz);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.55, 2.95), glassDark);
    pane.position.set(shopFrontX - 0.01, 1.78, wz);
    const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), fridgeGlow);
    innerGlow.position.set(shopFrontX - 0.09, 1.78, wz + (wz < 0 ? 0.5 : -0.5));
    innerGlow.rotation.y = -Math.PI / 2;
    gs.add(frame, pane, innerGlow);
  }

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 1.6), darkMetal);
  doorFrame.position.set(shopFrontX, 1.15, 0);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.19, 2.05, 1.32), glassDark);
  doorGlass.position.set(shopFrontX - 0.01, 1.15, 0);
  gs.add(doorFrame, doorGlass);

  for (let gzBar = -0.55; gzBar <= 0.56; gzBar += 0.275) {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.05, 0.04), darkMetal);
    vBar.position.set(shopFrontX - 0.13, 1.15, gzBar);
    gs.add(vBar);
  }
  for (const gyBar of [0.55, 1.15, 1.75]) {
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 1.32), darkMetal);
    hBar.position.set(shopFrontX - 0.13, gyBar, 0);
    gs.add(hBar);
  }

  const closedTex = makeSignTexture(['ЗАКРЫТО'], {
    w: 160, h: 64, bg: '#26080b', fg: '#ff4444', border: '#ff3333', fontSizes: [30]
  });
  const closedSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.34, 0.92),
    new THREE.MeshBasicMaterial({ map: closedTex })
  );
  closedSign.position.set(shopFrontX - 0.17, 1.52, 0);
  gs.add(closedSign);

  const doorLamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.45), tubeGlow);
  doorLamp.position.set(shopFrontX - 0.22, 2.55, 0);
  const trashBin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.65, 6), tealMat);
  trashBin.position.set(shopFrontX - 0.65, 0.32, 1.35);
  gs.add(doorLamp, trashBin);

  addRotatedBoxCollider(gx, gz, rot, shopX, 0, shopW + 0.3, shopD + 0.3);

  // 5) Придорожная стела с ценами
  const totemX = 8.4;
  const totemZ = 18.0;
  const totemBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 1.9), tealMat);
  const totemTex = makeSignTexture(['АЗС 98', '92  4.20', '95  4.80', 'ДТ  3.60'], {
    w: 160, h: 256, bg: '#0c1d24', border: '#e66f28',
    lineColors: ['#ffffff', '#ffbe42', '#ffbe42', '#70e090'], fontSizes: [34, 28, 28, 28]
  });
  const totemFaceMat = new THREE.MeshBasicMaterial({ map: totemTex });

  const totemGroup = new THREE.Group();
  totemGroup.position.set(totemX, 0, totemZ);
  totemGroup.rotation.y = Math.PI / 2;
  totemBody.position.set(0, 2.6, 0);
  const tFace1 = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 3.3), totemFaceMat);
  tFace1.position.set(0.29, 3.1, 0);
  tFace1.rotation.y = Math.PI / 2;
  const tFace2 = tFace1.clone();
  tFace2.position.x = -0.29;
  tFace2.rotation.y = -Math.PI / 2;
  const totemTopGlow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.35, 1.98), orangeMat);
  totemTopGlow.position.set(0, 5.25, 0);
  totemGroup.add(totemBody, tFace1, tFace2, totemTopGlow);
  gs.add(totemGroup);

  const totemWorld = localToWorld(gx, gz, rot, totemX, totemZ);
  addCircleCollider(totemWorld.x, totemWorld.z, 0.95);

  const l1 = localToWorld(gx, gz, rot, 13.5, -2.5);
  const l2 = localToWorld(gx, gz, rot, 13.5,  3.5);
  const l3 = localToWorld(gx, gz, rot, shopFrontX - 1.2, 0);
  const l4 = localToWorld(gx, gz, rot, totemX - 0.5, totemZ);
  registerEnvLight(l1.x, 3.8, l1.z, 0xfff0cc, 2.3, 28);
  registerEnvLight(l2.x, 3.8, l2.z, 0xfff0cc, 2.3, 28);
  registerEnvLight(l3.x, 2.6, l3.z, 0xff9b66, 1.4, 16);
  registerEnvLight(l4.x, 4.5, l4.z, 0xffaa44, 1.5, 20);

  scene.add(gs);
  worldLocations.gasStation = { group: gs, gx, gz, rot, shopX, shopW, shopD, shopFrontX };
}

function buildFallenTree(spec) {
  const s = getRoadSampleAtDist(spec.dist);
  const side = spec.side;
  const grp = new THREE.Group();
  grp.position.set(s.x, 0, s.z);
  grp.rotation.y = s.rotY;

  const barkMat = new THREE.MeshLambertMaterial({ color: 0x452d1d, flatShading: true });
  const woodCutMat = new THREE.MeshLambertMaterial({ color: 0xb58e63, flatShading: true });
  const pineMat = new THREE.MeshLambertMaterial({ color: 0x1b3a2f, flatShading: true });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xdce8f7, flatShading: true });

  const stumpX = side * 6.5;
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 1.25, 6), barkMat);
  stump.position.set(stumpX, 0.62, 0.4);
  const stumpCut = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 6), woodCutMat);
  stumpCut.position.set(stumpX, 1.25, 0.4);
  grp.add(stump, stumpCut);

  const startX = side * 6.2;
  const startZ = 0.25;
  const endX = -side * 1.25;
  const endZ = -0.95;
  const midX = (startX + endX) * 0.5;
  const midZ = (startZ + endZ) * 0.5;
  const trunkLen = Math.hypot(endX - startX, endZ - startZ);
  const trunkYaw = Math.atan2(endZ - startZ, endX - startX);

  const logPivot = new THREE.Group();
  logPivot.position.set(midX, 0.44, midZ);
  logPivot.rotation.y = -trunkYaw;

  const fallenLog = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.40, trunkLen, 6), barkMat);
  fallenLog.rotation.z = Math.PI / 2;
  const logSnow = new THREE.Mesh(new THREE.BoxGeometry(trunkLen * 0.85, 0.14, 0.44), snowMat);
  logSnow.position.set(0, 0.28, 0);
  logPivot.add(fallenLog, logSnow);

  for (const offset of [trunkLen * 0.18, trunkLen * 0.36, trunkLen * 0.48]) {
    const bough = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.7, 5), pineMat);
    bough.position.set(offset * (-side), 0.18, (offset % 2 === 0 ? 0.35 : -0.35));
    bough.rotation.z = side * 1.3;
    const bSnow = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.1, 5), snowMat);
    bSnow.position.set(offset * (-side), 0.48, (offset % 2 === 0 ? 0.3 : -0.3));
    bSnow.rotation.z = side * 1.3;
    logPivot.add(bough, bSnow);
  }

  grp.add(logPivot);
  scene.add(grp);

  const stW = localToWorld(s.x, s.z, s.rotY, stumpX, 0.4);
  addCircleCollider(stW.x, stW.z, 0.65);

  const steps = 8;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const lx = startX + (endX - startX) * t;
    const lz = startZ + (endZ - startZ) * t;
    const w = localToWorld(s.x, s.z, s.rotY, lx, lz);
    addCircleCollider(w.x, w.z, 0.48);
  }

  fallenClearZones.push({ x: s.x, z: s.z, r: 15 });
}

function buildStreetLamps() {
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x4d5460, flatShading: true });
  const hoodLampMat = new THREE.MeshLambertMaterial({ color: 0x22262e, flatShading: true });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffb85c,
    transparent: true,
    opacity: 0.10,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });

  const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 6.4, 6);
  const armGeo = new THREE.CylinderGeometry(0.05, 0.06, 2.0, 5);
  const lampHoodGeo = new THREE.BoxGeometry(0.55, 0.14, 0.34);
  const bulbGeo = new THREE.BoxGeometry(0.38, 0.12, 0.22);
  const beamGeo = new THREE.ConeGeometry(2.8, 5.8, 7, 1, true);

  GAME_CONSTANTS.LAMP_DISTANCES.forEach((dist, idx) => {
    if (dist > ROAD_TOTAL_LEN - 25) return;
    const s = getRoadSampleAtDist(dist);
    const side = idx % 2 === 0 ? 1 : -1;
    const lx = side * (GAME_CONSTANTS.ROAD_HALF_WIDTH + 1.55);

    const lamp = new THREE.Group();
    const wBase = localToWorld(s.x, s.z, s.rotY, lx, 0);
    lamp.position.set(wBase.x, 0, wBase.z);
    lamp.rotation.y = s.rotY;

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 3.2;

    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(-side * 0.85, 6.35, 0);
    arm.rotation.z = side * 1.28;

    const headX = -side * 1.65;
    const hood = new THREE.Mesh(lampHoodGeo, hoodLampMat);
    hood.position.set(headX, 6.62, 0);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(headX, 6.53, 0);

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(headX, 3.6, 0);

    lamp.add(pole, arm, hood, bulb, beam);
    scene.add(lamp);

    addCircleCollider(wBase.x, wBase.z, 0.25);

    const lightPos = localToWorld(s.x, s.z, s.rotY, lx + headX, 0);
    registerEnvLight(lightPos.x, 5.8, lightPos.z, 0xffb347, 1.9, 25);
  });
}

export function initWorldLocations() {
  buildLogCabin(-5.2, 9.2);
  buildGasStation(gasSample);
  GAME_CONSTANTS.FALLEN_TREE_SPECS.forEach(buildFallenTree);
  buildStreetLamps();
}
