// Поваленные деревья, уличные фонари, 3 вида леса и динамический снег с ветром
const Weather = (() => {
  const fallenClearZones = [];

  // 1) Поваленные деревья
  CONFIG.fallenTrees.forEach((spec) => {
    const s = Road.getSampleAtDist(spec.dist);
    const side = spec.side;
    const grp = new THREE.Group();
    grp.position.set(s.x, 0, s.z);
    grp.rotation.y = s.rotY;

    const barkMat = new THREE.MeshLambertMaterial({ color: 0x452d1d, flatShading: true });
    const woodCutMat = new THREE.MeshLambertMaterial({ color: 0xb58e63, flatShading: true });
    const pineMat = new THREE.MeshLambertMaterial({ color: 0x1b3a2f, flatShading: true });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xdce8f7, flatShading: true });

    const stumpX = side * 6.5;
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 1.25, 6), barkMat); stump.position.set(stumpX, 0.62, 0.4);
    const stumpCut = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 6), woodCutMat); stumpCut.position.set(stumpX, 1.25, 0.4);
    grp.add(stump, stumpCut);

    const startX = side * 6.2, startZ = 0.25, endX = -side * 1.25, endZ = -0.95;
    const trunkLen = Math.hypot(endX - startX, endZ - startZ);
    const trunkYaw = Math.atan2(endZ - startZ, endX - startX);

    const logPivot = new THREE.Group();
    logPivot.position.set((startX + endX) * 0.5, 0.44, (startZ + endZ) * 0.5);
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

    const stW = Physics.localToWorld(s.x, s.z, s.rotY, stumpX, 0.4);
    Physics.addCircle(stW.x, stW.z, 0.65);
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const w = Physics.localToWorld(s.x, s.z, s.rotY, startX + (endX - startX) * t, startZ + (endZ - startZ) * t);
      Physics.addCircle(w.x, w.z, 0.48);
    }
    fallenClearZones.push({ x: s.x, z: s.z, r: 15 });
  });

  // 2) Уличные фонари
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x4d5460, flatShading: true });
  const hoodLampMat = new THREE.MeshLambertMaterial({ color: 0x22262e, flatShading: true });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd98a });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffb85c, transparent: true, opacity: 0.10, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending
  });
  const poleGeo = new THREE.CylinderGeometry(0.08, 0.14, 6.4, 6);
  const armGeo = new THREE.CylinderGeometry(0.05, 0.06, 2.0, 5);
  const lampHoodGeo = new THREE.BoxGeometry(0.55, 0.14, 0.34);
  const bulbGeo = new THREE.BoxGeometry(0.38, 0.12, 0.22);
  const beamGeo = new THREE.ConeGeometry(2.8, 5.8, 7, 1, true);

  CONFIG.lampDistances.forEach((dist, idx) => {
    if (dist > Road.totalLen - 25) return;
    const s = Road.getSampleAtDist(dist);
    const side = idx % 2 === 0 ? 1 : -1;
    const lx = side * (CONFIG.roadHalfWidth + 1.55);
    const headX = -side * 1.65;

    const lamp = new THREE.Group();
    const wBase = Physics.localToWorld(s.x, s.z, s.rotY, lx, 0);
    lamp.position.set(wBase.x, 0, wBase.z);
    lamp.rotation.y = s.rotY;

    const pole = new THREE.Mesh(poleGeo, poleMat); pole.position.y = 3.2;
    const arm = new THREE.Mesh(armGeo, poleMat); arm.position.set(-side * 0.85, 6.35, 0); arm.rotation.z = side * 1.28;
    const hood = new THREE.Mesh(lampHoodGeo, hoodLampMat); hood.position.set(headX, 6.62, 0);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat); bulb.position.set(headX, 6.53, 0);
    const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.set(headX, 3.6, 0);
    lamp.add(pole, arm, hood, bulb, beam);
    scene.add(lamp);

    Physics.addCircle(wBase.x, wBase.z, 0.25);
    const lightPos = Physics.localToWorld(s.x, s.z, s.rotY, lx + headX, 0);
    EnvLights.register(lightPos.x, 5.8, lightPos.z, 0xffb347, 1.9, 25);
  });

  // 3) Лес (3 вида деревьев через InstancedMesh)
  const spruceList = [], pineList = [], birchList = [];
  function isClearForTree(tx, tz) {
    if (tz > -3 && tz < 25 && Math.abs(tx) < 14) return false;
    if (Road.minDistToRoad(tx, tz) < CONFIG.roadHalfWidth + 3.1) return false;
    if (Math.hypot(tx - (gasSample.x + 16), tz - gasSample.z) < 28) return false;
    for (let i = 0; i < fallenClearZones.length; i++) {
      const zc = fallenClearZones[i];
      if (Math.hypot(tx - zc.x, tz - zc.z) < zc.r) return false;
    }
    return true;
  }

  for (let i = 2; i < Road.samples.length - 2; i += 2) {
    const s = Road.samples[i];
    for (const side of [-1, 1]) {
      if (rand() < 0.22) continue;
      const offset = CONFIG.roadHalfWidth + 4.0 + rand() * 24;
      const tx = s.x + s.rx * side * offset + (rand() - 0.5) * 4;
      const tz = s.z + s.rz * side * offset + (rand() - 0.5) * 4;
      if (!isClearForTree(tx, tz)) continue;

      const rType = rand();
      const rotY = rand() * Math.PI * 2;
      if (rType < 0.46) {
        const scale = 0.8 + rand() * 0.85;
        spruceList.push({ x: tx, z: tz, scale, rotY });
        Physics.addCircle(tx, tz, 0.46 * scale);
      } else if (rType < 0.78) {
        const scale = 0.85 + rand() * 0.75;
        pineList.push({ x: tx, z: tz, scale, rotY });
        Physics.addCircle(tx, tz, 0.42 * scale);
      } else {
        const scale = 0.8 + rand() * 0.65;
        birchList.push({ x: tx, z: tz, scale, rotY });
        Physics.addCircle(tx, tz, 0.34 * scale);
      }
    }
  }

  const dummy = new THREE.Object3D();

  // Ели
  {
    const n = spruceList.length;
    const trunkM = new THREE.MeshLambertMaterial({ color: 0x3b261a, flatShading: true });
    const leafM  = new THREE.MeshLambertMaterial({ color: 0x19382d, flatShading: true });
    const snowM  = new THREE.MeshLambertMaterial({ color: 0xdbe8f7, flatShading: true });
    const parts = [
      { im: new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.34, 2.2, 5), trunkM, n), y: 1.1, rOff: 0 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(2.3, 2.6, 6), leafM, n), y: 2.7, rOff: 0 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(1.95, 1.3, 6), snowM, n), y: 3.35, rOff: 0 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(1.75, 2.3, 6), leafM, n), y: 4.3, rOff: 0.5 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 1.15, 6), snowM, n), y: 4.9, rOff: 0.5 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(1.15, 2.0, 6), leafM, n), y: 5.8, rOff: 1.0 },
      { im: new THREE.InstancedMesh(new THREE.ConeGeometry(0.95, 1.35, 6), snowM, n), y: 6.25, rOff: 1.0 }
    ];
    parts.forEach(p => { p.im.frustumCulled = false; scene.add(p.im); });
    spruceList.forEach((t, i) => {
      dummy.scale.setScalar(t.scale);
      for (const p of parts) {
        dummy.position.set(t.x, p.y * t.scale, t.z);
        dummy.rotation.set(0, t.rotY + p.rOff, 0);
        dummy.updateMatrix();
        p.im.setMatrixAt(i, dummy.matrix);
      }
    });
  }

  // Сосны
  {
    const n = pineList.length;
    const trunkM = new THREE.MeshLambertMaterial({ color: 0x5c3824, flatShading: true });
    const leafM  = new THREE.MeshLambertMaterial({ color: 0x204233, flatShading: true });
    const snowM  = new THREE.MeshLambertMaterial({ color: 0xd9e7f5, flatShading: true });
    const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.32, 6.2, 5), trunkM, n);
    const crown1IM = new THREE.InstancedMesh(new THREE.ConeGeometry(2.2, 1.6, 6), leafM, n);
    const snow1IM  = new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 0.9, 6), snowM, n);
    const crown2IM = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 1.5, 6), leafM, n);
    const snow2IM  = new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 0.85, 6), snowM, n);
    const stubIM   = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), trunkM, n);
    [trunkIM, crown1IM, snow1IM, crown2IM, snow2IM, stubIM].forEach(im => { im.frustumCulled = false; scene.add(im); });

    pineList.forEach((t, i) => {
      const s = t.scale;
      dummy.scale.setScalar(s);
      dummy.position.set(t.x, 3.1 * s, t.z); dummy.rotation.set(0, t.rotY, 0); dummy.updateMatrix(); trunkIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x + Math.cos(t.rotY) * 0.45 * s, 3.6 * s, t.z - Math.sin(t.rotY) * 0.45 * s); dummy.rotation.set(0, t.rotY, 0.35); dummy.updateMatrix(); stubIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x + Math.sin(t.rotY) * 0.25 * s, 5.4 * s, t.z + Math.cos(t.rotY) * 0.25 * s); dummy.rotation.set(0, t.rotY, 0); dummy.updateMatrix(); crown1IM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x + Math.sin(t.rotY) * 0.25 * s, 5.85 * s, t.z + Math.cos(t.rotY) * 0.25 * s); dummy.updateMatrix(); snow1IM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x - Math.sin(t.rotY) * 0.2 * s, 6.7 * s, t.z - Math.cos(t.rotY) * 0.2 * s); dummy.rotation.set(0, t.rotY + 0.7, 0); dummy.updateMatrix(); crown2IM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x - Math.sin(t.rotY) * 0.2 * s, 7.12 * s, t.z - Math.cos(t.rotY) * 0.2 * s); dummy.updateMatrix(); snow2IM.setMatrixAt(i, dummy.matrix);
    });
  }

  // Берёзы
  {
    const n = birchList.length;
    const whiteBark = new THREE.MeshLambertMaterial({ color: 0xd8dfe8, flatShading: true });
    const darkStripe = new THREE.MeshLambertMaterial({ color: 0x262b33, flatShading: true });
    const frostCanopy = new THREE.MeshLambertMaterial({ color: 0xc2d4e8, flatShading: true });
    const trunkIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.24, 5.2, 5), whiteBark, n);
    const band1IM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.21, 0.22, 0.28, 5), darkStripe, n);
    const band2IM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.18, 0.24, 5), darkStripe, n);
    const br1IM   = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.10, 2.2, 5), whiteBark, n);
    const br2IM   = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.09, 2.0, 5), whiteBark, n);
    const top1IM  = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.15, 0), frostCanopy, n);
    const top2IM  = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.95, 0), frostCanopy, n);
    [trunkIM, band1IM, band2IM, br1IM, br2IM, top1IM, top2IM].forEach(im => { im.frustumCulled = false; scene.add(im); });

    birchList.forEach((t, i) => {
      const s = t.scale, c = Math.cos(t.rotY), sn = Math.sin(t.rotY);
      dummy.scale.setScalar(s);
      dummy.position.set(t.x, 2.6 * s, t.z); dummy.rotation.set(0, t.rotY, 0.04); dummy.updateMatrix(); trunkIM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x, 1.3 * s, t.z); dummy.updateMatrix(); band1IM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x, 2.8 * s, t.z); dummy.updateMatrix(); band2IM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x + c * 0.55 * s, 4.4 * s, t.z - sn * 0.55 * s); dummy.rotation.set(0, t.rotY, -0.52); dummy.updateMatrix(); br1IM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x - c * 0.5 * s, 4.8 * s, t.z + sn * 0.5 * s); dummy.rotation.set(0, t.rotY, 0.48); dummy.updateMatrix(); br2IM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x + c * 0.95 * s, 5.4 * s, t.z - sn * 0.95 * s); dummy.rotation.set(0.3, t.rotY, 0.2); dummy.updateMatrix(); top1IM.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x - c * 0.85 * s, 5.8 * s, t.z + sn * 0.85 * s); dummy.rotation.set(-0.2, t.rotY + 1, 0.4); dummy.updateMatrix(); top2IM.setMatrixAt(i, dummy.matrix);
    });
  }

  // 4) Двухслойный снег
  function createSnowLayer(count, spread, height, size, opacity) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = Math.random() * height;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
      phase[i] = Math.random() * Math.PI * 2;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xeaf4ff, size, transparent: true, opacity }));
    pts.frustumCulled = false;
    scene.add(pts);
    return { pts, pos, phase, count, spread, height };
  }

  const snowNear = createSnowLayer(460, 34, 14, 0.19, 0.92);
  const snowFar  = createSnowLayer(420, 68, 22, 0.12, 0.52);

  function updateLayer(layer, fx, fz, windX, windZ, fallSpeed, dt, swirlAmp) {
    const half = layer.spread * 0.5;
    const pos = layer.pos;
    const ph = layer.phase;
    const t = GameState.totalTime;
    for (let i = 0; i < layer.count; i++) {
      const idx = i * 3;
      pos[idx]     += (windX + Math.sin(t * 1.6 + ph[i]) * swirlAmp) * dt;
      pos[idx + 1] -= fallSpeed * dt;
      pos[idx + 2] += (windZ + Math.cos(t * 1.3 + ph[i]) * swirlAmp) * dt;

      const rx = pos[idx] - fx;
      const rz = pos[idx + 2] - fz;
      if (rx > half) pos[idx] -= layer.spread;
      else if (rx < -half) pos[idx] += layer.spread;
      if (rz > half) pos[idx + 2] -= layer.spread;
      else if (rz < -half) pos[idx + 2] += layer.spread;
      if (pos[idx + 1] < 0) pos[idx + 1] += layer.height;
    }
    layer.pts.geometry.attributes.position.needsUpdate = true;
  }

  return {
    update(fx, fz, speed, dt) {
      moonDisc.position.set(fx + 42, 58, fz - 115);
      moonDisc.lookAt(fx, 2, fz);
      const t = GameState.totalTime;
      const windGust = 1.5 + Math.sin(t * 0.35) * 1.4 + Math.sin(t * 1.05) * 0.5;
      const windZ = 0.7 + Math.cos(t * 0.27) * 0.9;
      updateLayer(snowNear, fx, fz, windGust, windZ, 2.3 + Math.abs(speed) * 0.04, dt, 0.85);
      updateLayer(snowFar,  fx, fz, windGust * 1.5, windZ * 1.4, 1.8, dt, 0.4);
    }
  };
})();
