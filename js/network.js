// Онлайн-синхронизация (MQTT over WSS)
const Net = (() => {
  const decoder = new TextDecoder();
  const remotePlayers = new Map();
  let mqttClient = null, currentTopic = null, isConnected = false;
  let lastSendTime = 0, lastBrakeSent = false, lastTouchedCarIdx = -1;

  const lobbyEl = document.getElementById('lobby');
  const lobbyStatus = document.getElementById('lobby-status');
  const serverSelect = document.getElementById('server-select');
  const netStatusEl = document.getElementById('net-status');
  const roomDisplayEl = document.getElementById('room-display');
  const netRateEl = document.getElementById('net-rate');
  const friendDistEl = document.getElementById('friend-dist');
  const btnTp = document.getElementById('btn-tp');

  function sendMyState(isTeleport = false) {
    if (!mqttClient || !isConnected || !currentTopic) return;
    let payload = '';
    if (player.mode === 'car' && player.carIdx >= 0) {
      const c = cars[player.carIdx];
      lastTouchedCarIdx = player.carIdx;
      payload = [
        'P', MY_ID, 1, player.carIdx,
        c.x.toFixed(2), c.z.toFixed(2), c.rotY.toFixed(3),
        c.speed.toFixed(2), c.angVel.toFixed(3),
        c.braking ? 1 : 0, isTeleport ? 1 : 0
      ].join('|');
      lastBrakeSent = c.braking;
    } else {
      payload = [
        'P', MY_ID, 0, -1,
        player.x.toFixed(2), player.z.toFixed(2), player.yaw.toFixed(3),
        player.walkSpeed.toFixed(2), '0', '0', isTeleport ? 1 : 0
      ].join('|');
    }
    mqttClient.publish(currentTopic, payload, { qos: 0 });
  }

  function sendCarPark(carIdx) {
    if (!mqttClient || !isConnected || !currentTopic) return;
    const c = cars[carIdx];
    if (!c) return;
    mqttClient.publish(currentTopic, ['C', MY_ID, carIdx, c.x.toFixed(2), c.z.toFixed(2), c.rotY.toFixed(3)].join('|'), { qos: 0 });
  }

  function updateOnlineHUD() {
    if (!isConnected) return;
    const count = remotePlayers.size;
    if (count > 0) {
      netStatusEl.textContent = 'ОНЛАЙН (' + (count + 1) + ')';
      netStatusEl.style.color = '#66ff99';
      btnTp.style.display = 'inline-block';
      friendDistEl.style.display = 'block';
      netRateEl.style.display = 'block';
    } else {
      netStatusEl.textContent = 'ЖДЕМ ДРУГА';
      netStatusEl.style.color = '#ffd166';
      btnTp.style.display = 'none';
      friendDistEl.style.display = 'none';
      netRateEl.style.display = 'none';
    }
  }

  function connectToRoom(code, isHost) {
    if (typeof mqtt === 'undefined') {
      lobbyStatus.textContent = 'Ошибка: не загрузилась библиотека сети. Обнови страницу.';
      return;
    }
    if (mqttClient) { try { mqttClient.end(true); } catch (_) {} }
    for (const p of remotePlayers.values()) scene.remove(p.char.root);
    remotePlayers.clear();

    player.x = isHost ? 1.4 : 3.2;
    player.z = 15.2;
    player.yaw = 0.12;

    currentTopic = TOPIC_BASE + code;
    lobbyStatus.textContent = 'Подключаемся к серверу...';

    const failedTimer = setTimeout(() => {
      if (!isConnected) lobbyStatus.textContent = 'Долго нет ответа. Выберите другой сервер из списка!';
    }, 7000);

    mqttClient = mqtt.connect(serverSelect.value, {
      clientId: 'wd98_' + MY_ID + '_' + Date.now().toString(36),
      clean: true, connectTimeout: 8000, reconnectPeriod: 2000, keepalive: 25
    });

    mqttClient.on('connect', () => {
      clearTimeout(failedTimer);
      isConnected = true;
      mqttClient.subscribe(currentTopic, { qos: 0 }, (err) => {
        if (err) { lobbyStatus.textContent = 'Ошибка входа в комнату'; return; }
        roomDisplayEl.textContent = 'КОД: ' + code;
        lobbyEl.style.display = 'none';
        updateOnlineHUD();
        Story.onStartGame();
        sendMyState(true);
      });
    });

    mqttClient.on('message', (_topic, message) => {
      const text = typeof message === 'string' ? message : decoder.decode(message);
      const parts = text.split('|');
      const type = parts[0], id = parts[1];
      if (!id || id === MY_ID) return;

      if (type === 'C' && parts.length >= 6) {
        const cIdx = parseInt(parts[2], 10);
        const cx = parseFloat(parts[3]), cz = parseFloat(parts[4]), cr = parseFloat(parts[5]);
        const c = cars[cIdx];
        if (c && c.driverId !== MY_ID && !Number.isNaN(cx)) {
          if (c.driverId === id) c.driverId = null;
          c.x = c.predX = cx; c.z = c.predZ = cz; c.rotY = c.predRotY = cr;
          c.speed = c.angVel = 0; c.braking = false;
          c.mesh.position.set(cx, 0, cz); c.mesh.rotation.y = cr;
          updateCarLightsVisual(c);
        }
        return;
      }

      if (type !== 'P' || parts.length < 10) return;
      const mode = parts[2] === '1' ? 'car' : 'walk';
      const cIdx = parseInt(parts[3], 10);
      const x = parseFloat(parts[4]), z = parseFloat(parts[5]), rot = parseFloat(parts[6]);
      const spd = parseFloat(parts[7]), ang = parseFloat(parts[8]);
      const brk = parts[9] === '1', tp = parts[10] === '1';
      if (Number.isNaN(x) || Number.isNaN(z) || Number.isNaN(rot)) return;

      const now = performance.now();
      let p = remotePlayers.get(id);
      const isNew = !p;

      if (!p) {
        const ch = createCharacterMesh(CONFIG.jacketColors[remotePlayers.size % CONFIG.jacketColors.length]);
        ch.root.position.set(x, 0, z); ch.root.rotation.y = rot;
        scene.add(ch.root);
        p = { char: ch, mode, carIdx: -1, predX: x, predZ: z, predRotY: rot, speed: spd, walkPhase: 0, lastSeen: now, avgGap: 100 };
        remotePlayers.set(id, p);
        updateOnlineHUD();
        if (lastTouchedCarIdx >= 0 && cars[lastTouchedCarIdx].driverId === null) sendCarPark(lastTouchedCarIdx);
      } else {
        const gap = now - p.lastSeen;
        if (gap > 10 && gap < 3000) p.avgGap = p.avgGap * 0.75 + gap * 0.25;
        p.lastSeen = now;
      }

      if (p.carIdx >= 0 && (mode !== 'car' || p.carIdx !== cIdx)) {
        const oldCar = cars[p.carIdx];
        if (oldCar && oldCar.driverId === id) {
          oldCar.driverId = null; oldCar.speed = oldCar.angVel = 0; oldCar.braking = false;
          updateCarLightsVisual(oldCar);
        }
        p.carIdx = -1;
      }

      p.mode = mode;
      if (mode === 'car' && cIdx >= 0 && cIdx < cars.length) {
        p.char.root.visible = false;
        const car = cars[cIdx];
        if (car.driverId !== MY_ID) {
          car.driverId = id; p.carIdx = cIdx;
          car.predX = x; car.predZ = z; car.predRotY = rot;
          car.speed = spd; car.angVel = ang; car.braking = brk;
          if (isNew || tp || Math.hypot(x - car.x, z - car.z) > 35) {
            car.x = x; car.z = z; car.rotY = rot;
            car.mesh.position.set(x, 0, z); car.mesh.rotation.y = rot;
          }
          updateCarLightsVisual(car);
        }
      } else {
        p.char.root.visible = true;
        p.predX = x; p.predZ = z; p.predRotY = rot; p.speed = spd;
        if (isNew || tp || Math.hypot(x - p.char.root.position.x, z - p.char.root.position.z) > 25) {
          p.char.root.position.set(x, 0, z); p.char.root.rotation.y = rot;
        }
      }
    });

    mqttClient.on('reconnect', () => { netStatusEl.textContent = 'ПЕРЕПОДКЛЮЧЕНИЕ...'; netStatusEl.style.color = '#ffd166'; });
    mqttClient.on('offline', () => { isConnected = false; netStatusEl.textContent = 'НЕТ СЕТИ...'; netStatusEl.style.color = '#ff6b6b'; });
    mqttClient.on('error', () => { lobbyStatus.textContent = 'Ошибка сервера. Попробуйте другой сервер!'; });
  }

  document.getElementById('btn-host').onclick = () => connectToRoom(String(Math.floor(1000 + Math.random() * 9000)), true);
  document.getElementById('btn-join').onclick = () => {
    const code = document.getElementById('room-input').value.trim();
    if (!/^\d{4}$/.test(code)) { lobbyStatus.textContent = 'Введи ровно 4 цифры кода'; return; }
    connectToRoom(code, false);
  };
  document.getElementById('btn-solo').onclick = () => {
    lobbyEl.style.display = 'none';
    netStatusEl.textContent = 'СОЛО';
    Story.onStartGame();
  };

  btnTp.onclick = () => {
    const first = remotePlayers.values().next().value;
    if (!first) return;
    let tx, tz, trot;
    if (first.mode === 'car' && first.carIdx >= 0) {
      const fc = cars[first.carIdx]; tx = fc.x; tz = fc.z; trot = fc.rotY;
    } else {
      tx = first.char.root.position.x; tz = first.char.root.position.z; trot = first.char.root.rotation.y;
    }
    if (player.mode === 'car' && player.carIdx >= 0) {
      const c = cars[player.carIdx];
      c.x = tx + Math.sin(trot) * 7.5; c.z = tz + Math.cos(trot) * 7.5; c.rotY = trot;
      c.speed = c.angVel = 0; c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.rotY;
    } else {
      player.x = tx + 2.2; player.z = tz + 2.2; player.yaw = trot;
    }
    sendMyState(true);
    lastSendTime = performance.now();
  };

  return {
    sendMyState,
    sendCarPark,
    maybeSend(now, looped, isMoving, braking) {
      if (!isConnected) return;
      const brakeChanged = player.mode === 'car' && braking !== lastBrakeSent;
      const interval = isMoving ? 75 : 320;
      if (looped || brakeChanged || now - lastSendTime >= interval) {
        sendMyState(looped);
        lastSendTime = now;
      }
    },
    updateRemote(now, dt, focusX, focusZ) {
      const posSmooth = 1 - Math.exp(-10 * dt);
      const rotSmooth = 1 - Math.exp(-12 * dt);
      let nearestDist = Infinity, sampleGap = 0;

      for (const [id, p] of remotePlayers.entries()) {
        const age = (now - p.lastSeen) / 1000;
        if (age > 7.5) {
          if (p.carIdx >= 0 && cars[p.carIdx].driverId === id) {
            cars[p.carIdx].driverId = null; cars[p.carIdx].speed = cars[p.carIdx].angVel = 0;
            updateCarLightsVisual(cars[p.carIdx]);
          }
          scene.remove(p.char.root);
          remotePlayers.delete(id);
          updateOnlineHUD();
          continue;
        }

        let fx, fz;
        if (p.mode === 'car' && p.carIdx >= 0) {
          const c = cars[p.carIdx];
          if (c.driverId === id) {
            if (age < 1.5) {
              const damp = age > 0.5 ? Math.max(0, 1 - (age - 0.5)) : 1;
              c.predRotY += c.angVel * dt * damp;
              c.predX -= Math.sin(c.predRotY) * c.speed * dt * damp;
              c.predZ -= Math.cos(c.predRotY) * c.speed * dt * damp;
            }
            c.x += (c.predX - c.x) * posSmooth;
            c.z += (c.predZ - c.z) * posSmooth;
            let dRot = c.predRotY - c.rotY;
            while (dRot > Math.PI) dRot -= Math.PI * 2;
            while (dRot < -Math.PI) dRot += Math.PI * 2;
            c.rotY += dRot * rotSmooth;
            c.mesh.position.set(c.x, 0, c.z);
            c.mesh.rotation.y = c.rotY;

            const ws = (c.speed * dt) / (c.isSUV ? 0.36 : 0.32);
            for (const wm of c.wheelMeshes) wm.rotation.x -= ws;
            for (const fp of c.frontPivots) fp.rotation.y = Math.max(-0.4, Math.min(0.4, c.angVel * 0.3));
            updateCarLightsVisual(c);
          }
          fx = c.x; fz = c.z;
        } else {
          p.char.root.position.x += (p.predX - p.char.root.position.x) * posSmooth;
          p.char.root.position.z += (p.predZ - p.char.root.position.z) * posSmooth;
          let dRot = p.predRotY - p.char.root.rotation.y;
          while (dRot > Math.PI) dRot -= Math.PI * 2;
          while (dRot < -Math.PI) dRot += Math.PI * 2;
          p.char.root.rotation.y += dRot * rotSmooth;

          if (p.speed > 0.2 && age < 0.8) {
            p.walkPhase += dt * 9.5;
            const swing = Math.sin(p.walkPhase) * 0.55;
            p.char.leftLegPivot.rotation.x = swing;
            p.char.rightLegPivot.rotation.x = -swing;
            p.char.leftArmPivot.rotation.x = -swing * 0.7;
            p.char.rightArmPivot.rotation.x = swing * 0.7;
          } else {
            p.char.leftLegPivot.rotation.x *= 0.8;
            p.char.rightLegPivot.rotation.x *= 0.8;
            p.char.leftArmPivot.rotation.x *= 0.8;
            p.char.rightArmPivot.rotation.x *= 0.8;
          }
          fx = p.char.root.position.x; fz = p.char.root.position.z;
        }

        const dist = Math.hypot(fx - focusX, fz - focusZ);
        if (dist < nearestDist) { nearestDist = dist; sampleGap = p.avgGap; }
      }

      if (nearestDist < Infinity) {
        friendDistEl.textContent = 'ДРУГ: ' + Math.round(nearestDist) + ' М';
        netRateEl.textContent = 'ОБН: ' + Math.round(sampleGap) + ' мс';
      }
    }
  };
})();
