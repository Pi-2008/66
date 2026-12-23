import type * as THREE from 'three';

export type GamePhase =
  | 'menu'
  | 'flying'
  | 'landing'
  | 'walking'
  | 'takeoff'
  | 'results';

export interface BoxObstacle {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  type: 'building' | 'house';
}

export interface StormCloudData {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  basePosition: THREE.Vector3;
  radiusX: number;
  radiusY: number;
  radiusZ: number;
  driftSpeed: number;
  driftRange: number;
  driftPhase: number;
  driftAxis: 'x' | 'z';
  lightMat: THREE.MeshStandardMaterial[];
  flashIntensity: number;
  cooldown: number;
}

export interface HighRiseData {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  box: BoxObstacle;
}

export interface HouseData {
  id: string;
  index: number;
  position: THREE.Vector3; // house center ground pos
  rotationY: number;
  deliveryPoint: THREE.Vector3; // in front of front door
  backBellPoint: THREE.Vector3; // behind the house for distraction bell
  bellMesh: THREE.Group | null;
  bellRingTimer: number;
  box: BoxObstacle;
  delivered: boolean;
  porchLight: THREE.PointLight | null;
  festiveBulbsMat: THREE.MeshStandardMaterial[];
  welcomeMatMat: THREE.MeshStandardMaterial;
  giftMesh: THREE.Group | null;
  giftAnimProgress: number;
  doorPos: THREE.Vector3;
}

export interface PedestrianData {
  id: number;
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  lanternMat: THREE.MeshStandardMaterial;
  waypoints: THREE.Vector3[];
  currentWaypoint: number;
  speed: number;
  walkPhase: number;
  heading: number;
  alertCooldown: number;
  alertTimer: number;
  pausedTimer: number;
  viewRange: number;
  viewHalfAngle: number;
  investigateTarget: THREE.Vector3 | null;
  investigateTimer: number;
}

export interface RedZoneData {
  x: number;
  z: number;
  radius: number;
  targetX: number;
  targetZ: number;
  shiftTimer: number;
}

export interface PoliceOfficerData {
  active: boolean;
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  sirenMat: THREE.MeshStandardMaterial;
  worldPos: THREE.Vector3;
  heading: number;
  walkPhase: number;
  speed: number;
}

export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export interface DifficultyConfig {
  level: DifficultyLevel;
  name: string;
  policeCount: number;
  policeSpeed: number;
  redZoneRadius: number;
  redZoneShiftMin: number;
  redZoneShiftMax: number;
  pedestrianViewRange: number;
  description: string;
}

export const DIFFICULTY_LEVELS: Record<DifficultyLevel, DifficultyConfig> = {
  1: {
    level: 1,
    name: 'Silent Night',
    policeCount: 1,
    policeSpeed: 7.4,
    redZoneRadius: 11.5,
    redZoneShiftMin: 7.2,
    redZoneShiftMax: 9.2,
    pedestrianViewRange: 13,
    description: 'Calm streets, 1 officer',
  },
  2: {
    level: 2,
    name: 'Frosty Watch',
    policeCount: 2,
    policeSpeed: 8.0,
    redZoneRadius: 13,
    redZoneShiftMin: 6.0,
    redZoneShiftMax: 8.0,
    pedestrianViewRange: 14.5,
    description: 'Alert village, 2 officers',
  },
  3: {
    level: 3,
    name: 'Midnight Patrol',
    policeCount: 3,
    policeSpeed: 8.6,
    redZoneRadius: 14.5,
    redZoneShiftMin: 5.0,
    redZoneShiftMax: 6.8,
    pedestrianViewRange: 16,
    description: 'Active sweeps, 3 officers',
  },
  4: {
    level: 4,
    name: 'High Alert',
    policeCount: 4,
    policeSpeed: 9.2,
    redZoneRadius: 16,
    redZoneShiftMin: 4.2,
    redZoneShiftMax: 5.8,
    pedestrianViewRange: 17.5,
    description: 'Fast pursuit, 4 officers',
  },
  5: {
    level: 5,
    name: 'Full Lockdown',
    policeCount: 5,
    policeSpeed: 9.8,
    redZoneRadius: 17.5,
    redZoneShiftMin: 3.4,
    redZoneShiftMax: 4.8,
    pedestrianViewRange: 19,
    description: 'Max heat, 5 officers',
  },
};

export interface NeighbourhoodData {
  index: number;
  name: string;
  layoutName: string;
  center: THREE.Vector3;
  radius: number;
  landingPoint: THREE.Vector3;
  landingYaw: number;
  group: THREE.Group;
  houses: HouseData[];
  pedestrians: PedestrianData[];
  colliders: BoxObstacle[];
  completed: boolean;
  lightsToPulse: THREE.MeshStandardMaterial[];
  policeStationPos: THREE.Vector3;
  policeStationSpawn: THREE.Vector3;
  policeSirenRed: THREE.MeshStandardMaterial;
  policeSirenBlue: THREE.MeshStandardMaterial;
  policeLightRed: THREE.PointLight;
  policeLightBlue: THREE.PointLight;
  redZone: RedZoneData;
  policeOfficers: PoliceOfficerData[];
}

export interface MinimapSnapshot {
  phase: GamePhase;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  distanceToTarget: number;
  neighbourhoodCenterX: number;
  neighbourhoodCenterZ: number;
  neighbourhoodRadius: number;
  sleighX: number;
  sleighZ: number;
  houses: Array<{ x: number; z: number; delivered: boolean; w: number; d: number; rot: number }>;
  pedestrians: Array<{ x: number; z: number; heading: number; alerted: boolean; investigating: boolean }>;
  buildings: Array<{ x: number; z: number; w: number; d: number }>;
  clouds: Array<{ x: number; z: number; rx: number; rz: number }>;
  policeStation: { x: number; z: number } | null;
  redZone: { x: number; z: number; radius: number } | null;
  policeOfficers: Array<{ x: number; z: number; active: boolean }>;
  allHousesDelivered: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  difficultyLevel: DifficultyLevel;
  difficultyName: string;
  policeCount: number;
  timeRemaining: number; // seconds, 240 -> 0
  presentsDelivered: number;
  neighbourhoodsVisited: number;
  neighbourhoodDelivered: number;
  neighbourhoodTotal: number;
  neighbourhoodName: string;
  distanceToTarget: number;
  targetLabel: string;
  promptText: string | null;
  promptSubtext: string | null;
  feedbackFlash: 'none' | 'hit' | 'cloud' | 'spotted' | 'delivery' | 'police';
  feedbackMessage: string | null;
  speedKmh: number;
  altitudeM: number;
  isCrouching: boolean;
  isSprinting: boolean;
  isJumping: boolean;
  stamina: number; // 0..100
  policeChasing: boolean;
  caughtByPolice: boolean;
  pointerLocked: boolean;
  muted: boolean;
  timesSpotted: number;
  collisions: number;
  bestScore: number;
  webglError: string | null;
}

export const GAME_DURATION_SECONDS = 240; // Exactly 4 minutes
export const DELIVERY_INTERACT_RADIUS = 5.2;
export const BELL_INTERACT_RADIUS = 4.6;
export const SLEIGH_BOARD_RADIUS = 6.8;
export const NEIGHBOURHOOD_LAND_TRIGGER = 56;
export const FLIGHT_MIN_ALTITUDE = 18;
export const FLIGHT_MAX_ALTITUDE = 135;
