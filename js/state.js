// ==========================================
// ГЛОБАЛЬНЫЕ КОНСТАНТЫ И СОСТОЯНИЕ ИГРЫ
// ==========================================

export const GAME_CONSTANTS = {
  FOG_COLOR: 0x09101d,
  CELL_SIZE: 18,
  ROAD_HALF_WIDTH: 5.6,
  ROAD_STEP: 2.5,
  ROAD_CELL: 24,
  GAS_STATION_DIST: 1000, // Ровно 1.00 км от старта
  FUEL_OUT_DIST: 900,     // За 100 м до АЗС кончается бензин
  TOPIC_BASE: 'ivandronick/winterdrive98/v6/',
  CABIN_POS: { x: -44.0, z: 14.0 },
  PLAYER_SPAWN_OFFSETS: {
    host:   { x: 0.85, z: -0.65 },
    client: { x: 1.65, z: -0.65 }
  },
  FALLEN_TREE_SPECS: [
    { dist: 485, side: 1 },  // 1-е дерево падает справа -> объезд слева
    { dist: 1515, side: -1 } // 2-е дерево падает слева -> объезд справа
  ],
  LAMP_DISTANCES: [
    45, 155, 265, 370, 520, 670, 820, 945,
    1060, 1190, 1340, 1445, 1610, 1760, 1920, 2080, 2210
  ],
  JACKET_COLORS: [0x3b6e8c, 0xa84339, 0x4b7a4f, 0x8f6b32],
  // Одна общая машина на придорожном кармане у выхода лесной тропы
  CAR_CONFIGS: [
    { name: 'ВИШНЕВАЯ 2107', color: 0x6e1b22, x: -7.8, z: -6.0, rotY: -0.22, isSUV: false }
  ]
};

const DEFAULT_SPAWN_X = GAME_CONSTANTS.CABIN_POS.x + GAME_CONSTANTS.PLAYER_SPAWN_OFFSETS.host.x;
const DEFAULT_SPAWN_Z = GAME_CONSTANTS.CABIN_POS.z + GAME_CONSTANTS.PLAYER_SPAWN_OFFSETS.host.z;

// Состояние локального игрока
export const player = {
  mode: 'walk', // 'intro' | 'walk' | 'car'
  carIdx: -1,
  x: DEFAULT_SPAWN_X,
  z: DEFAULT_SPAWN_Z,
  spawnX: DEFAULT_SPAWN_X,
  spawnZ: DEFAULT_SPAWN_Z,
  yaw: 1.15,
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
