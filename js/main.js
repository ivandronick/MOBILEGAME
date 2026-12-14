// Главный игровой цикл
let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  GameState.totalTime += dt;

  const step = (player.mode === 'car' && player.carIdx >= 0) ? updateDrive(dt) : updateWalk(dt);

  const nearRoad = Road.findNearestSample(step.focusX, step.focusZ, player.lastRoadIdx);
  player.lastRoadIdx = nearRoad.i;
  UI.setDist(nearRoad.s / 1000);
  Story.onRoadProgress(nearRoad, step.focusX, step.focusZ);

  let looped = false;
  if (player.mode === 'car' && player.carIdx >= 0 && nearRoad.i >= Road.samples.length - 8) {
    const car = cars[player.carIdx];
    car.x = 0; car.z = -16; car.rotY = 0;
    car.mesh.position.set(car.x, 0, car.z);
    car.mesh.rotation.y = 0;
    player.lastRoadIdx = 8;
    GameState.flags.visitedGasStation = false;
    looped = true;
    UI.showHint('НОВЫЙ КРУГ ТРАССЫ');
  }

  Net.maybeSend(now, looped, step.isMoving, !!step.braking);
  Net.updateRemote(now, dt, step.focusX, step.focusZ);
  EnvLights.update(step.focusX, step.focusZ);
  Weather.update(step.focusX, step.focusZ, step.focusSpeed, dt);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
