// ==========================================
// СИСТЕМА ВЗАИМОДЕЙСТВИЯ С ПРЕДМЕТАМИ, КЛЮЧАМИ И ДВЕРЯМИ
// ==========================================
import { player, uiState } from './state.js';
import { worldLocations, setCabinDoorOpen } from './world-locations.js';
import {
  updateInteractButton,
  updateInventoryHUD,
  showHint,
  showStorySubtitle
} from './ui.js';
import { feedbackPickupKeys, feedbackDoorCreak } from './feedback.js';

function getInteractables() {
  const list = [];
  const cab = worldLocations.cabin;
  if (!cab) return list;

  // 1) Ключи от АЗС на столе в доме
  if (!player.storyFlags.hasGasKeys && worldLocations.gasKeysMesh) {
    list.push({
      id: 'gas-keys',
      x: cab.keysWorldX,
      z: cab.keysWorldZ,
      radius: 2.35,
      minDot: 0.25,
      label: 'ВЗЯТЬ КЛЮЧИ ОТ АЗС',
      action: () => {
        player.storyFlags.hasGasKeys = true;
        if (!player.inventory.includes('КЛЮЧИ ОТ АЗС')) {
          player.inventory.push('КЛЮЧИ ОТ АЗС');
        }
        if (worldLocations.gasKeysMesh) {
          worldLocations.gasKeysMesh.visible = false;
        }
        feedbackPickupKeys();
        updateInventoryHUD();
        showHint('ПОДОБРАНО: КЛЮЧИ ОТ АЗС', 2800);
      }
    });
  }

  // 2) Входная дверь дома (можно открыть и выйти)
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

      if (nextOpen && !player.storyFlags.hasGasKeys) {
        showStorySubtitle('Не забыть бы ключи от АЗС со стола...', 3200);
      }
    }
  });

  return list;
}

export function updateInteractions() {
  if (player.mode !== 'walk') {
    uiState.activeInteractable = null;
    updateInteractButton(null);
    return;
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

    // Приоритет тому, на что игрок смотрит прямо и ближе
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
