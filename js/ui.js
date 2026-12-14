// ==========================================
// ИНТЕРФЕЙС (HUD, ТОПЛИВО, ПОДСКАЗКИ, СУБТИТРЫ, РЕЖИМЫ УПРАВЛЕНИЯ)
// ==========================================
import { player, netState, uiState } from './state.js';

export const uiRefs = {
  controlsWalkEl: document.getElementById('controls-walk'),
  controlsCarEl: document.getElementById('controls-car'),
  btnGasEl: document.getElementById('btn-gas'),
  btnInteractEl: document.getElementById('btn-interact'),
  btnEnterEl: document.getElementById('btn-enter'),
  btnExitEl: document.getElementById('btn-exit'),
  crosshairEl: document.getElementById('crosshair'),
  storySubEl: document.getElementById('story-subtitle'),
  fuelDisplayEl: document.getElementById('fuel-display'),
  hudInventoryEl: document.getElementById('hud-inventory'),
  hintBarEl: document.getElementById('hint-bar'),
  speedEl: document.getElementById('speed-display'),
  distEl: document.getElementById('dist-display'),
  lobbyEl: document.getElementById('lobby'),
  lobbyStatus: document.getElementById('lobby-status'),
  serverSelect: document.getElementById('server-select'),
  netStatusEl: document.getElementById('net-status'),
  roomDisplayEl: document.getElementById('room-display'),
  netRateEl: document.getElementById('net-rate'),
  friendDistEl: document.getElementById('friend-dist'),
  btnTp: document.getElementById('btn-tp')
};

let hintTimeout = null;
let subtitleTimeout = null;

export function showHint(text, ms = 2600) {
  if (!uiRefs.hintBarEl) return;
  uiRefs.hintBarEl.textContent = text;
  uiRefs.hintBarEl.style.display = 'block';
  clearTimeout(hintTimeout);
  hintTimeout = setTimeout(() => {
    uiRefs.hintBarEl.style.display = 'none';
  }, ms);
}

export function showStorySubtitle(text, ms = 5500) {
  if (!uiRefs.storySubEl) return;
  uiRefs.storySubEl.textContent = text;
  uiRefs.storySubEl.style.display = 'block';
  clearTimeout(subtitleTimeout);
  subtitleTimeout = setTimeout(() => {
    uiRefs.storySubEl.style.display = 'none';
  }, ms);
}

export function setControlsMode(mode) {
  if (mode === 'car') {
    if (uiRefs.controlsWalkEl) uiRefs.controlsWalkEl.style.display = 'none';
    if (uiRefs.controlsCarEl) uiRefs.controlsCarEl.style.display = 'flex';
    if (uiRefs.crosshairEl) uiRefs.crosshairEl.style.display = 'none';
    if (uiRefs.fuelDisplayEl) uiRefs.fuelDisplayEl.style.display = 'block';
    updateFuelHUD();
  } else if (mode === 'walk') {
    if (uiRefs.controlsCarEl) uiRefs.controlsCarEl.style.display = 'none';
    if (uiRefs.controlsWalkEl) uiRefs.controlsWalkEl.style.display = 'flex';
    if (uiRefs.crosshairEl) uiRefs.crosshairEl.style.display = 'block';
    if (uiRefs.fuelDisplayEl) uiRefs.fuelDisplayEl.style.display = 'none';
  } else {
    if (uiRefs.controlsWalkEl) uiRefs.controlsWalkEl.style.display = 'none';
    if (uiRefs.controlsCarEl) uiRefs.controlsCarEl.style.display = 'none';
    if (uiRefs.crosshairEl) uiRefs.crosshairEl.style.display = 'none';
    if (uiRefs.fuelDisplayEl) uiRefs.fuelDisplayEl.style.display = 'none';
  }
}

