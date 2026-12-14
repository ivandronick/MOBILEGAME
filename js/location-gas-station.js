// ==========================================
// ЛОКАЦИЯ: ПРОХОДИМАЯ АЗС-98 (МАГАЗИН, ПРИЛАВОК, ПОЛКИ, ПОДСОБКА, КАНИСТРА, ЩИТОК)
// ==========================================
import { player, envLightSources, boxColliders } from './state.js';
import {
  scene,
  makeSignTexture,
  registerEnvLight,
  addCircleCollider,
  localToWorld,
  addRotatedBoxCollider
} from './engine.js';
import { worldLocations } from './world-state.js';

export function buildGasStation(sample) {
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
  const canopyTubeMat = new THREE.MeshBasicMaterial({ color: 0x4a5259 });
  const shopTubeMat = new THREE.MeshBasicMaterial({ color: 0x33414d });
  const pumpScreenMat = new THREE.MeshBasicMaterial({ color: 0x10291c });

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
    const lamp1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), canopyTubeMat);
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

  // 3) 2 топливные колонки
  const pumpWhite = new THREE.MeshLambertMaterial({ color: 0xe6ecf2, flatShading: true });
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

    const dispL = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.22), pumpScreenMat);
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

  // 4) ПРОХОДИМОЕ ЗДАНИЕ МАГАЗИНА АЗС-98 (x = 20.0 .. 26.4, z = -6.1 .. +6.1)
  const shopX = 23.2;
  const shopW = 6.4;
  const shopD = 12.2;
  const shopH = 3.5;
  const wallThick = 0.28;
  const shopFrontX = shopX - shopW / 2; // 20.0
  const shopBackX = shopX + shopW / 2;  // 26.4

  const shopFloor = new THREE.Mesh(new THREE.BoxGeometry(shopW, 0.08, shopD), floorTileMat);
  shopFloor.position.set(shopX, 0.04, 0);
  const shopCeiling = new THREE.Mesh(new THREE.BoxGeometry(shopW - 0.1, 0.12, shopD - 0.1), innerWallMat);
  shopCeiling.position.set(shopX, shopH - 0.06, 0);
  gs.add(shopFloor, shopCeiling);

  for (const lz of [-3.4, -0.6, 4.1]) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.24), shopTubeMat);
    tube.position.set(shopX, shopH - 0.15, lz);
    gs.add(tube);
  }

  const shopRoof = new THREE.Mesh(new THREE.BoxGeometry(shopW + 0.9, 0.36, shopD + 0.9), tealMat);
  shopRoof.position.set(shopX - 0.15, shopH + 0.18, 0);
  const shopSnow = new THREE.Mesh(new THREE.BoxGeometry(shopW + 0.95, 0.18, shopD + 0.95), snowMat);
  shopSnow.position.set(shopX - 0.15, shopH + 0.45, 0);
  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.4), darkMetal);
  acUnit.position.set(shopX + 0.6, shopH + 0.85, -3.0);
  gs.add(shopRoof, shopSnow, acUnit);

  const shopSignTex = makeSignTexture(['АЗС-98', 'МАГАЗИН 24Ч'], {
    w: 256, h: 96, bg: '#10353d', fg: '#ffe7a0', border: '#e66f28', lineColors: ['#ffffff', '#ffba52'], fontSizes: [34, 24]
  });
  const shopSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 1.15, 5.4),
    new THREE.MeshBasicMaterial({ map: shopSignTex })
  );
  shopSign.position.set(shopFrontX - 0.25, shopH + 0.85, 0);
  gs.add(shopSign);

  // Задняя, северная и южная стены здания
  const backLower = new THREE.Mesh(new THREE.BoxGeometry(wallThick, 1.1, shopD), wallLowerMat);
  backLower.position.set(shopBackX, 0.55, 0);
  const backUpper = new THREE.Mesh(new THREE.BoxGeometry(wallThick, shopH - 1.1, shopD), wallMat);
  backUpper.position.set(shopBackX, 1.1 + (shopH - 1.1) / 2, 0);

  const northLower = new THREE.Mesh(new THREE.BoxGeometry(shopW + wallThick, 1.1, wallThick), wallLowerMat);
  northLower.position.set(shopX, 0.55, -shopD / 2);
  const northUpper = new THREE.Mesh(new THREE.BoxGeometry(shopW + wallThick, shopH - 1.1, wallThick), wallMat);
  northUpper.position.set(shopX, 1.1 + (shopH - 1.1) / 2, -shopD / 2);

  const southLower = northLower.clone();
  southLower.position.z = shopD / 2;
  const southUpper = northUpper.clone();
  southUpper.position.z = shopD / 2;
  gs.add(backLower, backUpper, northLower, northUpper, southLower, southUpper);

  // Фасадная стена с проёмом под дверь (z = -0.75 .. +0.75) и прозрачными витринами
  const doorWidth = 1.5;
  const doorHeight = 2.25;
  const sideSpan = (shopD - doorWidth) * 0.5;

  for (const dir of [-1, 1]) {
    const segCenterZ = dir * (doorWidth * 0.5 + sideSpan * 0.5);
    const fLow = new THREE.Mesh(new THREE.BoxGeometry(wallThick, 1.0, sideSpan), wallLowerMat);
    fLow.position.set(shopFrontX, 0.5, segCenterZ);
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(wallThick, shopH - 2.65, sideSpan), wallMat);
    fTop.position.set(shopFrontX, 2.65 + (shopH - 2.65) * 0.5, segCenterZ);
    const pierOuter = new THREE.Mesh(new THREE.BoxGeometry(wallThick, 1.65, 1.05), wallMat);
    pierOuter.position.set(shopFrontX, 1.825, dir * 5.575);
    const pierInner = new THREE.Mesh(new THREE.BoxGeometry(wallThick, 1.65, 1.1), wallMat);
    pierInner.position.set(shopFrontX, 1.825, dir * 1.3);

    const winGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.65),
      new THREE.MeshBasicMaterial({
        color: 0x7fb3d5,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide
      })
    );
    winGlass.position.set(shopFrontX, 1.825, dir * 3.45);
    winGlass.rotation.y = Math.PI / 2;

    gs.add(fLow, fTop, pierOuter, pierInner, winGlass);
  }

  // Перемычка над дверью
  const doorHeader = new THREE.Mesh(new THREE.BoxGeometry(wallThick, shopH - doorHeight, doorWidth + 0.1), wallMat);
  doorHeader.position.set(shopFrontX, doorHeight + (shopH - doorHeight) * 0.5, 0);
  gs.add(doorHeader);

  // Открываемая дверь магазина на петлях
  const doorPivot = new THREE.Group();
  doorPivot.position.set(shopFrontX - 0.04, 0.08, -doorWidth * 0.5);

  const doorFrameMesh = new THREE.Mesh(new THREE.BoxGeometry(0.10, doorHeight - 0.08, doorWidth), darkMetal);
  doorFrameMesh.position.set(0, (doorHeight - 0.08) * 0.5, doorWidth * 0.5);
  const doorGlassPane = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 1.55, doorWidth - 0.28),
    new THREE.MeshBasicMaterial({ color: 0x6ea4c9, transparent: true, opacity: 0.32 })
  );
  doorGlassPane.position.set(0, 1.25, doorWidth * 0.5);
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.06), orangeMat);
  doorHandle.position.set(0, 1.05, doorWidth - 0.18);

  const doorSignTex = makeSignTexture(['АЗС-98'], {
    w: 128, h: 48, bg: '#10242c', fg: '#ffd166', border: '#e66f28', fontSizes: [24]
  });
  const doorPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.26, 0.72),
    new THREE.MeshBasicMaterial({ map: doorSignTex })
  );
  doorPlate.position.set(0, 1.52, doorWidth * 0.5);

  doorPivot.add(doorFrameMesh, doorGlassPane, doorHandle, doorPlate);
  gs.add(doorPivot);
  worldLocations.stationDoorPivot = doorPivot;

  // Фонарь над входом и урна
  const doorLamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.45), canopyTubeMat);
  doorLamp.position.set(shopFrontX - 0.22, 2.55, 0);
  const trashBin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.65, 6), tealMat);
  trashBin.position.set(shopFrontX - 0.65, 0.32, 1.35);
  gs.add(doorLamp, trashBin);

  // ==========================================
  // ИНТЕРЬЕР МАГАЗИНА: ПРИЛАВОК, ПОЛКИ, ПОДСОБКА, КАНИСТРА И ЩИТОК
  // ==========================================
  // 1) Прилавок с кассой и витриной
  const counterGroup = new THREE.Group();
  counterGroup.position.set(24.8, 0.08, -2.8);

  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.96, 3.2), tealMat);
  counterBody.position.y = 0.48;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 3.3), woodCrateMat);
  counterTop.position.y = 1.00;
  const counterGlassBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.36, 1.25),
    new THREE.MeshBasicMaterial({ color: 0x8cc2e8, transparent: true, opacity: 0.38 })
  );
  counterGlassBox.position.set(-0.15, 1.22, -0.70);

  const registerBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.44), darkMetal);
  registerBody.position.set(-0.08, 1.18, 0.65);
  const registerDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(0.18, 0.07),
    new THREE.MeshBasicMaterial({ color: 0x38e089 })
  );
  registerDisplay.position.set(-0.30, 1.28, 0.65);
  registerDisplay.rotation.y = -Math.PI / 2;

  counterGroup.add(counterBody, counterTop, counterGlassBox, registerBody, registerDisplay);
  gs.add(counterGroup);

  const menuTex = makeSignTexture(['КАССА • АЗС-98', 'КОФЕ   АВТОХИМИЯ'], {
    w: 256, h: 96, bg: '#132a33', fg: '#ffd166', border: '#e66f28', fontSizes: [26, 20]
  });
  const wallMenu = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.9),
    new THREE.MeshBasicMaterial({ map: menuTex })
  );
  wallMenu.position.set(shopBackX - 0.16, 2.15, -2.8);
  wallMenu.rotation.y = -Math.PI / 2;
  gs.add(wallMenu);

  // 2) Торговые стеллажи с товарами (проходы между полками >= 1.05 м)
  const productColors = [0xd64545, 0x3b82f6, 0xeab308, 0x22c55e, 0xf97316, 0xa855f7];
  let prodSeed = 0;

  function makeStoreShelf(sx, sz, w, d) {
    const sg = new THREE.Group();
    sg.position.set(sx, 0.08, sz);

    for (const dz of [-d * 0.46, d * 0.46]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(w, 1.78, 0.06), darkMetal);
      post.position.set(0, 0.89, dz);
      sg.add(post);
    }

    for (const py of [0.22, 0.64, 1.06, 1.48]) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), woodCrateMat);
      plank.position.set(0, py, 0);
      sg.add(plank);

      const itemsCount = Math.max(2, Math.floor(d / 0.36));
      for (let k = 0; k < itemsCount; k++) {
        const iz = -d * 0.38 + (k / Math.max(1, itemsCount - 1)) * (d * 0.76);
        const col = productColors[(prodSeed++) % productColors.length];
        const pMat = new THREE.MeshLambertMaterial({ color: col, flatShading: true });
        const box = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.22, 0.22), pMat);
        box.position.set(0, py + 0.13, iz);
        sg.add(box);
      }
    }
    gs.add(sg);
  }

  makeStoreShelf(22.1, -4.05, 0.62, 1.65);
  makeStoreShelf(22.1, -1.35, 0.62, 1.65);
  makeStoreShelf(25.95, 0.55, 0.45, 1.85);

  // 3) Перегородка в ПОДСОБКУ (z = 2.2, x = 22.2 .. 26.4; слева проход 2.06 м)
  const partWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, shopH, 0.24), innerWallMat);
  partWall.position.set(24.3, shopH * 0.5, 2.2);
  const partHeader = new THREE.Mesh(new THREE.BoxGeometry(2.05, shopH - 2.25, 0.24), innerWallMat);
  partHeader.position.set(21.18, 2.25 + (shopH - 2.25) * 0.5, 2.2);

  const backroomSignTex = makeSignTexture(['ПОДСОБКА'], {
    w: 160, h: 48, bg: '#1c242e', fg: '#ffd166', border: '#4a6b99', fontSizes: [24]
  });
  const backroomSign = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 0.38),
    new THREE.MeshBasicMaterial({ map: backroomSignTex })
  );
  backroomSign.position.set(21.18, 2.48, 2.07);
  backroomSign.rotation.y = Math.PI;
  gs.add(partWall, partHeader, backroomSign);

  // 4) Содержимое ПОДСОБКИ: деревянные ящики, КАНИСТРА и ЭЛЕКТРОЩИТОК
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.95), woodCrateMat);
  crate1.position.set(24.7, 0.44, 4.6);
  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.85), woodCrateMat);
  crate2.position.set(25.5, 0.405, 5.2);
  const crate3 = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.55, 0.70), woodCrateMat);
  crate3.position.set(25.5, 1.005, 5.2);
  gs.add(crate1, crate2, crate3);

  // Красная металлическая КАНИСТРА на ящике в подсобке
  const canisterGroup = new THREE.Group();
  canisterGroup.position.set(24.6, 0.80, 4.5);
  canisterGroup.rotation.y = -0.55;

  const canRedMat = new THREE.MeshLambertMaterial({ color: 0xc92a2a, flatShading: true });
  const canCapMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const canBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.18), canRedMat);
  canBody.position.y = 0.22;
  const canHandle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.06), canRedMat);
  canHandle.position.set(-0.02, 0.47, 0);
  const canSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.09, 6), canCapMat);
  canSpout.position.set(0.11, 0.46, 0);
  canSpout.rotation.z = -0.35;

  canisterGroup.add(canBody, canHandle, canSpout);
  gs.add(canisterGroup);
  worldLocations.canisterMesh = canisterGroup;

  // ЭЛЕКТРОЩИТОК на стене подсобки (x = 22.6, z = 5.92)
  const breakerGroup = new THREE.Group();
  breakerGroup.position.set(22.6, 1.48, shopD / 2 - 0.18);

  const breakerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.78, 0.18),
    new THREE.MeshLambertMaterial({ color: 0x525d6b, flatShading: true })
  );
  const breakerPanelFace = new THREE.Mesh(
    new THREE.BoxGeometry(0.50, 0.64, 0.04),
    new THREE.MeshLambertMaterial({ color: 0x262d36, flatShading: true })
  );
  breakerPanelFace.position.z = -0.09;

  const boltTex = makeSignTexture(['⚡ ЩИТОК', 'АЗС-98'], {
    w: 128, h: 64, bg: '#d99b26', fg: '#111111', border: '#111111', fontSizes: [24, 18]
  });
  const boltPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.18),
    new THREE.MeshBasicMaterial({ map: boltTex })
  );
  boltPlate.position.set(0, 0.20, -0.115);
  boltPlate.rotation.y = Math.PI;

  const breakerLedMat = new THREE.MeshBasicMaterial({ color: 0xff3333 });
  const breakerLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), breakerLedMat);
  breakerLed.position.set(-0.14, 0.02, -0.115);
  worldLocations.breakerLedMat = breakerLedMat;

  // Подвижный рычаг рубильника (вниз — выкл, вверх — вкл)
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.06, -0.04, -0.11);
  leverPivot.rotation.x = 0.65;
  const leverArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.04), darkMetal);
  leverArm.position.set(0, 0.09, -0.03);
  const leverHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), orangeMat);
  leverHandle.position.set(0, 0.19, -0.04);
  leverPivot.add(leverArm, leverHandle);
  worldLocations.breakerLeverPivot = leverPivot;

  breakerGroup.add(breakerBox, breakerPanelFace, boltPlate, breakerLed, leverPivot);
  gs.add(breakerGroup);

  // ==========================================
  // КОЛЛАЙДЕРЫ СТЕН, ВХОДНОЙ ДВЕРИ, ПОЛОК И ПОДСОБКИ АЗС
  // ==========================================
  addRotatedBoxCollider(gx, gz, rot, shopBackX, 0, wallThick + 0.1, shopD + 0.2);
  addRotatedBoxCollider(gx, gz, rot, shopX, -shopD / 2, shopW + 0.2, wallThick + 0.1);
  addRotatedBoxCollider(gx, gz, rot, shopX,  shopD / 2, shopW + 0.2, wallThick + 0.1);

  addRotatedBoxCollider(gx, gz, rot, shopFrontX, -(doorWidth * 0.5 + sideSpan * 0.5), wallThick + 0.1, sideSpan);
  addRotatedBoxCollider(gx, gz, rot, shopFrontX,  (doorWidth * 0.5 + sideSpan * 0.5), wallThick + 0.1, sideSpan);

  const beforeLen = boxColliders.length;
  addRotatedBoxCollider(gx, gz, rot, shopFrontX, 0, wallThick + 0.12, doorWidth + 0.1);
  if (boxColliders.length > beforeLen) {
    worldLocations.stationDoorCollider = boxColliders[boxColliders.length - 1];
  }

  addRotatedBoxCollider(gx, gz, rot, 24.8, -2.8, 1.05, 3.3);
  addRotatedBoxCollider(gx, gz, rot, 22.1, -4.05, 0.66, 1.68);
  addRotatedBoxCollider(gx, gz, rot, 22.1, -1.35, 0.66, 1.68);
  addRotatedBoxCollider(gx, gz, rot, 25.95, 0.55, 0.48, 1.88);
  addRotatedBoxCollider(gx, gz, rot, 24.3,  2.2,  4.2,  0.28);
  addRotatedBoxCollider(gx, gz, rot, 24.7,  4.6,  0.98, 0.98);
  addRotatedBoxCollider(gx, gz, rot, 25.5,  5.2,  0.88, 0.88);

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

  // Регистрируем источники света АЗС (до включения щитка светят слабо, после — на полную)
  const startLightIdx = envLightSources.length;
  const l1 = localToWorld(gx, gz, rot, 13.5, -2.5);
  const l2 = localToWorld(gx, gz, rot, 13.5,  3.5);
  const l3 = localToWorld(gx, gz, rot, 23.0, -1.8);
  const l4 = localToWorld(gx, gz, rot, 23.0,  4.0);
  registerEnvLight(l1.x, 3.8, l1.z, 0xfff0cc, 0.45, 22);
  registerEnvLight(l2.x, 3.8, l2.z, 0xfff0cc, 0.45, 22);
  registerEnvLight(l3.x, 3.1, l3.z, 0xdceeff, 0.55, 16);
  registerEnvLight(l4.x, 3.1, l4.z, 0xdceeff, 0.45, 14);

  worldLocations.stationPowerVisuals = {
    canopyTubeMat,
    shopTubeMat,
    pumpScreenMat,
    startLightIdx
  };

  scene.add(gs);

  const doorWorld = localToWorld(gx, gz, rot, shopFrontX, 0);
  const canisterWorld = localToWorld(gx, gz, rot, 24.6, 4.5);
  const breakerWorld = localToWorld(gx, gz, rot, 22.6, 5.8);
  const interiorCenter = localToWorld(gx, gz, rot, shopX, 0);

  worldLocations.gasStation = {
    group: gs,
    gx,
    gz,
    rot,
    doorWorldX: doorWorld.x,
    doorWorldZ: doorWorld.z,
    canisterWorldX: canisterWorld.x,
    canisterWorldZ: canisterWorld.z,
    breakerWorldX: breakerWorld.x,
    breakerWorldZ: breakerWorld.z,
    interiorCenterX: interiorCenter.x,
    interiorCenterZ: interiorCenter.z,
    insidePromptShown: false
  };
}

