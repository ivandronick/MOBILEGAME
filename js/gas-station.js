// ==========================================
// ЛОКАЦИЯ: ПРОХОДИМАЯ АЗС-98 (МАГАЗИН, ПРИЛАВОК, ПОЛКИ, ПОДСОБКА, КАНИСТРА, ЩИТОК)
// ==========================================
import { player, envLightSources, boxColliders } from './state.js';
import {
  scene,
  makeSignTexture,
  registerEnvLight,
  addCircleCollider,
  localToWorld,
  addRotatedBoxCollider
} from './engine.js';

let stationDoorCollider = null;
let breakerLedMatRef = null;
let stationPowerVisualsRef = null;

export function buildGasStation(sample, worldLocations) {
  const gs = new THREE.Group();
  const gx = sample.x;
  const gz = sample.z;
  const rot = sample.rotY;
  gs.position.set(gx, 0, gz);
  gs.rotation.y = rot;

  worldLocations.pumps.length = 0;

  const apronMat = new THREE.MeshLambertMaterial({ color: 0x303845, flatShading: true });
  const concreteMat = new THREE.MeshLambertMaterial({ color: 0x8994a3, flatShading: true });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xc2ccd6, flatShading: true });
  const wallLowerMat = new THREE.MeshLambertMaterial({ color: 0x4b5c6b, flatShading: true });
  const innerWallMat = new THREE.MeshLambertMaterial({ color: 0x9aa8b5, flatShading: true });
  const floorTileMat = new THREE.MeshLambertMaterial({ color: 0x6c7785, flatShading: true });
  const tealMat = new THREE.MeshLambertMaterial({ color: 0x1a535c, flatShading: true });
  const orangeMat = new THREE.MeshLambertMaterial({ color: 0xe66f28, flatShading: true });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x20252e, flatShading: true });
  const woodCrateMat = new THREE.MeshLambertMaterial({ color: 0x6e492b, flatShading: true });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xe2eefc, flatShading: true });

  // Материалы освещения АЗС (до включения щитка горят тускло, после — ярко)
  const canopyTubeMat = new THREE.MeshBasicMaterial({ color: 0x4a5259 });
  const shopTubeMat = new THREE.MeshBasicMaterial({ color: 0x33414d });
  const pumpScreenMat = new THREE.MeshBasicMaterial({ color: 0x10291c });

  // 1) Асфальтовая площадка
  const mainLot = new THREE.Mesh(new THREE.PlaneGeometry(23.5, 44), apronMat);
  mainLot.rotation.x = -Math.PI / 2;
  mainLot.position.set(16.8, 0.032, 0);
  gs.add(mainLot);

  const laneMarkMat = new THREE.MeshBasicMaterial({ color: 0xd9a74a });
  for (const lz of [-6.5, 0, 6.5]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 0.16), laneMarkMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(13.5, 0.05, lz);
    gs.add(line);
  }

  // 2) Навес над колонками
  const canopyRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 16.0), tealMat);
  canopyRoof.position.set(13.5, 4.45, 0);
  const canopyStripe = new THREE.Mesh(new THREE.BoxGeometry(10.74, 0.22, 16.14), orangeMat);
  canopyStripe.position.set(13.5, 4.30, 0);
  const canopySnow = new THREE.Mesh(new THREE.BoxGeometry(10.7, 0.18, 16.1), snowMat);
  canopySnow.position.set(13.5, 4.82, 0);
  const canopyUnderside = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.08, 15.6), wallMat);
  canopyUnderside.position.set(13.5, 4.16, 0);
  gs.add(canopyRoof, canopyStripe, canopySnow, canopyUnderside);

  for (const lz of [-4.5, 0, 4.5]) {
    const lamp1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), canopyTubeMat);
    lamp1.position.set(11.3, 4.10, lz);
    const lamp2 = lamp1.clone();
    lamp2.position.x = 15.7;
    gs.add(lamp1, lamp2);
  }

  for (const pz of [-6.0, 6.0]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.2, 0.55), tealMat);
    pillar.position.set(13.5, 2.1, pz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.85), concreteMat);
    base.position.set(13.5, 0.175, pz);
    gs.add(pillar, base);
    addRotatedBoxCollider(gx, gz, rot, 13.5, pz, 0.9, 0.9);
  }

  // 3) 2 топливные колонки
  const pumpWhite = new THREE.MeshLambertMaterial({ color: 0xe6ecf2, flatShading: true });
  const pumpBadge = new THREE.MeshBasicMaterial({ color: 0xffa630 });
  const bollardMat = new THREE.MeshLambertMaterial({ color: 0xe6b830, flatShading: true });

  function makeFuelPump(lz, numLabel) {
    const pg = new THREE.Group();
    pg.position.set(13.5, 0, lz);

    const island = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 3.2), concreteMat);
    island.position.y = 0.09;
    pg.add(