export function updateFuelHUD() {
  const pct = Math.max(0, Math.round(player.fuel));
  if (uiRefs.fuelDisplayEl) {
    if (pct > 0) {
      uiRefs.fuelDisplayEl.textContent = 'БАК: ' + pct + '%';
      uiRefs.fuelDisplayEl.style.color = pct <= 10 ? '#ffb74d' : '#79e6a8';
    } else {
      uiRefs.fuelDisplayEl.textContent = 'БАК: 0% (ПУСТО)';
      uiRefs.fuelDisplayEl.style.color = '#ff5c5c';
    }
  }

  if (uiRefs.btnGasEl) {
    if (pct <= 0) {
      uiRefs.btnGasEl.classList.remove('active');
      uiRefs.btnGasEl.classList.add('empty-fuel');
    } else {
      uiRefs.btnGasEl.classList.remove('empty-fuel');
    }
  }
}

export function updateInteractButton(item) {
  if (!uiRefs.btnInteractEl) return;
  if (item) {
    uiRefs.btnInteractEl.textContent = item.label;
    uiRefs.btnInteractEl.style.display = 'flex';
    if (uiRefs.crosshairEl) uiRefs.crosshairEl.classList.add('target');
  } else {
    uiRefs.btnInteractEl.style.display = 'none';
    if (uiRefs.crosshairEl) uiRefs.crosshairEl.classList.remove('target');
  }
}

export function updateInventoryHUD() {
  if (!uiRefs.hudInventoryEl) return;
  if (player.inventory.length > 0) {
    uiRefs.hudInventoryEl.textContent = 'ПРЕДМЕТ: ' + player.inventory.join(', ');
    uiRefs.hudInventoryEl.style.display = 'block';
  } else {
    uiRefs.hudInventoryEl.style.display = 'none';
  }
}

export function updateEnterButton(bestIdx, car) {
  if (!uiRefs.btnEnterEl) return;
  if (bestIdx >= 0 && car) {
    uiRefs.btnEnterEl.style.display = 'flex';
    if (car.driverId && car.driverId !== netState.myId) {
      uiState.nearestFreeCarIdx = -1;
      uiRefs.btnEnterEl.textContent = 'ЗАНЯТО';
      uiRefs.btnEnterEl.classList.add('disabled');
    } else {
      uiState.nearestFreeCarIdx = bestIdx;
      uiRefs.btnEnterEl.textContent = 'СЕСТЬ (' + car.name.split(' ')[0] + ')';
      uiRefs.btnEnterEl.classList.remove('disabled');
    }
  } else {
    uiState.nearestFreeCarIdx = -1;
    uiRefs.btnEnterEl.style.display = 'none';
  }
}

export function updateHUD(speedText, distKm) {
  if (uiRefs.speedEl) uiRefs.speedEl.textContent = speedText;
  if (uiRefs.distEl) uiRefs.distEl.textContent = distKm.toFixed(2) + ' КМ';
}

export function updateFriendHUD(nearestDist, sampleGap) {
  if (nearestDist < Infinity) {
    if (uiRefs.friendDistEl) uiRefs.friendDistEl.textContent = 'ДРУГ: ' + Math.round(nearestDist) + ' М';
    if (uiRefs.netRateEl) uiRefs.netRateEl.textContent = 'ОБН: ' + Math.round(sampleGap) + ' мс';
  }
}

export function updateOnlineHUD() {
  const count = netState.remotePlayers.size;
  if (!netState.isConnected) return;
  if (count > 0) {
    uiRefs.netStatusEl.textContent = 'ОНЛАЙН (' + (count + 1) + ')';
    uiRefs.netStatusEl.style.color = '#66ff99';
    uiRefs.btnTp.style.display = 'inline-block';
    uiRefs.friendDistEl.style.display = 'block';
    uiRefs.netRateEl.style.display = 'block';
  } else {
    uiRefs.netStatusEl.textContent = 'ЖДЕМ ДРУГА';
    uiRefs.netStatusEl.style.color = '#ffd166';
    uiRefs.btnTp.style.display = 'none';
    uiRefs.friendDistEl.style.display = 'none';
    uiRefs.netRateEl.style.display = 'none';
  }
}

export function setLobbyStatus(text) {
  if (uiRefs.lobbyStatus) uiRefs.lobbyStatus.textContent = text;
}

export function setNetStatus(text, color) {
  if (!uiRefs.netStatusEl) return;
  uiRefs.netStatusEl.textContent = text;
  if (color) uiRefs.netStatusEl.style.color = color;
}