export function setStationDoorOpen(isOpen) {
  player.storyFlags.stationDoorOpen = isOpen;
  const col = worldLocations.stationDoorCollider;
  if (!col) return;

  const idx = boxColliders.indexOf(col);
  if (isOpen) {
    if (idx !== -1) boxColliders.splice(idx, 1);
  } else {
    if (idx === -1) boxColliders.push(col);
  }
}

export function setGasStationPowerOn(isOn) {
  player.storyFlags.stationPowerOn = isOn;
  if (worldLocations.breakerLedMat) {
    worldLocations.breakerLedMat.color.setHex(isOn ? 0x38e089 : 0xff3333);
  }
  const vis = worldLocations.stationPowerVisuals;
  if (vis) {
    vis.canopyTubeMat.color.setHex(isOn ? 0xfff5db : 0x4a5259);
    vis.shopTubeMat.color.setHex(isOn ? 0xeaf4ff : 0x33414d);
    vis.pumpScreenMat.color.setHex(isOn ? 0x38e089 : 0x10291c);

    const idx = vis.startLightIdx;
    if (envLightSources[idx]) envLightSources[idx].intensity = isOn ? 2.4 : 0.45;
    if (envLightSources[idx + 1]) envLightSources[idx + 1].intensity = isOn ? 2.4 : 0.45;
    if (envLightSources[idx + 2]) envLightSources[idx + 2].intensity = isOn ? 2.2 : 0.55;
    if (envLightSources[idx + 3]) envLightSources[idx + 3].intensity = isOn ? 2.0 : 0.45;
  }
}
