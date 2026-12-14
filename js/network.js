// ==========================================
// ОНЛАЙН-МУЛЬТИПЛЕЕР, КНОПКИ ЛОББИ И СИНХРОНИЗАЦИЯ КЛЮЧЕЙ / ДВЕРИ АЗС
// ==========================================
import { GAME_CONSTANTS, player, cars, netState } from './state.js';
import { scene } from './engine.js';
import { createCharacterMesh, updateCarLightsVisual } from './vehicles.js';
import {
  uiRefs,
  showHint,
  updateInventoryHUD,
  updateOnlineHUD,
  setLobbyStatus,
  setNetStatus
} from './ui.js';
import { startRadioIntro } from './radio-intro.js';
import { unlockFeedback } from './feedback.js';
import { worldLocations, setStationDoorOpen } from './world-locations.js';

const decoder = new TextDecoder();

export function sendMyState(isTeleport = false) {
  if (!netState.mqttClient || !netState.isConnected || !netState.currentTopic) return;
  let payload = '';
  if (player.mode === 'car' && player.carIdx >= 0) {
    const c = cars[player.carIdx];
    netState.lastTouchedCarIdx = player.carIdx;
    payload = [
      'P', netState.myId, 1, player.carIdx,
      c.x.toFixed(2), c.z.toFixed(2), c.rotY.toFixed(3),
      c.speed.toFixed(2), c.angVel.toFixed(3),
      c.braking ? 1 : 0, isTeleport ? 1 : 0
    ].join('|');
    netState.lastBrakeSent = c.braking;
  } else {
    payload = [
      'P', netState.myId, 0, -1,
      player.x.toFixed(2), player.z.toFixed(2), player.yaw.toFixed(3),
      player.walkSpeed.toFixed(2), '0', '0', isTeleport ? 1 : 0
    ].join('|');
  }
  netState.mqttClient.publish(netState.currentTopic, payload, { qos: 0 });
}

export function sendCarPark(carIdx) {
  if (!netState.mqttClient || !netState.isConnected || !netState.currentTopic) return;
  const c = cars[carIdx];
  if (!c) return;
  const payload = [
    'C', netState.myId, carIdx,
    c.x.toFixed(2), c.z.toFixed(2), c.rotY.toFixed(3)
  ].join('|');
  netState.mqttClient.publish(netState.currentTopic, payload, { qos: 0 });
}

// Синхронизация подбора ключей от АЗС (гарантирует одного владельца в комнате)
export function sendKeysClaim(ownerId) {
  if (!netState.mqttClient || !netState.isConnected || !netState.currentTopic || !ownerId) return;
  const payload = ['K', netState.myId, ownerId].join('|');
  netState.mqttClient.publish(netState.currentTopic, payload, { qos: 1 });
}

// Синхронизация открытия двери АЗС, чтобы второй игрок тоже мог зайти внутрь
export function sendStationDoorSync(unlocked, isOpen) {
  if (!netState.mqttClient || !netState.isConnected || !netState.currentTopic) return;
  const payload = ['D', netState.myId, 'station', unlocked ? 1 : 0, isOpen ? 1 : 0].join('|');
  netState.mqttClient.publish(netState.currentTopic, payload, { qos: 1 });
}

