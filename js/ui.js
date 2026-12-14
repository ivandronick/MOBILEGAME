// ==========================================
// ИНТЕРФЕЙС (HUD, ПОДСКАЗКИ, ПЕРЕКЛЮЧЕНИЕ РЕЖИМОВ)
// ==========================================
import { netState, uiState } from './state.js';

export const uiRefs = {
  controlsWalkEl: document.getElementById('controls-walk'),
  controlsCarEl: document.getElementById('controls-car'),
  btnEnterEl: document.getElementById('btn-enter'),
  btnExitEl: document.getElementById('btn-exit'),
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

export function showHint(text, ms = 2600) {
  uiRefs.hintBarEl.textContent = text;
  uiRefs.hintBarEl.style.display = 'block';
  clearTimeout(hintTimeout);
  hintTimeout = setTimeout(() => {
    uiRefs.hintBarEl.style.display = 'none';
  }, ms);
}

export function setControlsMode(mode) {
  if (mode === 'car') {
    uiRefs.controlsWalkEl.style.display = 'none';
    uiRefs.controlsCarEl.style.display = 'flex';
  } else if (mode === 'walk') {
    uiRefs.controlsCarEl.style.display = 'none';
    uiRefs.controlsWalkEl.style.display = 'flex';
  } else {
    uiRefs.controlsWalkEl.style.display = 'none';
    uiRefs.controlsCarEl.style.display = 'none';
  }
}

export function updateEnterButton(bestIdx, car) {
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
  uiRefs.speedEl.textContent = speedText;
  uiRefs.distEl.textContent = distKm.toFixed(2) + ' КМ';
}

export function updateFriendHUD(nearestDist, sampleGap) {
  if (nearestDist < Infinity) {
    uiRefs.friendDistEl.textContent = 'ДРУГ: ' + Math.round(nearestDist) + ' М';
    uiRefs.netRateEl.textContent = 'ОБН: ' + Math.round(sampleGap) + ' мс';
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
  uiRefs.lobbyStatus.textContent = text;
}

export function setNetStatus(text, color) {
  uiRefs.netStatusEl.textContent = text;
  if (color) uiRefs.netStatusEl.style.color = color;
}
