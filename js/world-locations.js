// ==========================================
// СБОРЩИК ЛОКАЦИЙ МИРА (ФАСАД МОДУЛЕЙ)
// ==========================================
import { GAME_CONSTANTS } from './state.js';
import { gasSample } from './road.js';
import { worldLocations } from './world-state.js';
import { buildMountainRidgeAndCliff } from './location-ridge.js';
import { buildLogCabin, setCabinDoorOpen } from './location-cabin.js';
import { buildGasStation, setStationDoorOpen, setGasStationPowerOn } from './location-gas-station.js';
import { buildFallenTree, buildStreetLamps } from './location-road-props.js';

export {
  worldLocations,
  setCabinDoorOpen,
  setStationDoorOpen,
  setGasStationPowerOn
};

export function initWorldLocations() {
  buildMountainRidgeAndCliff();
  buildLogCabin(GAME_CONSTANTS.CABIN_POS.x, GAME_CONSTANTS.CABIN_POS.z);
  buildGasStation(gasSample);
  GAME_CONSTANTS.FALLEN_TREE_SPECS.forEach(buildFallenTree);
  buildStreetLamps();
}
