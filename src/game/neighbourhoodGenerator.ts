import * as THREE from 'three';
import {
  DIFFICULTY_LEVELS,
  type BoxObstacle,
  type DifficultyConfig,
  type HouseData,
  type NeighbourhoodData,
  type PedestrianData,
  type PoliceOfficerData,
  type RedZoneData,
} from './types';
import type { ProceduralTextures } from './textures';
import {
  createBackBell,
  createChristmasTree,
  createGiantChristmasTree,
  createGiftBox,
  createPedestrianMesh,
  createPoliceOfficerMesh,
  createPoliceStation,
  createSnowman,
  createStreetlight,
} from './models';

const NEIGHBOURHOOD_NAMES = [
  'Hollybrook Lane',
  'Mistletoe Meadow',
  'Evergreen Square',
  'Candy Cane Crescent',
  'Wintergreen Close',
  'Silver Bell Commons',
  'Gingerbread Hollow',
  'Frostpine Terrace',
];

interface HouseSlot {
  x: number;
  z: number;
  rotY: number;
}

interface LayoutTemplate {
  name: string;
  radius: number;
  landingOffset: [number, number];
  landingYaw: number;
  giantTreeOffset: [number, number];
  policeStation: { x: number; z: number; rotY: number };
  houses: HouseSlot[];
  roads: Array<{ x: number; z: number; w: number; d: number; rotY?: number }>;
  patrols: Array<Array<[number, number]>>;
}

const LAYOUT_TEMPLATES: LayoutTemplate[] = [
  {
    name: 'Cul-de-sac Circle',
    radius: 56,
    landingOffset: [0, 44],
    landingYaw: 0,
    giantTreeOffset: [0, -2],
    policeStation: { x: 30, z: 32, rotY: -Math.PI / 2 },
    houses: [
      { x: -16, z: -30, rotY: Math.PI * 0.18 },
      { x: 0, z: -34, rotY: 0 },
      { x: 16, z: -30, rotY: -Math.PI * 0.18 },
      { x: -27, z: -16, rotY: Math.PI * 0.42 },
      { x: -15, z: -12, rotY: Math.PI * 0.5 },
      { x: 15, z: -12, rotY: -Math.PI * 0.5 },
      { x: 27, z: -16, rotY: -Math.PI * 0.42 },
      { x: -16, z: 6, rotY: Math.PI * 0.5 },
      { x: 16, z: 6, rotY: -Math.PI * 0.5 },
      { x: -16, z: 22, rotY: Math.PI * 0.5 },
      { x: 16, z: 22, rotY: -Math.PI * 0.5 },
    ],
    roads: [
      { x: 0, z: 4, w: 8.5, d: 78 },
      { x: 0, z: -22, w: 62, d: 8 },
      { x: 0, z: 14, w: 52, d: 7.5 },
    ],
    patrols: [
      [[-4.5, -26], [4.5, -26], [4.5, 24], [-4.5, 24]],
      [[-24, -22], [24, -22], [24, -14], [-24, -14]],
      [[10, 14], [-10, 14], [-10, -2], [10, -2]],
    ],
  },
  {
    name: 'Village Lane',
    radius: 58,
    landingOffset: [0, 46],
    landingYaw: 0,
    giantTreeOffset: [32, -22],
    policeStation: { x: -32, z: 26, rotY: Math.PI / 2 },
    houses: [
      { x: -14, z: -30, rotY: Math.PI / 2 },
      { x: -14, z: -14, rotY: Math.PI / 2 },
      { x: -14, z: 2, rotY: Math.PI / 2 },
      { x: -14, z: 18, rotY: Math.PI / 2 },
      { x: -14, z: 32, rotY: Math.PI / 2 },
      { x: 14, z: -30, rotY: -Math.PI / 2 },
      { x: 14, z: -14, rotY: -Math.PI / 2 },
      { x: 14, z: 2, rotY: -Math.PI / 2 },
      { x: 14, z: 18, rotY: -Math.PI / 2 },
      { x: 14, z: 32, rotY: -Math.PI / 2 },
      { x: -30, z: -14, rotY: 0 },
      { x: 30, z: 2, rotY: Math.PI },
    ],
    roads: [
      { x: 0, z: 2, w: 9, d: 86 },
      { x: 0, z: -22, w: 68, d: 7.5 },
      { x: 0, z: 10, w: 68, d: 7.5 },
    ],
    patrols: [
      [[-5, -32], [-5, 32], [5, 32], [5, -32]],
      [[-24, -22], [24, -22], [24, 10], [-24, 10]],
      [[5, -6], [-5, -6], [-5, 22], [5, 22]],
    ],
  },
  {
    name: 'Twin Corners',
    radius: 56,
    landingOffset: [-38, 22],
    landingYaw: -Math.PI / 2,
    giantTreeOffset: [-24, -34],
    policeStation: { x: 30, z: 30, rotY: Math.PI },
    houses: [
      { x: -24, z: -16, rotY: 0 },
      { x: -8, z: -16, rotY: 0 },
      { x: 8, z: -16, rotY: 0 },
      { x: 24, z: -16, rotY: 0 },
      { x: -24, z: 14, rotY: Math.PI },
      { x: -8, z: 14, rotY: Math.PI },
      { x: 8, z: 14, rotY: Math.PI },
      { x: 24, z: 14, rotY: Math.PI },
      { x: 0, z: -32, rotY: 0 },
      { x: 0, z: 30, rotY: Math.PI },
      { x: 34, z: -1, rotY: -Math.PI / 2 },
    ],
    roads: [
      { x: 0, z: -1, w: 80, d: 8.5 },
      { x: 0, z: -1, w: 8.5, d: 74 },
      { x: -16, z: -24, w: 46, d: 7 },
    ],
    patrols: [
      [[-28, -5], [26, -5], [26, 3], [-28, 3]],
      [[-4, -26], [4, -26], [4, 24], [-4, 24]],
      [[-22, -24], [18, -24], [18, -6], [-22, -6]],
    ],
  },
  {
    name: 'Pine Meadow Row',
    radius: 58,
    landingOffset: [0, 44],
    landingYaw: 0,
    giantTreeOffset: [-32, 24],
    policeStation: { x: 32, z: 28, rotY: -Math.PI / 2 },
    houses: [
      { x: -26, z: -24, rotY: 0 },
      { x: -10, z: -24, rotY: 0 },
      { x: 6, z: -24, rotY: 0 },
      { x: 22, z: -24, rotY: 0 },
      { x: -26, z: 4, rotY: Math.PI },
      { x: -10, z: 4, rotY: Math.PI },
      { x: 6, z: 4, rotY: Math.PI },
      { x: 22, z: 4, rotY: Math.PI },
      { x: -16, z: 24, rotY: Math.PI / 2 },
      { x: 16, z: 24, rotY: -Math.PI / 2 },
      { x: 34, z: -10, rotY: -Math.PI / 2 },
    ],
    roads: [
      { x: -2, z: -10, w: 78, d: 8.5 },
      { x: 0, z: 18, w: 8.5, d: 52 },
      { x: -2, z: 16, w: 58, d: 7.5 },
    ],
    patrols: [
      [[-28, -7], [28, -7], [28, -13], [-28, -13]],
      [[-18, 16], [18, 16], [18, 28], [-18, 28]],
      [[5, -10], [-5, -10], [-5, 28], [5, 28]],
    ],
  },
];

