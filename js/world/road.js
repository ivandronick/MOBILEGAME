// Сплайновая трасса, земля, полотно, сугробы, столбики и шевроны поворотов
const Road = (() => {
  const WAYPOINTS = [
    new THREE.Vector3(   0, 0,    6),
    new THREE.Vector3(   0, 0,  -18),
    new THREE.Vector3(   0, 0,  -55),
    new THREE.Vector3(  35, 0, -115),
    new THREE.Vector3( 105, 0, -135),
    new THREE.Vector3( 150, 0, -100),
    new THREE.Vector3( 170, 0,  -50),
    new THREE.Vector3( 220, 0,  -42),
    new THREE.Vector3( 248, 0,  -98),
    new THREE.Vector3( 225, 0, -195),
    new THREE.Vector3( 145, 0, -255),
    new THREE.Vector3( 110, 0, -340),
    new THREE.Vector3( 150, 0, -425),
    new THREE.Vector3( 185, 0, -505),
    new THREE.Vector3( 185, 0, -585),
    new THREE.Vector3( 185, 0, -675),
    new THREE.Vector3( 185, 0, -745),
    new THREE.Vector3( 140, 0, -820),
    new THREE.Vector3(  60, 0, -830),
    new THREE.Vector3(  12, 0, -775),
    new THREE.Vector3( -40, 0, -805),
    new THREE.Vector3( -58, 0, -905),
    new THREE.Vector3( -15, 0, -995),
    new THREE.Vector3(  75, 0,-1030),
    new THREE.Vector3( 112, 0,-1115),
    new THREE.Vector3(  65, 0,-1200),
    new THREE.Vector3( -25, 0,-1210),
    new THREE.Vector3( -72, 0,-1155),
    new THREE.Vector3(-130, 0,-1195),
    new THREE.Vector3(-140, 0,-1310)
  ];

  const curve = new THREE.CatmullRomCurve3(WAYPOINTS, false, 'catmullrom', 0.45);
  const totalLen = curve.getLength();
  const sampleCount = Math.floor(totalLen / CONFIG.roadStep);
  const rawPts = curve.getSpacedPoints(sampleCount);

  const samples = [];
  const grid = new Map();

  for (let i = 0; i < rawPts.length; i++) {
    const p = rawPts[i];
    const pPrev = rawPts[Math.max(0, i - 1)];
    const pNext = rawPts[Math.min(rawPts.length - 1, i + 1)];
    const dx = pNext.x - pPrev.x;
    const dz = pNext.z - pPrev.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    const sample = {
      i, x: p.x, z: p.z, tx, tz, rx: -tz, rz: tx,
      rotY: Math.atan2(-tx, -tz),
      s: (i / sampleCount) * totalLen
    };
    samples.push(sample);

    const key = Math.floor(p.x / CONFIG.roadCell) + ',' + Math.floor(p.z / CONFIG.roadCell);
    let list = grid.get(key);
    if (!list) { list = []; grid.set(key, list); }
    list.push(sample);
  }

  function getSampleAtDist(distMeters) {
    const clamped = Math.max(0, Math.min(totalLen, distMeters));
    const idx = Math.round((clamped / totalLen) * (samples.length - 1));
    return samples[idx];
  }

  function minDistToRoad(x, z) {
    const gx = Math.floor(x / CONFIG.roadCell);
    const gz = Math.floor(z / CONFIG.roadCell);
    let bestSq = Infinity;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = grid.get((gx + dx) + ',' + (gz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const ddx = x - list[i].x;
          const ddz = z - list[i].z;
          const dSq = ddx * ddx + ddz * ddz;
          if (dSq < bestSq) bestSq = dSq;
        }
      }
    }
    return Math.sqrt(bestSq);
  }

  function findNearestSample(x, z, hintIdx = -1) {
    let bestIdx = 0;
    let bestSq = Infinity;
    if (hintIdx >= 0) {
      const start = Math.max(0, hintIdx - 40);
      const end = Math.min(samples.length - 1, hintIdx + 40);
      for (let i = start; i <= end; i++) {
        const dx = x - samples[i].x;
        const dz = z - samples[i].z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestSq) { bestSq = dSq; bestIdx = i; }
      }
      if (bestSq < 900) return samples[bestIdx];
    }
    for (let i = 0; i < samples.length; i += 2) {
      const dx = x - samples[i].x;
      const dz = z - samples[i].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestSq) { bestSq = dSq; bestIdx = i; }
    }
    return samples[bestIdx];
  }

  function buildRibbon(leftOff, rightOff, yLeft, yRight, colorHex, opts = {}) {
    const positions = [];
    const dashed = !!opts.dashed;
    const skipFn = opts.skipFn || null;
    const stepIdx = opts.stepIdx || 1;

    for (let i = 0; i < samples.length - stepIdx; i += stepIdx) {
      const a = samples[i];
      const b = samples[i + stepIdx];
      if (dashed && Math.floor(a.s / 4.5) % 2 === 1) continue;
      if (skipFn && skipFn(a)) continue;

      const alx = a.x + a.rx * leftOff,  alz = a.z + a.rz * leftOff;
      const arx = a.x + a.rx * rightOff, arz = a.z + a.rz * rightOff;
      const blx = b.x + b.rx * leftOff,  blz = b.z + b.rz * leftOff;
      const brx = b.x + b.rx * rightOff, brz = b.z + b.rz * rightOff;

      positions.push(
        alx, yLeft,  alz,  arx, yRight, arz,  blx, yLeft,  blz,
        arx, yRight, arz,  brx, yRight, brz,  blx, yLeft,  blz
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    const mat = opts.basic
      ? new THREE.MeshBasicMaterial({ color: colorHex })
      : new THREE.MeshLambertMaterial({ color: colorHex, flatShading: true });
    const mesh = new THREE.Mesh(geo, mat);
    scene.add(mesh);
    return mesh;
  }

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(920, 2100),
    new THREE.MeshLambertMaterial({ color: 0xb7cbe0, flatShading: true })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(50, 0, -680);
  scene.add(ground);

  const yard = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 22),
    new THREE.MeshLambertMaterial({ color: 0x99adc4, flatShading: true })
  );
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(0, 0.015, 11);
  scene.add(yard);

  const hw = CONFIG.roadHalfWidth;
  buildRibbon(-(hw + 1.7), hw + 1.7, 0.02, 0.02, 0x889cb4);
  buildRibbon(-hw, hw, 0.04, 0.04, 0x252d39);
  buildRibbon(-0.15, 0.15, 0.06, 0.06, 0xd4dfed, { dashed: true, basic: true });

  buildRibbon(-(hw + 3.1), -(hw + 1.6), 0.34, 0.02, 0xdce8f6, {
    stepIdx: 2,
    skipFn: (s) => s.s < 20 || Math.abs(s.s - CONFIG.fallenTrees[0].dist) < 22
  });
  buildRibbon(hw + 1.6, hw + 3.1, 0.02, 0.34, 0xdce8f6, {
    stepIdx: 2,
    skipFn: (s) => s.s < 20 || Math.abs(s.s - CONFIG.gasStationDist) < 34 || Math.abs(s.s - CONFIG.fallenTrees[1].dist) < 22
  });

  // Столбики и знаки крутых поворотов
  const postList = [];
  const chevronList = [];
  for (let i = 6; i < samples.length - 6; i += 8) {
    const s = samples[i];
    if (Math.abs(s.s - CONFIG.gasStationDist) < 30) continue;
    const edge = hw + 1.05;
    postList.push({ x: s.x - s.rx * edge, z: s.z - s.rz * edge });
    postList.push({ x: s.x + s.rx * edge, z: s.z + s.rz * edge });

    const prev = samples[i - 4];
    const next = samples[i + 4];
    let dAng = next.rotY - prev.rotY;
    while (dAng > Math.PI) dAng -= Math.PI * 2;
    while (dAng < -Math.PI) dAng += Math.PI * 2;
    if (Math.abs(dAng) > 0.24) {
      const outerSide = dAng > 0 ? 1 : -1;
      chevronList.push({
        x: s.x + s.rx * outerSide * (hw + 1.5),
        z: s.z + s.rz * outerSide * (hw + 1.5),
        rotY: s.rotY,
        dirLeft: dAng > 0
      });
    }
  }

  const dObj = new THREE.Object3D();
  const postBodyIM = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 0.95, 0.14),
    new THREE.MeshLambertMaterial({ color: 0xc8d4e0, flatShading: true }),
    postList.length
  );
  const postTipIM = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.16, 0.16),
    new THREE.MeshBasicMaterial({ color: 0xff6b35 }),
    postList.length
  );
  postBodyIM.frustumCulled = false;
  postTipIM.frustumCulled = false;
  postList.forEach((pt, idx) => {
    dObj.position.set(pt.x, 0.47, pt.z);
    dObj.rotation.set(0, 0, 0);
    dObj.scale.set(1, 1, 1);
    dObj.updateMatrix();
    postBodyIM.setMatrixAt(idx, dObj.matrix);
    dObj.position.set(pt.x, 0.85, pt.z);
    dObj.updateMatrix();
    postTipIM.setMatrixAt(idx, dObj.matrix);
  });
  scene.add(postBodyIM, postTipIM);

  const chevTexL = makeSignTexture(['<<<'], { w: 128, h: 64, bg: '#d62828', fg: '#ffffff', border: '#ffffff', fontSizes: [44] });
  const chevTexR = makeSignTexture(['>>>'], { w: 128, h: 64, bg: '#d62828', fg: '#ffffff', border: '#ffffff', fontSizes: [44] });
  const chevPoleMat = new THREE.MeshLambertMaterial({ color: 0x6c7582, flatShading: true });
  chevronList.forEach((ch, idx) => {
    if (idx % 2 === 1) return;
    const g = new THREE.Group();
    g.position.set(ch.x, 0, ch.z);
    g.rotation.y = ch.rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5), chevPoleMat);
    pole.position.y = 0.9;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.55, 0.08),
      new THREE.MeshBasicMaterial({ map: ch.dirLeft ? chevTexL : chevTexR })
    );
    board.position.y = 1.65;
    g.add(pole, board);
    scene.add(g);
  });

  return { samples, totalLen, getSampleAtDist, minDistToRoad, findNearestSample };
})();
