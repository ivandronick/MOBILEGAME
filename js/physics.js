// Пространственная сетка кругов и AABB-коллайдеры с поддержкой включения/выключения по id
const Physics = (() => {
  const circleGrid = new Map();
  const boxColliders = [];

  function localToWorld(gx, gz, rotY, lx, lz) {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    return { x: gx + lx * c + lz * s, z: gz - lx * s + lz * c };
  }

  function addCircle(x, z, r) {
    const obj = { x, z, r };
    const key = Math.floor(x / CONFIG.cellSize) + ',' + Math.floor(z / CONFIG.cellSize);
    let list = circleGrid.get(key);
    if (!list) { list = []; circleGrid.set(key, list); }
    list.push(obj);
  }

  function queryCircles(x, z) {
    const cx = Math.floor(x / CONFIG.cellSize);
    const cz = Math.floor(z / CONFIG.cellSize);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = circleGrid.get((cx + dx) + ',' + (cz + dz));
        if (list) for (let i = 0; i < list.length; i++) out.push(list[i]);
      }
    }
    return out;
  }

  function addBox(minX, maxX, minZ, maxZ, id = null, enabled = true) {
    const box = { id, minX, maxX, minZ, maxZ, enabled };
    boxColliders.push(box);
    return box;
  }

  function addRotatedBox(gx, gz, rotY, lx, lz, w, d, id = null, enabled = true) {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const pts = [
      localToWorld(gx, gz, rotY, lx - hw, lz - hd),
      localToWorld(gx, gz, rotY, lx + hw, lz - hd),
      localToWorld(gx, gz, rotY, lx + hw, lz + hd),
      localToWorld(gx, gz, rotY, lx - hw, lz + hd)
    ];
    return addBox(
      Math.min(pts[0].x, pts[1].x, pts[2].x, pts[3].x),
      Math.max(pts[0].x, pts[1].x, pts[2].x, pts[3].x),
      Math.min(pts[0].z, pts[1].z, pts[2].z, pts[3].z),
      Math.max(pts[0].z, pts[1].z, pts[2].z, pts[3].z),
      id, enabled
    );
  }

  function setBoxEnabled(id, enabled) {
    for (let i = 0; i < boxColliders.length; i++) {
      if (boxColliders[i].id === id) boxColliders[i].enabled = enabled;
    }
  }

  function circleVsCirclePush(ax, az, ar, bx, bz, br) {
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

  function circleVsAABBPush(cx, cz, cr, box) {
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

  function getCarSpheres(car) {
    const s = Math.sin(car.rotY);
    const c = Math.cos(car.rotY);
    const off = 1.15;
    const r = 0.92;
    return [
      { x: car.x - s * off, z: car.z - c * off, r },
      { x: car.x + s * off, z: car.z + c * off, r }
    ];
  }

  function resolveCar(car) {
    const fwdX = -Math.sin(car.rotY);
    const fwdZ = -Math.cos(car.rotY);
    let maxImpact = 0;

    function applyHit(hit) {
      if (!hit) return;
      car.x += hit.px;
      car.z += hit.pz;
      const vx = fwdX * car.speed;
      const vz = fwdZ * car.speed;
      const into = -(vx * hit.nx + vz * hit.nz);
      if (into > 0) {
        maxImpact = Math.max(maxImpact, into);
        const factor = Math.max(0.1, 1 - (into / (Math.abs(car.speed) + 0.1)) * 0.85);
        car.speed *= factor;
        if (into > 4.5) car.speed *= -0.18;
      }
    }

    const nearby = queryCircles(car.x, car.z);
    let spheres = getCarSpheres(car);
    for (let i = 0; i < nearby.length; i++) {
      const t = nearby[i];
      if (Math.abs(t.z - car.z) > 6 || Math.abs(t.x - car.x) > 6) continue;
      for (const sp of spheres) {
        const hit = circleVsCirclePush(sp.x, sp.z, sp.r, t.x, t.z, t.r);
        if (hit) { applyHit(hit); spheres = getCarSpheres(car); }
      }
    }

    for (let i = 0; i < boxColliders.length; i++) {
      const box = boxColliders[i];
      if (!box.enabled) continue;
      for (const sp of spheres) {
        const hit = circleVsAABBPush(sp.x, sp.z, sp.r, box);
        if (hit) { applyHit(hit); spheres = getCarSpheres(car); }
      }
    }

    for (let j = 0; j < cars.length; j++) {
      if (j === car.id) continue;
      const other = cars[j];
      if (Math.abs(other.z - car.z) > 6 || Math.abs(other.x - car.x) > 6) continue;
      const otherSpheres = getCarSpheres(other);
      for (const sp of spheres) {
        for (const osp of otherSpheres) {
          const hit = circleVsCirclePush(sp.x, sp.z, sp.r, osp.x, osp.z, osp.r);
          if (hit) { applyHit(hit); spheres = getCarSpheres(car); }
        }
      }
    }

    if (maxImpact > 2.2) {
      camState.shake = Math.min(0.11, camState.shake + maxImpact * 0.009);
    }
  }

  function resolvePlayer() {
    const pr = 0.42;
    const nearby = queryCircles(player.x, player.z);
    for (let i = 0; i < nearby.length; i++) {
      const t = nearby[i];
      const hit = circleVsCirclePush(player.x, player.z, pr, t.x, t.z, t.r);
      if (hit) { player.x += hit.px; player.z += hit.pz; }
    }
    for (let i = 0; i < boxColliders.length; i++) {
      const box = boxColliders[i];
      if (!box.enabled) continue;
      const hit = circleVsAABBPush(player.x, player.z, pr, box);
      if (hit) { player.x += hit.px; player.z += hit.pz; }
    }
    for (const car of cars) {
      if (Math.abs(car.z - player.z) > 5 || Math.abs(car.x - player.x) > 5) continue;
      for (const sp of getCarSpheres(car)) {
        const hit = circleVsCirclePush(player.x, player.z, pr, sp.x, sp.z, sp.r);
        if (hit) { player.x += hit.px; player.z += hit.pz; }
      }
    }
  }

  return { localToWorld, addCircle, addBox, addRotatedBox, setBoxEnabled, resolveCar, resolvePlayer };
})();