export function connectToRoom(code, isHost) {
  if (typeof mqtt === 'undefined') {
    setLobbyStatus('Ошибка: не загрузилась библиотека сети. Обнови страницу.');
    return;
  }
  if (netState.mqttClient) {
    try { netState.mqttClient.end(true); } catch (_) {}
  }
  for (const p of netState.remotePlayers.values()) scene.remove(p.char.root);
  netState.remotePlayers.clear();

  // Сброс владения ключами перед входом в новую комнату
  player.storyFlags.gasKeysOwner = null;
  player.storyFlags.hasGasKeys = false;
  const keyInvIdx = player.inventory.indexOf('КЛЮЧИ ОТ АЗС');
  if (keyInvIdx !== -1) player.inventory.splice(keyInvIdx, 1);
  if (worldLocations.gasKeysMesh) worldLocations.gasKeysMesh.visible = true;
  updateInventoryHUD();

  const sp = isHost ? GAME_CONSTANTS.PLAYER_SPAWN_HOST : GAME_CONSTANTS.PLAYER_SPAWN_GUEST;
  player.spawnX = sp.x;
  player.spawnZ = sp.z;
  player.spawnYaw = sp.yaw;
  player.x = sp.x;
  player.z = sp.z;
  player.yaw = sp.yaw;

  const brokerUrl = uiRefs.serverSelect.value;
  netState.currentTopic = GAME_CONSTANTS.TOPIC_BASE + code;
  setLobbyStatus('Подключаемся к серверу...');

  const failedTimer = setTimeout(() => {
    if (!netState.isConnected) {
      setLobbyStatus('Долго нет ответа. Выберите другой сервер из списка!');
    }
  }, 7000);

  netState.mqttClient = mqtt.connect(brokerUrl, {
    clientId: 'wd98_' + netState.myId + '_' + Date.now().toString(36),
    clean: true,
    connectTimeout: 8000,
    reconnectPeriod: 2000,
    keepalive: 25
  });

  netState.mqttClient.on('connect', () => {
    clearTimeout(failedTimer);
    netState.isConnected = true;
    netState.mqttClient.subscribe(netState.currentTopic, { qos: 0 }, (err) => {
      if (err) {
        setLobbyStatus('Ошибка входа в комнату');
        return;
      }
      uiRefs.roomDisplayEl.textContent = 'КОД: ' + code;
      uiRefs.lobbyEl.style.display = 'none';
      updateOnlineHUD();
      sendMyState(true);
      startRadioIntro();
    });
  });

  netState.mqttClient.on('message', (_topic, message) => {
    const text = typeof message === 'string' ? message : decoder.decode(message);
    const parts = text.split('|');
    const type = parts[0];
    const id = parts[1];
    if (!id || id === netState.myId) return;

    // 1) Событие: кто-то забрал ключи от АЗС
    if (type === 'K' && parts.length >= 3) {
      const ownerId = parts[2];
      if (!ownerId) return;

      if (player.storyFlags.gasKeysOwner === null) {
        player.storyFlags.gasKeysOwner = ownerId;
        player.storyFlags.hasGasKeys = false;
        if (worldLocations.gasKeysMesh) worldLocations.gasKeysMesh.visible = false;
        showHint('ДРУГ ЗАБРАЛ КЛЮЧИ ОТ АЗС', 2800);
      } else if (player.storyFlags.gasKeysOwner === netState.myId && ownerId !== netState.myId) {
        // Одновременный подбор: детерминированный арбитраж по ID оставляет ключи строго одному игроку
        if (ownerId < netState.myId) {
          player.storyFlags.gasKeysOwner = ownerId;
          player.storyFlags.hasGasKeys = false;
          const idx = player.inventory.indexOf('КЛЮЧИ ОТ АЗС');
          if (idx !== -1) player.inventory.splice(idx, 1);
          if (worldLocations.gasKeysMesh) worldLocations.gasKeysMesh.visible = false;
          updateInventoryHUD();
          showHint('ДРУГ УСПЕЛ ЗАБРАТЬ КЛЮЧИ ПЕРВЫМ', 2800);
        } else {
          sendKeysClaim(netState.myId);
        }
      } else if (ownerId !== netState.myId) {
        player.storyFlags.gasKeysOwner = ownerId;
        if (worldLocations.gasKeysMesh) worldLocations.gasKeysMesh.visible = false;
      }
      return;
    }

    // 2) Событие: открытие/разблокировка двери АЗС
    if (type === 'D' && parts.length >= 5 && parts[2] === 'station') {
      const unlocked = parts[3] === '1';
      const isOpen = parts[4] === '1';
      if (unlocked && !player.storyFlags.stationDoorUnlocked) {
        player.storyFlags.stationDoorUnlocked = true;
        showHint('ДРУГ ОТКРЫЛ ДВЕРЬ АЗС КЛЮЧОМ', 2600);
      }
      if (player.storyFlags.stationDoorOpen !== isOpen) {
        setStationDoorOpen(isOpen);
      }
      return;
    }

    // 3) Событие: парковка машины
    if (type === 'C' && parts.length >= 6) {
      const cIdx = parseInt(parts[2], 10);
      const cx = parseFloat(parts[3]);
      const cz = parseFloat(parts[4]);
      const cr = parseFloat(parts[5]);
      const c = cars[cIdx];
      if (c && c.driverId !== netState.myId && !Number.isNaN(cx)) {
        if (c.driverId === id) c.driverId = null;
        c.x = c.predX = cx;
        c.z = c.predZ = cz;
        c.rotY = c.predRotY = cr;
        c.speed = 0;
        c.angVel = 0;
        c.braking = false;
        c.mesh.position.set(cx, 0, cz);
        c.mesh.rotation.y = cr;
        updateCarLightsVisual(c);
      }
      return;
    }

    if (type !== 'P' || parts.length < 10) return;
    const mode = parts[2] === '1' ? 'car' : 'walk';
    const cIdx = parseInt(parts[3], 10);
    const x = parseFloat(parts[4]);
    const z = parseFloat(parts[5]);
    const rot = parseFloat(parts[6]);
    const spd = parseFloat(parts[7]);
    const ang = parseFloat(parts[8]);
    const brk = parts[9] === '1';
    const tp = parts[10] === '1';
    if (Number.isNaN(x) || Number.isNaN(z) || Number.isNaN(rot)) return;

    const now = performance.now();
    let p = netState.remotePlayers.get(id);
    const isNew = !p;

    if (!p) {
      const color = GAME_CONSTANTS.JACKET_COLORS[netState.remotePlayers.size % GAME_CONSTANTS.JACKET_COLORS.length];
      const ch = createCharacterMesh(color);
      ch.root.position.set(x, 0, z);
      ch.root.rotation.y = rot;
      scene.add(ch.root);
      p = {
        char: ch,
        mode,
        carIdx: -1,
        predX: x,
        predZ: z,
        predRotY: rot,
        speed: spd,
        walkPhase: 0,
        lastSeen: now,
        avgGap: 100
      };
      netState.remotePlayers.set(id, p);
      updateOnlineHUD();

      // Синхронизируем состояние мира для нового/подключившегося позже игрока
      if (netState.lastTouchedCarIdx >= 0 && cars[netState.lastTouchedCarIdx] && cars[netState.lastTouchedCarIdx].driverId === null) {
        sendCarPark(netState.lastTouchedCarIdx);
      }
      if (player.storyFlags.gasKeysOwner) {
        sendKeysClaim(player.storyFlags.gasKeysOwner);
      }
      if (player.storyFlags.stationDoorUnlocked) {
        sendStationDoorSync(true, player.storyFlags.stationDoorOpen);
      }
    } else {
      const gap = now - p.lastSeen;
      if (gap > 10 && gap < 3000) p.avgGap = p.avgGap * 0.75 + gap * 0.25;
      p.lastSeen = now;
    }

    if (p.carIdx >= 0 && (mode !== 'car' || p.carIdx !== cIdx)) {
      const oldCar = cars[p.carIdx];
      if (oldCar && oldCar.driverId === id) {
        oldCar.driverId = null;
        oldCar.speed = 0;
        oldCar.angVel = 0;
        oldCar.braking = false;
        updateCarLightsVisual(oldCar);
      }
      p.carIdx = -1;
    }

    p.mode = mode;

    if (mode === 'car' && cIdx >= 0 && cIdx < cars.length) {
      p.char.root.visible = false;
      const car = cars[cIdx];
      if (car.driverId !== netState.myId) {
        car.driverId = id;
        p.carIdx = cIdx;
        car.predX = x;
        car.predZ = z;
        car.predRotY = rot;
        car.speed = spd;
        car.angVel = ang;
        car.braking = brk;
        const jumpDist = Math.hypot(x - car.x, z - car.z);
        if (isNew || tp || jumpDist > 35) {
          car.x = x;
          car.z = z;
          car.rotY = rot;
          car.mesh.position.set(x, 0, z);
          car.mesh.rotation.y = rot;
        }
        updateCarLightsVisual(car);
      }
    } else {
      p.char.root.visible = true;
      p.predX = x;
      p.predZ = z;
      p.predRotY = rot;
      p.speed = spd;
      const jumpDist = Math.hypot(x - p.char.root.position.x, z - p.char.root.position.z);
      if (isNew || tp || jumpDist > 25) {
        p.char.root.position.set(x, 0, z);
        p.char.root.rotation.y = rot;
      }
    }
  });

  netState.mqttClient.on('reconnect', () => {
    setNetStatus('ПЕРЕПОДКЛЮЧЕНИЕ...', '#ffd166');
  });
  netState.mqttClient.on('offline', () => {
    netState.isConnected = false;
    setNetStatus('НЕТ СЕТИ...', '#ff6b6b');
  });
  netState.mqttClient.on('error', () => {
    setLobbyStatus('Ошибка сервера. Попробуйте другой сервер!');
  });
}

