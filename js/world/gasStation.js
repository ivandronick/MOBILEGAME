// АЗС-98 на 1.00 км (в обновлении п.3 сюда добавится интерьер магазина, прилавок, подсобка, щиток и канистра)
const gasSample = Road.getSampleAtDist(CONFIG.gasStationDist);

const WorldGasStation = (() => {
  const gs = new THREE.Group();
  const gx = gasSample.x, gz = gasSample.z, rot = gasSample.rotY;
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

  // Навес и опоры
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 16.0), tealMat); canopyRoof.position.set(13.5, 4.45, 0);
  const canopyStripe = new THREE.Mesh(new THREE.BoxGeometry(10.74, 0.22, 16.14), orangeMat); canopyStripe.position.set(13.5, 4.30, 0);
  const canopySnow = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.18, 16.1), snowMat); canopySnow.position.set(13.5, 4.82, 0);
  const canopyUnderside = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.08, 15.6), wallMat); canopyUnderside.position.set(13.5, 4.16, 0);
  gs.add(canopyRoof, canopyStripe, canopySnow, canopyUnderside);

  for (const lz of [-4.5, 0, 4.5]) {
    const lamp1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), tubeGlow);
    lamp1.position.set(11.3, 4.10, lz);
    const lamp2 = lamp1.clone(); lamp2.position.x = 15.7;
    gs.add(lamp1, lamp2);
  }

  for (const pz of [-6.0, 6.0]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 0.55), tealMat); pillar.position.set(13.5, 2.1, pz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.85), concreteMat); base.position.set(13.5, 0.175, pz);
    gs.add(pillar, base);
    Physics.addRotatedBox(gx, gz, rot, 13.5, pz, 0.9, 0.9, 'gas_pillar');
  }

  // 2 колонки
  const pumpWhite = new THREE.MeshLambertMaterial({ color: 0xe6ecf2, flatShading: true });
  const pumpScreen = new THREE.MeshBasicMaterial({ color: 0x38e089 });
  const pumpBadge = new THREE.MeshBasicMaterial({ color: 0xffa630 });
  const bollardMat = new THREE.MeshLambertMaterial({ color: 0xe6b830, flatShading: true });

  function makeFuelPump(lz, numLabel) {
    const pg = new THREE.Group();
    pg.position.set(13.5, 0, lz);

    const island = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 3.2), concreteMat); island.position.y = 0.09;
    pg.add(island);
    for (const bz of [-1.35, 1.35]) {
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 6), bollardMat);
      b1.position.set(-0.65, 0.36, bz);
      const b2 = b1.clone(); b2.position.x = 0.65;
      pg.add(b1, b2);
    }

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.75, 0.68), tealMat); base.position.y = 0.55;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.60), pumpWhite); mid.position.y = 1.32;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.72), orangeMat); cap.position.y = 1.82;
    pg.add(base, mid, cap);

    const dispL = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.22), pumpScreen); dispL.position.set(-0.415, 1.44, 0); dispL.rotation.y = -Math.PI / 2;
    const dispR = dispL.clone(); dispR.position.x = 0.415; dispR.rotation.y = Math.PI / 2;
    const gradeL = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.12), pumpBadge); gradeL.position.set(-0.415, 1.16, 0); gradeL.rotation.y = -Math.PI / 2;
    const gradeR = gradeL.clone(); gradeR.position.x = 0.415; gradeR.rotation.y = Math.PI / 2;
    pg.add(dispL, dispR, gradeL, gradeR);

    const hoseTop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 5), darkMetal); hoseTop.position.set(0, 1.38, 0.44); hoseTop.rotation.x = 0.25;
    const hoseBot = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 5), darkMetal); hoseBot.position.set(0, 0.82, 0.48); hoseBot.rotation.x = -0.22;
    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.14), darkMetal); nozzle.position.set(0, 1.35, 0.34);
    pg.add(hoseTop, hoseBot, nozzle);

    const numTex = makeSignTexture([numLabel], { w: 64, h: 64, bg: '#10242c', fg: '#ffffff', fontSizes: [42] });
    const numPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.06), new THREE.MeshBasicMaterial({ map: numTex }));
    numPlate.position.set(0, 2.22, 0);
    pg.add(numPlate);

    gs.add(pg);
    Physics.addRotatedBox(gx, gz, rot, 13.5, lz, 1.8, 3.2, 'gas_pump_' + numLabel);
  }
  makeFuelPump(-2.8, '1');
  makeFuelPump( 2.8, '2');

  // Здание магазина
  const shopX = 23.2, shopW = 6.4, shopD = 12.2, shopH = 3.5;
  const shopBase = new THREE.Mesh(new THREE.BoxGeometry(shopW, 1.1, shopD), wallLowerMat); shopBase.position.set(shopX, 0.55, 0);
  const shopUpper = new THREE.Mesh(new THREE.BoxGeometry(shopW, shopH - 1.1, shopD), wallMat); shopUpper.position.set(shopX, 1.1 + (shopH - 1.1) / 2, 0);
  const shopRoof = new THREE.Mesh(new THREE.BoxGeometry(shopW + 0.9, 0.36, shopD + 0.9), tealMat); shopRoof.position.set(shopX - 0.15, shopH + 0.18, 0);
  const shopSnow = new THREE.Mesh(new THREE.BoxGeometry(shopW + 0.95, 0.18, shopD + 0.95), snowMat); shopSnow.position.set(shopX - 0.15, shopH + 0.45, 0);
  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.4), darkMetal); acUnit.position.set(shopX + 0.6, shopH + 0.85, -3.0);
  gs.add(shopBase, shopUpper, shopRoof, shopSnow, acUnit);

  const shopSignTex = makeSignTexture(['АЗС-98', 'МАГАЗИН 24Ч'], {
    w: 256, h: 96, bg: '#10353d', fg: '#ffe7a0', border: '#e66f28', lineColors: ['#ffffff', '#ffba52'], fontSizes: [34, 24]
  });
  const shopSign = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 5.4), new THREE.MeshBasicMaterial({ map: shopSignTex }));
  shopSign.position.set(shopX - shopW / 2 - 0.25, shopH + 0.85, 0);
  gs.add(shopSign);

  const shopFrontX = shopX - shopW / 2 - 0.04;
  const glassDark = new THREE.MeshBasicMaterial({ color: 0x162938 });
  const fridgeGlow = new THREE.MeshBasicMaterial({ color: 0x2a546e });
  for (const wz of [-3.6, 3.6]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 3.2), darkMetal); frame.position.set(shopFrontX, 1.78, wz);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.55, 2.95), glassDark); pane.position.set(shopFrontX - 0.01, 1.78, wz);
    const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), fridgeGlow);
    innerGlow.position.set(shopFrontX - 0.09, 1.78, wz + (wz < 0 ? 0.5 : -0.5));
    innerGlow.rotation.y = -Math.PI / 2;
    gs.add(frame, pane, innerGlow);
  }

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 1.6), darkMetal); doorFrame.position.set(shopFrontX, 1.15, 0);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.19, 2.05, 1.32), glassDark); doorGlass.position.set(shopFrontX - 0.01, 1.15, 0);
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

  const closedTex = makeSignTexture(['ЗАКРЫТО'], { w: 160, h: 64, bg: '#26080b', fg: '#ff4444', border: '#ff3333', fontSizes: [30] });
  const closedSign = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.92), new THREE.MeshBasicMaterial({ map: closedTex }));
  closedSign.position.set(shopFrontX - 0.17, 1.52, 0);
  const doorLamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.45), tubeGlow);
  doorLamp.position.set(shopFrontX - 0.22, 2.55, 0);
  const trashBin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.65, 6), tealMat);
  trashBin.position.set(shopFrontX - 0.65, 0.32, 1.35);
  gs.add(closedSign, doorLamp, trashBin);

  Physics.addRotatedBox(gx, gz, rot, shopX, 0, shopW + 0.3, shopD + 0.3, 'gas_shop');

  // Придорожная стела
  const totemX = 8.4, totemZ = 18.0;
  const totemTex = makeSignTexture(['АЗС 98', '92  4.20', '95  4.80', 'ДТ  3.60'], {
    w: 160, h: 256, bg: '#0c1d24', border: '#e66f28',
    lineColors: ['#ffffff', '#ffbe42', '#ffbe42', '#70e090'], fontSizes: [34, 28, 28, 28]
  });
  const totemFaceMat = new THREE.MeshBasicMaterial({ map: totemTex });
  const totemGroup = new THREE.Group();
  totemGroup.position.set(totemX, 0, totemZ);
  totemGroup.rotation.y = Math.PI / 2;

  const totemBody = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.2, 1.9), tealMat); totemBody.position.set(0, 2.6, 0);
  const tFace1 = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 3.3), totemFaceMat); tFace1.position.set(0.29, 3.1, 0); tFace1.rotation.y = Math.PI / 2;
  const tFace2 = tFace1.clone(); tFace2.position.x = -0.29; tFace2.rotation.y = -Math.PI / 2;
  const totemTopGlow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.35, 1.98), orangeMat); totemTopGlow.position.set(0, 5.25, 0);
  totemGroup.add(totemBody, tFace1, tFace2, totemTopGlow);
  gs.add(totemGroup);

  const totemW = Physics.localToWorld(gx, gz, rot, totemX, totemZ);
  Physics.addCircle(totemW.x, totemW.z, 0.95);

  const l1 = Physics.localToWorld(gx, gz, rot, 13.5, -2.5);
  const l2 = Physics.localToWorld(gx, gz, rot, 13.5,  3.5);
  const l3 = Physics.localToWorld(gx, gz, rot, shopFrontX - 1.2, 0);
  const l4 = Physics.localToWorld(gx, gz, rot, totemX - 0.5, totemZ);
  EnvLights.register(l1.x, 3.8, l1.z, 0xfff0cc, 2.3, 28, 'gas_canopy_1');
  EnvLights.register(l2.x, 3.8, l2.z, 0xfff0cc, 2.3, 28, 'gas_canopy_2');
  EnvLights.register(l3.x, 2.6, l3.z, 0xff9b66, 1.4, 16, 'gas_door');
  EnvLights.register(l4.x, 4.5, l4.z, 0xffaa44, 1.5, 20, 'gas_totem');

  scene.add(gs);
  return { group: gs, sample: gasSample };
})();
