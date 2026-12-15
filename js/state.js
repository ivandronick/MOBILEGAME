// ==========================================
// ГЛОБАЛЬНЫЕ КОНСТАНТЫ И СОСТОЯНИЕ ИГРЫ
// ==========================================

const CABIN_POS = { x: -34.0, z: 11.0 };

export const GAME_CONSTANTS = {
  FOG_COLOR: 0x09101d,
  CELL_SIZE: 18,
  ROAD_HALF_WIDTH: 5.6,
  ROAD_STEP: 2.5,
  ROAD_CELL: 24,
  GAS_STATION_DIST: 1000, // Ровно 1.00 км от старта
  FUEL_OUT_DIST: 900,     // За 100 м до АЗС кончается бензин
  TOPIC_BASE: 'ivandronick/winterdrive98/v7/',

  // Позиция дома в глубине леса, точки пробуждения и лесная тропа до дороги
  CABIN_POS,
  PLAYER_SPAWN_HOST:  { x: CABIN_POS.x + 0.85, z: CABIN_POS.z - 0.65, yaw: 1.15 },
  PLAYER_SPAWN_GUEST: { x: CABIN_POS.x + 1.15, z: CABIN_POS.z + 0.45, yaw: 1.35 },
  CABIN_PATH_WAYPOINTS: [
    { x: -30.2, z: 11.3 },
    { x: -25.8, z: 10.8 },
    { x: -20.8, z:  8.2 },
    { x: -16.2, z:  4.4 },
    { x: -12.0, z:  1.0 },
    { x:  -8.5, z: -0.6 },
    { x:  -5.4, z: -0.8 }
  ],
  PARKING_POCKET: { minX: -11.2, maxX: -4.6, minZ: -11.8, maxZ: 2.8 },
  CAR_LANTERN_POS: { x: -9.6, z: -6.2 },

  FALLEN_TREE_SPECS: [
    { dist: 485, side: 1 },  // 1-е дерево падает справа -> объезд слева
    { dist: 1515, side: -1 } // 2-е дерево падает слева -> объезд справа
  ],
  LAMP_DISTANCES: [
    45, 155, 265, 370, 520, 670, 820, 945,
    1060, 1190, 1340, 1445, 1610, 1760, 1920, 2080, 2210
  ],
  JACKET_COLORS: [0x3b6e8c, 0xa84339, 0x4b7a4f, 0x8f6b32],

  // Одна машина у обочины дороги на выходе с лесной тропы
  CAR_CONFIGS: [
    { name: 'ВИШНЕВАЯ 2107', color: 0x6e1b22, x: -6.35, z: -4.2, rotY: -0.14, isSUV: false }
  ]
};

// Состояние локального игрока
export const player = {
  mode: 'walk', // 'intro' | 'walk' | 'car'
  carIdx: -1,
  x: GAME_CONSTANTS.PLAYER_SPAWN_HOST.x,
  y: 0,
  vy: 0,
  z: GAME_CONSTANTS.PLAYER_SPAWN_HOST.z,
  yaw: GAME_CONSTANTS.PLAYER_SPAWN_HOST.yaw,
  spawnX: GAME_CONSTANTS.PLAYER_SPAWN_HOST.x,
  spawnZ: GAME_CONSTANTS.PLAYER_SPAWN_HOST.z,
  spawnYaw: GAME_CONSTANTS.PLAYER_SPAWN_HOST.yaw,
  pitch: -0.04,
  walkSpeed: 0,
  walkPhase: 0,
  lastRoadIdx: 0,
  visitedGasStation: false,
  inventory: [],
  fuel: 28,
  storyFlags: {
    introDone: false,
    blinkPlayed: false,
    hasGasKeys: false,
    gasKeysOwner: null, // ID игрока, забравшего ключи (строго один владелец на комнату)
    cabinDoorOpen: false,
    fuelOutTriggered: false,
    stationDoorUnlocked: false,
    stationDoorOpen: false,
    hasCanister: false,
    stationPowerOn: false,
    canisterFilled: false,
    carRefueled: false
  }
};

// Состояние камеры и инерции
export const camState = {
  roll: 0,
  pitch: 0,
  latX: 0,
  bobY: 0,
  lookYaw: 0,
  shake: 0,
  driveDist: 0,
  prevSpeed: 0
};

// Состояние ввода
export const input = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  wFwd: false,
  wBack: false,
  wLeft: false,
  wRight: false,
  joyWalkX: 0,
  joyWalkY: 0,
  joySteerX: 0,
  lookTouchId: null
};

// Объекты мира и коллизии
export const cars = [];
export const envLightSources = [];
export const boxColliders = [];
export const fallenClearZones = [];

// Сетевое состояние
export const netState = {
  myId: 'p' + Math.random().toString(36).slice(2, 7),
  remotePlayers: new Map(),
  mqttClient: null,
  currentTopic: null,
  isConnected: false,
  lastSendTime: 0,
  lastBrakeSent: false,
  lastTouchedCarIdx: -1
};

// Вспомогательное состояние интерфейса
export const uiState = {
  nearestFreeCarIdx: -1,
  activeInteractable: null
};