export function initNetwork() {
  const btnHost = document.getElementById('btn-host');
  const btnJoin = document.getElementById('btn-join');
  const btnSolo = document.getElementById('btn-solo');

  if (btnHost) {
    btnHost.addEventListener('click', () => {
      unlockFeedback();
      const code = String(Math.floor(1000 + Math.random() * 9000));
      connectToRoom(code, true);
    });
  }

  if (btnJoin) {
    btnJoin.addEventListener('click', () => {
      unlockFeedback();
      const code = document.getElementById('room-input').value.trim();
      if (!/^\d{4}$/.test(code)) {
        setLobbyStatus('Введи ровно 4 цифры кода');
        return;
      }
      connectToRoom(code, false);
    });
  }

  if (btnSolo) {
    btnSolo.addEventListener('click', () => {
      unlockFeedback();
      const sp = GAME_CONSTANTS.PLAYER_SPAWN_HOST;
      player.spawnX = sp.x;
      player.spawnZ = sp.z;
      player.spawnYaw = sp.yaw;
      player.x = sp.x;
      player.z = sp.z;
      player.yaw = sp.yaw;

      if (uiRefs.lobbyEl) {
        uiRefs.lobbyEl.style.display = 'none';
      }
      setNetStatus('СОЛО');
      startRadioIntro();
    });
  }

  if (uiRefs.btnTp) {
    uiRefs.btnTp.onclick = () => {
      const first = netState.remotePlayers.values().next().value;
      if (!first) return;
      let tx, tz, trot;
      if (first.mode === 'car' && first.carIdx >= 0 && cars[first.carIdx]) {
        const fc = cars[first.carIdx];
        tx = fc.x;
        tz = fc.z;
        trot = fc.rotY;
      } else {
        tx = first.char.root.position.x;
        tz = first.char.root.position.z;
        trot = first.char.root.rotation.y;
      }

      if (player.mode === 'car' && player.carIdx >= 0) {
        const c = cars[player.carIdx];
        c.x = tx + Math.sin(trot) * 7.5;
        c.z = tz + Math.cos(trot) * 7.5;
        c.rotY = trot;
        c.speed = 0;
        c.angVel = 0;
        c.mesh.position.set(c.x, 0, c.z);
        c.mesh.rotation.y = c.rotY;
      } else {
        player.x = tx + 2.2;
        player.z = tz + 2.2;
        player.yaw = trot;
      }
      sendMyState(true);
      netState.lastSendTime = performance.now();
    };
  }
}