const HOUSE_PALETTES = [
  { wall: 0x3b201f, roof: 0x9fb2c9, trim: 0xbcb1a0 },
  { wall: 0x202d3d, roof: 0x9ab0c7, trim: 0xb7b0a4 },
  { wall: 0x2a332a, roof: 0x9eb2c9, trim: 0xb5ae9f },
  { wall: 0x3c2f23, roof: 0xa0b4ca, trim: 0xbeb5a5 },
  { wall: 0x2e2536, roof: 0x9cb1c8, trim: 0xb5ab9c },
];

interface SharedAssets {
  clearingMat: THREE.MeshStandardMaterial;
  roadMat: THREE.MeshStandardMaterial;
  padBorderMat: THREE.MeshStandardMaterial;
  padOrbMat: THREE.MeshBasicMaterial;
  wallMats: THREE.MeshStandardMaterial[];
  trimMats: THREE.MeshStandardMaterial[];
  roofMats: THREE.MeshStandardMaterial[];
  stoneMat: THREE.MeshStandardMaterial;
  darkTimberMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  shutterGreenMat: THREE.MeshStandardMaterial;
  shutterRedMat: THREE.MeshStandardMaterial;
  winMat: THREE.MeshStandardMaterial;
  icicleMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  chimneyMat: THREE.MeshStandardMaterial;
  potMat: THREE.MeshStandardMaterial;
  sconceMat: THREE.MeshBasicMaterial;
  doorRedMat: THREE.MeshStandardMaterial;
  doorGreenMat: THREE.MeshStandardMaterial;
  wreathMat: THREE.MeshStandardMaterial;
  bowMat: THREE.MeshStandardMaterial;
  walkwayMat: THREE.MeshStandardMaterial;
  fenceMat: THREE.MeshStandardMaterial;
  bulbRedMat: THREE.MeshStandardMaterial;
  bulbGreenMat: THREE.MeshStandardMaterial;
  streetGlowMat: THREE.MeshBasicMaterial;
  porchGlowRedMat: THREE.MeshBasicMaterial;
  porchGlowGreenMat: THREE.MeshBasicMaterial;
  bulbGeo: THREE.SphereGeometry;
  icicleGeo: THREE.ConeGeometry;
  winGeo: THREE.BoxGeometry;
  knobGeo: THREE.SphereGeometry;
  wreathGeo: THREE.TorusGeometry;
  bowGeo: THREE.BoxGeometry;
  logGeo: THREE.CylinderGeometry;
  potGeo: THREE.CylinderGeometry;
  sconceGeo: THREE.BoxGeometry;
  balGeo: THREE.BoxGeometry;
  postGeo: THREE.CylinderGeometry;
  orbGeo: THREE.SphereGeometry;
  fenceRailGeo: THREE.BoxGeometry;
  picketGeo: THREE.BoxGeometry;
  glowPlaneGeo: THREE.PlaneGeometry;
}

function markShared<T extends THREE.BufferGeometry | THREE.Material>(obj: T): T {
  obj.userData.shared = true;
  return obj;
}

export class NeighbourhoodGenerator {
  private textures: ProceduralTextures;
  private shared: SharedAssets;
  private lastLayoutIdx = -1;
  private count = 0;

  constructor(textures: ProceduralTextures) {
    this.textures = textures;
    this.shared = this.createSharedAssets();
  }

