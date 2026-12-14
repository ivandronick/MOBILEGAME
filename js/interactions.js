// ==========================================
// СИСТЕМА ВЗАИМОДЕЙСТВИЯ: ДОМ (КЛЮЧИ НА ОДНОГО ИГРОКА, ДВЕРЬ) И АЗС (ДВЕРЬ ПО КЛЮЧУ, КАНИСТРА, ЩИТОК)
// ==========================================
import { player, netState, uiState } from './state.js';
import {
  worldLocations,
  setCabinDoorOpen,
  setStationDoorOpen,
  setGasStationPowerOn
} from './world-locations.js';
import {
  updateInteractButton,
  updateInventoryHUD,
  showHint,
  showStorySubtitle
} from './ui.js';
import {
  feedbackPickupKeys,
  feedbackPickupCanister,
  feedbackDoorCreak,
  feedbackKeyUnlock,
  feedbackBreakerSwitch
} from './feedback.js';
import { sendKeysClaim, sendStationDoorSync } from './network.js';

function getInteractables() {
  const list = [];
  const cab = worldLocations.cabin;
  const gs = worldLocations.gasStation;

  // --- НАЧАЛЬНЫЙ ДОМ ---
  if (cab) {
    // 1) Ключи от АЗС на столе (забрать может только один игрок на комнату)
    if (!player.storyFlags.hasGasKeys && !player.storyFlags.gasKeysOwner && worldLocations.gasKeysMesh && worldLocations.gasKeysMesh.visible) {
      list.push({
        id: 'gas-keys',
        x: cab.keysWorldX,
        z: cab.keysWorldZ,
        radius: 2.35,
        minDot: 0.25,
        label: 'ВЗЯТЬ КЛЮЧИ ОТ АЗС',
        action: () => {
          // Защита на случай, если ключи уже забрали по сети в этот момент
          if (player.storyFlags.gasKeysOwner) return;

          player.storyFlags.gasKeysOwner = netState.myId;
          player.storyFlags.hasGasKeys = true;
          if (!player.inventory.includes('КЛЮЧИ ОТ АЗС')) {
            player.inventory.push('КЛЮЧИ ОТ АЗС');
          }
          if (worldLocations.gasKeysMesh) {
            worldLocations.gasKeysMesh.visible = false;
          }
          feedbackPickupKeys();
          updateInventoryHUD();
          sendKeysClaim(netState.myId);
          showHint('ПОДОБРАНО: КЛЮЧИ ОТ АЗС', 2800);
        }
      });
    }

    // 2) Входная дверь дома
    list.push({
      id: 'cabin-door',
      x: cab.doorWorldX,
      z: cab.doorWorldZ,
      radius: 2.35,
      minDot: 0.2,
      label: player.storyFlags.cabinDoorOpen ? 'ЗАКРЫТЬ ДВЕРЬ' : 'ОТКРЫТЬ ДВЕРЬ',
      action: () => {
        const nextOpen = !player.storyFlags.cabinDoorOpen;
        setCabinDoorOpen(nextOpen);
        feedbackDoorCreak(nextOpen);

        if (nextOpen && !player.storyFlags.hasGasKeys && !player.storyFlags.gasKeysOwner) {
          showStorySubtitle('Не забыть бы ключи от АЗС со стола...', 3400);
        }
      }
    });
  }

  // --- ЗАПРАВКА АЗС-98 ---
  if (gs) {
    // 3) Входная дверь магазина АЗС (открывается ключами из дома)
    let stationDoorLabel = 'ОТКРЫТЬ ДВЕРЬ АЗС';
    if (!player.storyFlags.stationDoorUnlocked) {
      stationDoorLabel = player.storyFlags.hasGasKeys
        ? 'ОТКРЫТЬ КЛЮЧОМ ОТ АЗС'
        : 'ДВЕРЬ ЗАПЕРТА (НУЖЕН КЛЮЧ)';
    } else if (player.storyFlags.stationDoorOpen) {
      stationDoorLabel = 'ЗАКРЫТЬ ДВЕРЬ АЗС';
    }

    list.push({
      id: 'station-door',
      x: gs.doorWorldX,
      z: gs.doorWorldZ,
      radius: 2.6,
      minDot: 0.2,
      label: stationDoorLabel,
      action: () => {
        if (!player.storyFlags.stationDoorUnlocked) {
          if (!player.storyFlags.hasGasKeys) {
            feedbackDoorCreak(false);
            if (player.storyFlags.gasKeysOwner && player.storyFlags.gasKeysOwner !== netState.myId) {
              showStorySubtitle('Заперто. Ключи от АЗС у друга — пусть откроет дверь.', 3800);
            } else {
              showStorySubtitle('Заперто. Ключи от АЗС остались дома на столе...', 3800);
            }
            return;
          }
          player.storyFlags.stationDoorUnlocked = true;
          feedbackKeyUnlock();
          setStationDoorOpen(true);
          sendStationDoorSync(true, true);
          showHint('ДВЕРЬ АЗС ОТКРЫТА КЛЮЧОМ', 2600);
          return;
        }

        const nextOpen = !player.storyFlags.stationDoorOpen;
        setStationDoorOpen(nextOpen);
        sendStationDoorSync(true, nextOpen);
        feedbackDoorCreak(nextOpen);
      }
    });

    // 4) Канистра в подсобке АЗС
    if (!player.storyFlags.hasCanister && worldLocations.canisterMesh) {
      list.push({
        id: 'station-canister',
        x: gs.canisterWorldX,
        z: gs.canisterWorldZ,
        radius: 2.35,
        minDot: 0.2,
        label: 'ВЗЯТЬ КАНИСТРУ',
        action: () => {
          player.storyFlags.hasCanister = true;
          if (!player.inventory.includes('КАНИСТРА')) {
            player.inventory.push('КАНИСТРА');
          }
          if (worldLocations.canisterMesh) {
            worldLocations.canisterMesh.visible = false;
          }
          feedbackPickupCanister();
          updateInventoryHUD();
          showHint('ПОДОБРАНО: КАНИСТРА', 2800);
        }
      });
    }

    // 5) Электрощиток в подсобке АЗС
    if (!player.storyFlags.stationPowerOn) {
      list.push({
        id: 'station-breaker',
        x: gs.breakerWorldX,
        z: gs.breakerWorldZ,
        radius: 2.35,
        minDot: 0.2,
        label: 'ВКЛЮЧИТЬ ЩИТОК',
        action: () => {
          setGasStationPowerOn(true);
          feedbackBreakerSwitch();
          showHint('ЩИТОК ВКЛЮЧЕН • ПИТАНИЕ ПОДАНО', 3200);
        }
      });
    }
  }

  return list;
}

export function updateInteractions() {
  if (player.mode !== 'walk') {
    uiState.activeInteractable = null;
    updateInteractButton(null);
    return;
  }

  const gs = worldLocations.gasStation;
  if (gs && !gs.insidePromptShown) {
    const distToShopCenter = Math.hypot(player.x - gs.interiorCenterX, player.z - gs.interiorCenterZ);
    if (distToShopCenter < 3.6) {
      gs.insidePromptShown = true;
      showStorySubtitle('В подсобке есть канистра и щиток, его нужно включить.', 6000);
    }
  }

  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const items = getInteractables();

  let bestItem = null;
  let bestScore = -Infinity;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const dx = item.x - player.x;
    const dz = item.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > item.radius) continue;

    const invD = dist > 0.001 ? 1 / dist : 1;
    const dot = (dx * invD) * fwdX + (dz * invD) * fwdZ;
    if (dot < item.minDot) continue;

    const score = dot * 2.5 - dist * 0.4;
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }

  uiState.activeInteractable = bestItem;
  updateInteractButton(bestItem);
}

export function triggerCurrentInteraction() {
  if (player.mode !== 'walk' || !uiState.activeInteractable) return false;
  uiState.activeInteractable.action();
  updateInteractions();
  return true;
}