  private createSharedAssets(): SharedAssets {
    const t = this.textures;
    const icicleGeo = markShared(new THREE.ConeGeometry(0.065, 0.42, 4));
    icicleGeo.rotateX(Math.PI);

    return {
      clearingMat: markShared(
        new THREE.MeshStandardMaterial({
          map: t.snowAlbedo,
          bumpMap: t.snowBump,
          bumpScale: 0.14,
          color: 0x9cb2cc,
          roughness: 0.92,
        }),
      ),
      roadMat: markShared(
        new THREE.MeshStandardMaterial({
          map: t.roadAlbedo,
          color: 0xb8c4d4,
          roughness: 0.88,
        }),
      ),
      padBorderMat: markShared(new THREE.MeshStandardMaterial({ color: 0x2c1e15, roughness: 0.9 })),
      padOrbMat: markShared(new THREE.MeshBasicMaterial({ color: 0xffc66e })),
      wallMats: HOUSE_PALETTES.map((p) =>
        markShared(
          new THREE.MeshStandardMaterial({
            map: t.woodSiding,
            bumpMap: t.woodBump,
            bumpScale: 0.1,
            color: p.wall,
            roughness: 0.84,
          }),
        ),
      ),
      trimMats: HOUSE_PALETTES.map((p) =>
        markShared(new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.68 })),
      ),
      roofMats: HOUSE_PALETTES.map((p) =>
        markShared(
          new THREE.MeshStandardMaterial({
            map: t.snowAlbedo,
            bumpMap: t.snowBump,
            bumpScale: 0.08,
            color: p.roof,
            roughness: 0.9,
          }),
        ),
      ),
      stoneMat: markShared(
        new THREE.MeshStandardMaterial({
          map: t.brickWall,
          color: 0x5c6678,
          roughness: 0.92,
        }),
      ),
      darkTimberMat: markShared(
        new THREE.MeshStandardMaterial({
          map: t.woodDeck,
          bumpMap: t.woodBump,
          bumpScale: 0.07,
          color: 0x6b4732,
          roughness: 0.82,
        }),
      ),
      woodMat: markShared(
        new THREE.MeshStandardMaterial({
          map: t.woodDeck,
          bumpMap: t.woodBump,
          bumpScale: 0.06,
          color: 0xb08666,
          roughness: 0.76,
        }),
      ),
      shutterGreenMat: markShared(new THREE.MeshStandardMaterial({ color: 0x183c2b, roughness: 0.78 })),
      shutterRedMat: markShared(new THREE.MeshStandardMaterial({ color: 0x541a1e, roughness: 0.78 })),
      winMat: markShared(
        new THREE.MeshStandardMaterial({
          map: t.houseWindowWarm,
          emissiveMap: t.houseWindowWarm,
          emissive: 0xe3943c,
          emissiveIntensity: 0.42,
          roughness: 0.28,
        }),
      ),
      icicleMat: markShared(
        new THREE.MeshStandardMaterial({
          color: 0xcbe4ff,
          emissive: 0x1b3a66,
          emissiveIntensity: 0.2,
          roughness: 0.14,
          metalness: 0.1,
        }),
      ),
      brassMat: markShared(
        new THREE.MeshStandardMaterial({ color: 0xdca94b, roughness: 0.22, metalness: 0.9 }),
      ),
      chimneyMat: markShared(
        new THREE.MeshStandardMaterial({ map: t.brickWall, color: 0xa45f55, roughness: 0.92 }),
      ),
      potMat: markShared(new THREE.MeshStandardMaterial({ color: 0x8f402e, roughness: 0.84 })),
      sconceMat: markShared(new THREE.MeshBasicMaterial({ color: 0xffcf77 })),
      doorRedMat: markShared(new THREE.MeshStandardMaterial({ color: 0x731920, roughness: 0.52 })),
      doorGreenMat: markShared(new THREE.MeshStandardMaterial({ color: 0x164a32, roughness: 0.52 })),
      wreathMat: markShared(new THREE.MeshStandardMaterial({ color: 0x165132, roughness: 0.85 })),
      bowMat: markShared(new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.6 })),
      walkwayMat: markShared(
        new THREE.MeshStandardMaterial({ map: t.roadAlbedo, color: 0x7c8a9e, roughness: 0.9 }),
      ),
      fenceMat: markShared(
        new THREE.MeshStandardMaterial({ map: t.woodDeck, color: 0xaab8cb, roughness: 0.88 }),
      ),
      bulbRedMat: markShared(
        new THREE.MeshStandardMaterial({
          color: 0xff2b36,
          emissive: 0xff2b36,
          emissiveIntensity: 2.3,
          roughness: 0.18,
        }),
      ),
      bulbGreenMat: markShared(
        new THREE.MeshStandardMaterial({
          color: 0x22e066,
          emissive: 0x22e066,
          emissiveIntensity: 2.3,
          roughness: 0.18,
        }),
      ),
      streetGlowMat: markShared(
        new THREE.MeshBasicMaterial({
          map: t.snowflakeSprite,
          color: 0xffa84a,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
      porchGlowRedMat: markShared(
        new THREE.MeshBasicMaterial({
          map: t.snowflakeSprite,
          color: 0xff3b42,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
      porchGlowGreenMat: markShared(
        new THREE.MeshBasicMaterial({
          map: t.snowflakeSprite,
          color: 0x26e06b,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
      bulbGeo: markShared(new THREE.SphereGeometry(0.115, 5, 5)),
      icicleGeo,
      winGeo: markShared(new THREE.BoxGeometry(1.42, 1.38, 0.12)),
      knobGeo: markShared(new THREE.SphereGeometry(0.06, 6, 6)),
      wreathGeo: markShared(new THREE.TorusGeometry(0.32, 0.085, 5, 10)),
      bowGeo: markShared(new THREE.BoxGeometry(0.24, 0.14, 0.08)),
      logGeo: markShared(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 5)),
      potGeo: markShared(new THREE.CylinderGeometry(0.16, 0.18, 0.48, 6)),
      sconceGeo: markShared(new THREE.BoxGeometry(0.18, 0.3, 0.18)),
      balGeo: markShared(new THREE.BoxGeometry(0.08, 0.72, 0.08)),
      postGeo: markShared(new THREE.CylinderGeometry(0.12, 0.15, 1.3, 6)),
      orbGeo: markShared(new THREE.SphereGeometry(0.16, 6, 6)),
      fenceRailGeo: markShared(new THREE.BoxGeometry(3.6, 0.1, 0.08)),
      picketGeo: markShared(new THREE.BoxGeometry(0.14, 1.0, 0.09)),
      glowPlaneGeo: markShared(new THREE.PlaneGeometry(1, 1)),
    };
  }

  public generate(
    worldCenter: THREE.Vector3,
    difficulty: DifficultyConfig = DIFFICULTY_LEVELS[1],
  ): NeighbourhoodData {
    // Pick a layout different from the previous one
    let layoutIdx = Math.floor(Math.random() * LAYOUT_TEMPLATES.length);
    if (layoutIdx === this.lastLayoutIdx) {
      layoutIdx = (layoutIdx + 1) % LAYOUT_TEMPLATES.length;
    }
    this.lastLayoutIdx = layoutIdx;
    const layout = LAYOUT_TEMPLATES[layoutIdx];
    const index = this.count++;
    const name = NEIGHBOURHOOD_NAMES[index % NEIGHBOURHOOD_NAMES.length];

    const group = new THREE.Group();
    group.position.copy(worldCenter);

    const houses: HouseData[] = [];
    const pedestrians: PedestrianData[] = [];
    const colliders: BoxObstacle[] = [];
    // Push the 2 shared house bulb materials once so all house bulbs twinkle with zero duplicate updates
    const lightsToPulse: THREE.MeshStandardMaterial[] = [
      this.shared.bulbRedMat,
      this.shared.bulbGreenMat,
    ];

    // Slight snow clearing apron slightly above global snow plane (avoid z-fighting)
    const clearing = new THREE.Mesh(
      new THREE.CircleGeometry(layout.radius + 14, 28),
      this.shared.clearingMat,
    );
    clearing.rotation.x = -Math.PI / 2;
    clearing.position.y = 0.04;
    clearing.receiveShadow = true;
    group.add(clearing);

    // Snowy cobblestone roads
    for (const r of layout.roads) {
      const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.08, r.d), this.shared.roadMat);
      roadMesh.position.set(r.x, 0.06, r.z);
      if (r.rotY) roadMesh.rotation.y = r.rotY;
      roadMesh.receiveShadow = true;
      group.add(roadMesh);
    }

    // Subtle cleared sleigh landing pad with evergreen wooden posts & tiny warm lanterns
    const lpX = layout.landingOffset[0];
    const lpZ = layout.landingOffset[1];
    for (const [ox, oz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) {
      const post = new THREE.Mesh(this.shared.postGeo, this.shared.padBorderMat);
      post.position.set(lpX + ox, 0.65, lpZ + oz);
      group.add(post);
      const orb = new THREE.Mesh(this.shared.orbGeo, this.shared.padOrbMat);
      orb.position.set(lpX + ox, 1.38, lpZ + oz);
      group.add(orb);
    }

    // Build charming dense detached houses
    layout.houses.forEach((slot, idx) => {
      const paletteIdx = (index + idx) % HOUSE_PALETTES.length;
      const built = this.buildHouse(idx, paletteIdx, slot.x, slot.z, slot.rotY, worldCenter);
      group.add(built.mesh);
      houses.push(built.data);
      colliders.push(built.data.box);

      // Garden front picket fence flanks
      this.addGardenFence(group, slot.x, slot.z, slot.rotY);

      // Yard Christmas tree or snowman tucked neatly beside the house
      const rightX = Math.cos(slot.rotY);
      const rightZ = -Math.sin(slot.rotY);
      const fwdX = Math.sin(slot.rotY);
      const fwdZ = Math.cos(slot.rotY);

      if (idx % 2 === 0) {
        const tree = createChristmasTree(0.72 + (idx % 3) * 0.1, true);
        tree.position.set(slot.x + rightX * 5.2 + fwdX * 3.4, 0, slot.z + rightZ * 5.2 + fwdZ * 3.4);
        group.add(tree);
      } else {
        const sm = createSnowman();
        sm.position.set(slot.x - rightX * 4.4 + fwdX * 4.6, 0, slot.z - rightZ * 4.4 + fwdZ * 4.6);
        sm.rotation.y = slot.rotY;
        group.add(sm);
      }
    });

    // Warm vintage streetlights lining the dense roads (primary ambient pools!)
    const lampPositions: Array<[number, number]> = [
      [-6.2, -26],
      [6.2, -16],
      [-6.2, -4],
      [6.2, 8],
      [-6.2, 20],
      [6.2, 30],
      [-22, -18],
      [22, -18],
    ];
    lampPositions.forEach(([lx, lz], i) => {
      // Only 2 real PointLights for street pools; every lamp also gets a soft zero-cost glow decal on the snow
      const lamp = createStreetlight(i === 1 || i === 4);
      lamp.position.set(lx, 0, lz);
      group.add(lamp);

      const pool = new THREE.Mesh(this.shared.glowPlaneGeo, this.shared.streetGlowMat);
      pool.rotation.x = -Math.PI / 2;
      pool.scale.set(16, 16, 1);
      pool.position.set(lx, 0.09, lz);
      group.add(pool);
    });

    // Scattered evergreen groves framing the open-world village (with generous open gaps to roam freely!)
    const treeRingCount = 28;
    for (let i = 0; i < treeRingCount; i++) {
      const ang = (i / treeRingCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const dist = layout.radius + 6 + Math.random() * 20;
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      if (Math.hypot(tx - lpX, tz - lpZ) < 16) continue;
      const pine = createChristmasTree(1.0 + Math.random() * 0.85, i % 5 === 0);
      pine.position.set(tx, 0, tz);
      pine.rotation.y = Math.random() * Math.PI * 2;
      group.add(pine);
    }

    // Giant centerpiece Christmas tree in every neighbourhood
    const [gtX, gtZ] = layout.giantTreeOffset;
    const giantTree = createGiantChristmasTree(this.textures);
    giantTree.group.position.set(gtX, 0, gtZ);
    group.add(giantTree.group);
    lightsToPulse.push(...giantTree.bulbMaterials);

    // Brick-and-wood Police Station on an open village perimeter lot
    const ps = layout.policeStation;
    const station = createPoliceStation(this.textures);
    station.group.position.set(ps.x, 0, ps.z);
    station.group.rotation.y = ps.rotY;
    group.add(station.group);

    const psCos = Math.cos(ps.rotY);
    const psSin = Math.sin(ps.rotY);
    const psHalfX = (Math.abs(psCos) * 11.5 + Math.abs(psSin) * 8.2) * 0.5 + 0.35;
    const psHalfZ = (Math.abs(psSin) * 11.5 + Math.abs(psCos) * 8.2) * 0.5 + 0.35;
    const psWorldX = worldCenter.x + ps.x;
    const psWorldZ = worldCenter.z + ps.z;
    colliders.push({
      minX: psWorldX - psHalfX,
      maxX: psWorldX + psHalfX,
      minY: 0,
      maxY: 7.5,
      minZ: psWorldZ - psHalfZ,
      maxZ: psWorldZ + psHalfZ,
      type: 'building',
    });

    const policeStationPos = new THREE.Vector3(psWorldX, 0, psWorldZ);
    const policeStationSpawn = new THREE.Vector3(
      psWorldX + psSin * 5.8,
      0,
      psWorldZ + psCos * 5.8,
    );

    // Spawn up to 5 uniformed police officers fanning out in front of the station (Level 5 = 5 officers!)
    const policeOfficers: PoliceOfficerData[] = [];
    const officerCount = Math.max(1, Math.min(5, difficulty.policeCount));
    const psRightX = Math.cos(ps.rotY);
    const psRightZ = -Math.sin(ps.rotY);

    for (let oi = 0; oi < officerCount; oi++) {
      const officerMesh = createPoliceOfficerMesh();
      const spread = officerCount === 1 ? 0 : (oi - (officerCount - 1) * 0.5) * 2.2;
      const rowOffset = oi % 2 === 1 ? 1.4 : 0;
      const spawnWorld = new THREE.Vector3(
        policeStationSpawn.x + psRightX * spread + psSin * rowOffset,
        0,
        policeStationSpawn.z + psRightZ * spread + psCos * rowOffset,
      );
      officerMesh.group.visible = false;
      officerMesh.group.position.set(
        spawnWorld.x - worldCenter.x,
        0,
        spawnWorld.z - worldCenter.z,
      );
      group.add(officerMesh.group);

      policeOfficers.push({
        active: false,
        group: officerMesh.group,
        leftLeg: officerMesh.leftLeg,
        rightLeg: officerMesh.rightLeg,
        leftArm: officerMesh.leftArm,
        rightArm: officerMesh.rightArm,
        sirenMat: officerMesh.sirenMat,
        worldPos: spawnWorld,
        heading: ps.rotY,
        walkPhase: oi * 1.1,
        speed: difficulty.policeSpeed + (oi % 3) * 0.28 - 0.18,
      });
    }

    // Shifting red alert zone roaming through neighbourhood streets
    const redZone: RedZoneData = {
      x: worldCenter.x + 8,
      z: worldCenter.z - 14,
      radius: difficulty.redZoneRadius,
      targetX: worldCenter.x - 10,
      targetZ: worldCenter.z + 6,
      shiftTimer: difficulty.redZoneShiftMin,
    };

    // Populate pedestrians along patrol loops
    layout.patrols.forEach((loop, pIdx) => {
      const pedMesh = createPedestrianMesh(index * 3 + pIdx);
      const worldWaypoints = loop.map(
        ([px, pz]) => new THREE.Vector3(worldCenter.x + px, 0, worldCenter.z + pz),
      );
      pedMesh.group.position.set(loop[0][0], 0, loop[0][1]);
      group.add(pedMesh.group);

      pedestrians.push({
        id: pIdx,
        group: pedMesh.group,
        leftLeg: pedMesh.leftLeg,
        rightLeg: pedMesh.rightLeg,
        leftArm: pedMesh.leftArm,
        rightArm: pedMesh.rightArm,
        lanternMat: pedMesh.lanternMat,
        waypoints: worldWaypoints,
        currentWaypoint: 1 % worldWaypoints.length,
        speed: 2.3 + pIdx * 0.3,
        walkPhase: Math.random() * Math.PI * 2,
        heading: 0,
        alertCooldown: 0,
        alertTimer: 0,
        pausedTimer: 0,
        viewRange: difficulty.pedestrianViewRange,
        viewHalfAngle: 0.72,
        investigateTarget: null,
        investigateTimer: 0,
      });
    });

    return {
      index,
      name,
      layoutName: layout.name,
      center: worldCenter.clone(),
      radius: layout.radius,
      landingPoint: new THREE.Vector3(worldCenter.x + lpX, 0, worldCenter.z + lpZ),
      landingYaw: layout.landingYaw,
      group,
      houses,
      pedestrians,
      colliders,
      completed: false,
      lightsToPulse,
      policeStationPos,
      policeStationSpawn,
      policeSirenRed: station.sirenRed,
      policeSirenBlue: station.sirenBlue,
      policeLightRed: station.lightRed,
      policeLightBlue: station.lightBlue,
      redZone,
      policeOfficers,
    };
  }

  private buildHouse(
    idx: number,
    paletteIdx: number,
    lx: number,
    lz: number,
    rotY: number,
    worldCenter: THREE.Vector3,
  ): { mesh: THREE.Group; data: HouseData } {
    const house = new THREE.Group();
    house.position.set(lx, 0, lz);
    house.rotation.y = rotY;

    const style = idx % 3; // 0 = Victorian Gable Manor, 1 = Alpine Timber Chalet, 2 = Storybook Snow Cottage
    const w = style === 2 ? 8.6 : style === 1 ? 7.6 : 7.8 + (idx % 2) * 0.8;
    const h = style === 0 ? 5.6 : style === 1 ? 4.3 : 4.7;
    const d = style === 0 ? 6.4 : 6.1;

    const s = this.shared;
    const wallMat = s.wallMats[paletteIdx];
    const trimMat = s.trimMats[paletteIdx];
    const stoneMat = s.stoneMat;
    const roofMat = s.roofMats[paletteIdx];
    const darkTimberMat = s.darkTimberMat;
    const woodMat = s.woodMat;
    const shutterMat = idx % 2 === 0 ? s.shutterGreenMat : s.shutterRedMat;
    const winMat = s.winMat;
    const icicleMat = s.icicleMat;
    const brassMat = s.brassMat;

    // Raised stone foundation plinth grounding the house flush into snow
    const foundation = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.56, d + 0.42), stoneMat);
    foundation.position.y = 0.28;
    foundation.receiveShadow = true;
    house.add(foundation);

    // Corner wooden pilaster trim boards for crisp architectural silhouette
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = 0.4 + h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    for (const cx of [-1, 1]) {
      for (const cz of [-1, 1]) {
        const corner = new THREE.Mesh(new THREE.BoxGeometry(0.24, h + 0.1, 0.24), trimMat);
        corner.position.set(cx * (w / 2 - 0.02), 0.4 + h / 2, cz * (d / 2 - 0.02));
        house.add(corner);
      }
    }

    // Horizontal belly-band trim on Victorian & Cottage styles
    if (style !== 1) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.16, d + 0.2), trimMat);
      band.position.y = 3.1;
      house.add(band);
    }

    // Steep snow-covered gable roof with overhang, ridge beam, & timber bargeboards
    const roofPeak = style === 1 ? 4.35 : style === 0 ? 3.5 : 3.2;
    const overhangW = style === 1 ? 0.68 : 0.6;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-w * overhangW, 0);
    roofShape.lineTo(0, roofPeak);
    roofShape.lineTo(w * overhangW, 0);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: d + 1.25,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    roofGeo.translate(0, 0, -(d + 1.25) / 2);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.35 + h - 0.08;
    roof.castShadow = true;
    house.add(roof);

    // Timber fascia underside & roof ridge beam
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, d + 1.48), darkTimberMat);
    ridgeBeam.position.y = 0.35 + h + roofPeak - 0.12;
    house.add(ridgeBeam);

    // Hanging snow icicles along front eave for cozy winter detail
    for (let i = 0; i < 9; i++) {
      const ix = -w * 0.48 + (i / 8) * w * 0.96;
      const ic = new THREE.Mesh(s.icicleGeo, icicleMat);
      const lenScale = 0.65 + ((i + idx) % 3) * 0.35;
      ic.scale.set(1, lenScale, 1);
      ic.position.set(ix, 0.25 + h - lenScale * 0.2, d / 2 + 0.56);
      house.add(ic);
    }

    // Style-specific hero architectural silhouettes!
    if (style === 0) {
      // Victorian Manor: projecting bay window + roof dormer
      const bay = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.3, 0.9), wallMat);
      bay.position.set(-w * 0.28, 1.85, d / 2 + 0.42);
      house.add(bay);
      const bayHood = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 1.15), roofMat);
      bayHood.position.set(-w * 0.28, 3.08, d / 2 + 0.46);
      bayHood.rotation.x = 0.24;
      house.add(bayHood);
      const bayWin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 0.12), winMat);
      bayWin.position.set(-w * 0.28, 1.95, d / 2 + 0.88);
      house.add(bayWin);

      // Roof dormer protruding on right slope
      const dormerBody = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.55, 1.9), wallMat);
      dormerBody.position.set(w * 0.24, 0.4 + h + 1.05, d * 0.24);
      house.add(dormerBody);
      const dormerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.0, 4), roofMat);
      dormerRoof.rotation.y = Math.PI / 4;
      dormerRoof.position.set(w * 0.24, 0.4 + h + 2.25, d * 0.24);
      house.add(dormerRoof);
      const dormerWin = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.0, 0.12), winMat);
      dormerWin.position.set(w * 0.24, 0.4 + h + 1.05, d * 0.24 + 0.96);
      house.add(dormerWin);
    } else if (style === 1) {
      // Alpine Chalet: exposed dark gable timber cross-beams + stacked firewood rack
      for (const sx of [-1, 1]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.9, 0.22), darkTimberMat);
        beam.position.set(sx * 1.95, h + 1.55, d / 2 + 0.56);
        beam.rotation.z = sx * 0.72;
        house.add(beam);
      }
      const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.24, 0.22), darkTimberMat);
      tieBeam.position.set(0, h + 0.7, d / 2 + 0.56);
      house.add(tieBeam);

      // Stacked firewood logs beneath side eave
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4; col++) {
          const log = new THREE.Mesh(s.logGeo, darkTimberMat);
          log.rotation.z = Math.PI / 2;
          log.position.set(w / 2 + 0.35, 0.3 + row * 0.26, -1.2 + col * 0.3);
          house.add(log);
        }
      }
      // Cozy side balcony railing
      const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 1.05), woodMat);
      balcFloor.position.set(0, h + 0.15, d / 2 + 0.88);
      house.add(balcFloor);
      const balcRail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.12), darkTimberMat);
      balcRail.position.set(0, h + 0.92, d / 2 + 1.32);
      house.add(balcRail);
    } else {
      // Storybook Snow Cottage: cross-gable front vestibule wing + side garden lean-to
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.6, 1.8), wallMat);
      wing.position.set(w * 0.26, 2.15, d / 2 + 0.75);
      house.add(wing);
      const wingShape = new THREE.Shape();
      wingShape.moveTo(-1.85, 0);
      wingShape.lineTo(0, 1.8);
      wingShape.lineTo(1.85, 0);
      wingShape.closePath();
      const wingRoof = new THREE.Mesh(
        new THREE.ExtrudeGeometry(wingShape, { depth: 2.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05 }),
        roofMat,
      );
      wingRoof.position.set(w * 0.26, 3.85, d / 2 - 0.15);
      house.add(wingRoof);
      const wingWin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.12), winMat);
      wingWin.position.set(w * 0.26, 2.4, d / 2 + 1.66);
      house.add(wingWin);

      // Charming side timber tool shed
      const shed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 2.6), darkTimberMat);
      shed.position.set(-w / 2 - 0.78, 1.2, -0.4);
      house.add(shed);
      const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.22, 3.0), roofMat);
      shedRoof.position.set(-w / 2 - 0.85, 2.45, -0.4);
      shedRoof.rotation.z = 0.28;
      house.add(shedRoof);
    }

    // Brick chimney with crown cap, snow lip, and terra-cotta flue pots
    const chimneyX = style === 1 ? -w * 0.28 : w * 0.28;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.22, 3.2, 1.22), s.chimneyMat);
    chimney.position.set(chimneyX, h + roofPeak * 0.65, -d * 0.18);
    house.add(chimney);
    const chimCap = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.22, 1.46), stoneMat);
    chimCap.position.set(chimneyX, h + roofPeak * 0.65 + 1.68, -d * 0.18);
    house.add(chimCap);
    for (const px of [-0.26, 0.26]) {
      const pot = new THREE.Mesh(s.potGeo, s.potMat);
      pot.position.set(chimneyX + px, h + roofPeak * 0.65 + 1.98, -d * 0.18);
      house.add(pot);
    }

    // Front porch deck, wooden steps, turned posts, & balustrade railings
    const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.34, 2.15), woodMat);
    porchDeck.position.set(0, 0.36, d / 2 + 1.05);
    house.add(porchDeck);

    const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.55), stoneMat);
    step1.position.set(0, 0.1, d / 2 + 2.35);
    house.add(step1);

    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.28, 2.4), roofMat);
    porchRoof.position.set(0, 3.22, d / 2 + 1.12);
    porchRoof.rotation.x = 0.14;
    house.add(porchRoof);

    for (const sx of [-1.72, 1.72]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.8, 0.2), trimMat);
      post.position.set(sx, 1.85, d / 2 + 1.95);
      house.add(post);
      // Porch balustrade rail
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.9), trimMat);
      rail.position.set(sx, 1.25, d / 2 + 1.02);
      house.add(rail);
      for (const bz of [0.35, 0.85, 1.35]) {
        const bal = new THREE.Mesh(s.balGeo, trimMat);
        bal.position.set(sx, 0.86, d / 2 + bz);
        house.add(bal);
      }
      // Warm brass wall lantern sconce flanking front door
      const sconce = new THREE.Mesh(s.sconceGeo, s.sconceMat);
      sconce.position.set(sx * 0.56, 2.15, d / 2 + 0.16);
      house.add(sconce);
    }

    // Paneled front door + brass knob + glowing transom window + festive wreath
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 2.38, 0.16),
      idx % 2 === 0 ? s.doorRedMat : s.doorGreenMat,
    );
    door.position.set(0, 1.72, d / 2 + 0.05);
    house.add(door);

    const knob = new THREE.Mesh(s.knobGeo, brassMat);
    knob.position.set(0.46, 1.56, d / 2 + 0.16);
    house.add(knob);

    const transom = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.34, 0.1), winMat);
    transom.position.set(0, 3.04, d / 2 + 0.05);
    house.add(transom);

    const wreath = new THREE.Mesh(s.wreathGeo, s.wreathMat);
    wreath.position.set(0, 2.12, d / 2 + 0.18);
    house.add(wreath);
    const bow = new THREE.Mesh(s.bowGeo, s.bowMat);
    bow.position.set(0, 2.42, d / 2 + 0.22);
    house.add(bow);

    // Subtle glowing welcome mat on porch
    const welcomeMatMat = new THREE.MeshStandardMaterial({
      color: 0x6d2622,
      emissive: 0xcc3333,
      emissiveIntensity: 0.26,
      roughness: 0.92,
    });
    const welcomeMat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.9), welcomeMatMat);
    welcomeMat.position.set(0, 0.55, d / 2 + 1.05);
    house.add(welcomeMat);

    // Shuttered mullioned windows on front, sides, and upper gable
    const addShutteredWindow = (wx: number, wy: number, wz: number, rot = 0) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rot;
      const pane = new THREE.Mesh(s.winGeo, winMat);
      wg.add(pane);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.28), trimMat);
      sill.position.set(0, -0.74, 0.06);
      wg.add(sill);
      const header = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.16, 0.2), trimMat);
      header.position.set(0, 0.74, 0.04);
      wg.add(header);
      for (const side of [-0.9, 0.9]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.36, 0.08), shutterMat);
        sh.position.set(side, 0, 0.03);
        wg.add(sh);
      }
      house.add(wg);
    };

    if (style !== 0) {
      addShutteredWindow(-w * 0.3, 2.35, d / 2 + 0.03);
    }
    if (style !== 2) {
      addShutteredWindow(w * 0.3, 2.35, d / 2 + 0.03);
    }
    addShutteredWindow(-w / 2 - 0.03, 2.35, style === 2 ? 1.5 : 0, -Math.PI / 2);
    addShutteredWindow(w / 2 + 0.03, 2.35, 0, Math.PI / 2);

    // Upper gable glowing window
    const gableWin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 0.12), winMat);
    gableWin.position.set(0, h + 1.45, d / 2 + 0.52);
    house.add(gableWin);

    // Alternating RED & GREEN Christmas lights wrapping main eaves & porch (2 shared materials total!)
    const festiveBulbsMat: THREE.MeshStandardMaterial[] = [s.bulbRedMat, s.bulbGreenMat];

    // Front main eave string
    for (let i = 0; i < 13; i++) {
      const bx = -w * 0.52 + (i / 12) * w * 1.04;
      const bulb = new THREE.Mesh(s.bulbGeo, i % 2 === 0 ? s.bulbRedMat : s.bulbGreenMat);
      bulb.position.set(bx, 0.25 + h, d / 2 + 0.55);
      house.add(bulb);
    }

    // Porch trim string
    for (let i = 0; i < 7; i++) {
      const px = -1.85 + (i / 6) * 3.7;
      const bulb = new THREE.Mesh(s.bulbGeo, (i + idx) % 2 === 0 ? s.bulbGreenMat : s.bulbRedMat);
      bulb.position.set(px, 3.08, d / 2 + 2.3);
      house.add(bulb);
    }

    // Side eave bulbs
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const bz = -d * 0.42 + (i / 4) * d * 0.84;
        const bulb = new THREE.Mesh(s.bulbGeo, i % 2 === 0 ? s.bulbRedMat : s.bulbGreenMat);
        bulb.position.set(side * (w / 2 + 0.1), 0.25 + h, bz);
        house.add(bulb);
      }
    }

    // Snow-cleared cobblestone walkway leading straight forward from the porch
    const path = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 4.4), s.walkwayMat);
    path.position.set(0, 0.06, d / 2 + 3.5);
    house.add(path);

    // Lightweight additive red/green festive glow pool in front of porch (replaces expensive per-house PointLight!)
    const porchGlow = new THREE.Mesh(
      s.glowPlaneGeo,
      idx % 2 === 0 ? s.porchGlowRedMat : s.porchGlowGreenMat,
    );
    porchGlow.rotation.x = -Math.PI / 2;
    porchGlow.scale.set(11.5, 11.5, 1);
    porchGlow.position.set(0, 0.11, d / 2 + 2.35);
    house.add(porchGlow);
    const porchLight: THREE.PointLight | null = null;

    // Back-door distraction bell mounted on a post behind the house
    const bellMesh = createBackBell();
    bellMesh.position.set(0, 0, -d / 2 - 1.35);
    house.add(bellMesh);

    // Compute world coordinates for door, delivery point, back bell, and AABB collider
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const fwdX = sinR;
    const fwdZ = cosR;

    const worldX = worldCenter.x + lx;
    const worldZ = worldCenter.z + lz;
    const doorPos = new THREE.Vector3(
      worldX + fwdX * (d / 2 + 1.05),
      0.32,
      worldZ + fwdZ * (d / 2 + 1.05),
    );
    const deliveryPoint = new THREE.Vector3(
      worldX + fwdX * (d / 2 + 3.1),
      0,
      worldZ + fwdZ * (d / 2 + 3.1),
    );
    const backBellPoint = new THREE.Vector3(
      worldX - fwdX * (d / 2 + 1.8),
      0,
      worldZ - fwdZ * (d / 2 + 1.8),
    );

    const halfExtentX = (Math.abs(cosR) * w + Math.abs(sinR) * d) * 0.5 + 0.35;
    const halfExtentZ = (Math.abs(sinR) * w + Math.abs(cosR) * d) * 0.5 + 0.35;

    return {
      mesh: house,
      data: {
        id: `house-${idx}`,
        index: idx,
        position: new THREE.Vector3(worldX, 0, worldZ),
        rotationY: rotY,
        deliveryPoint,
        backBellPoint,
        bellMesh,
        bellRingTimer: 0,
        doorPos,
        box: {
          minX: worldX - halfExtentX,
          maxX: worldX + halfExtentX,
          minY: 0,
          maxY: h + 3.2,
          minZ: worldZ - halfExtentZ,
          maxZ: worldZ + halfExtentZ,
          type: 'house',
        },
        delivered: false,
        porchLight,
        festiveBulbsMat,
        welcomeMatMat,
        giftMesh: null,
        giftAnimProgress: 0,
      },
    };
  }

  private addGardenFence(
    parent: THREE.Group,
    hx: number,
    hz: number,
    rotY: number,
  ): void {
    const fg = new THREE.Group();
    fg.position.set(hx, 0, hz);
    fg.rotation.y = rotY;
    const { fenceMat, fenceRailGeo, picketGeo } = this.shared;

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(fenceRailGeo, fenceMat);
      rail.position.set(side * 3.3, 0.65, 6.2);
      fg.add(rail);
      for (let i = 0; i < 6; i++) {
        const picket = new THREE.Mesh(picketGeo, fenceMat);
        picket.position.set(side * (1.7 + i * 0.62), 0.5, 6.2);
        fg.add(picket);
      }
    }
    parent.add(fg);
  }

  /**
   * Spawns a physical wrapped gift box on a house porch when Santa delivers.
   */
  public spawnDeliveredGift(house: HouseData): THREE.Group {
    const gift = createGiftBox(this.textures, {
      w: 0.68,
      h: 0.52,
      d: 0.64,
      wrapIndex: house.index % this.textures.giftWraps.length,
    });
    gift.position.set(
      house.doorPos.x + Math.cos(house.rotationY) * 0.45,
      house.doorPos.y,
      house.doorPos.z - Math.sin(house.rotationY) * 0.45,
    );
    gift.rotation.y = house.rotationY + 0.25;
    gift.scale.set(0.01, 0.01, 0.01);
    house.giftMesh = gift;
    house.giftAnimProgress = 0;
    return gift;
  }
}
