import * as THREE from 'three';
import type { ProceduralTextures } from './textures';

export interface GiftBoxOptions {
  w?: number;
  h?: number;
  d?: number;
  wrapIndex?: number;
  ribbonColor?: number;
}

export function createGiftBox(
  textures: ProceduralTextures,
  opts: GiftBoxOptions = {},
): THREE.Group {
  const w = opts.w ?? 0.56;
  const h = opts.h ?? 0.44;
  const d = opts.d ?? 0.56;
  const wrapIdx = opts.wrapIndex ?? Math.floor(Math.random() * textures.giftWraps.length);
  const ribbonColor = opts.ribbonColor ?? (wrapIdx === 1 ? 0xd93838 : 0xf4c961);

  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: textures.giftWraps[wrapIdx % textures.giftWraps.length],
    roughness: 0.62,
    metalness: 0.08,
  });
  const lidMat = new THREE.MeshStandardMaterial({
    map: textures.giftWraps[wrapIdx % textures.giftWraps.length],
    roughness: 0.56,
    metalness: 0.1,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.28,
    metalness: 0.65,
    emissive: ribbonColor,
    emissiveIntensity: 0.12,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), lidMat);
  lid.position.y = h - 0.02;
  lid.castShadow = true;
  g.add(lid);

  const ribX = new THREE.Mesh(new THREE.BoxGeometry(w + 0.055, h + 0.03, 0.075), ribbonMat);
  ribX.position.y = h / 2 + 0.015;
  g.add(ribX);

  const ribZ = new THREE.Mesh(new THREE.BoxGeometry(0.075, h + 0.03, d + 0.055), ribbonMat);
  ribZ.position.y = h / 2 + 0.015;
  g.add(ribZ);

  // Sculpted bow loops
  const bowGeo = new THREE.TorusGeometry(0.085, 0.022, 6, 12);
  for (let i = 0; i < 4; i++) {
    const loop = new THREE.Mesh(bowGeo, ribbonMat);
    loop.position.y = h + 0.08;
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    loop.rotation.y = angle;
    loop.rotation.x = Math.PI / 3;
    loop.position.x = Math.cos(angle) * 0.055;
    loop.position.z = Math.sin(angle) * 0.055;
    g.add(loop);
  }

  return g;
}

export interface SleighCockpitHandles {
  group: THREE.Group;
  bulbMaterials: THREE.MeshStandardMaterial[];
  lanternLight: THREE.PointLight;
}

/**
 * First-person decorated sleigh cockpit attached in front of/below the flight camera.
 */
export function createSleighCockpit(textures: ProceduralTextures): SleighCockpitHandles {
  const group = new THREE.Group();

  const crimsonLacquer = new THREE.MeshPhysicalMaterial({
    color: 0x8f1822,
    roughness: 0.28,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
  });
  const darkWood = new THREE.MeshStandardMaterial({
    map: textures.woodDeck,
    bumpMap: textures.woodBump,
    bumpScale: 0.06,
    color: 0xb68d6f,
    roughness: 0.72,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdca94b,
    roughness: 0.22,
    metalness: 0.92,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x451f14,
    roughness: 0.68,
    metalness: 0.08,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x5c1118,
    roughness: 0.92,
    metalness: 0.0,
  });
  const garlandMat = new THREE.MeshStandardMaterial({
    color: 0x16422d,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Floorboard deck
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 2.2), darkWood);
  floor.position.set(0, -1.06, -0.9);
  group.add(floor);

  // Curved side walls (left & right)
  const sideShape = new THREE.Shape();
  sideShape.moveTo(-1.1, 0);
  sideShape.lineTo(1.1, 0);
  sideShape.quadraticCurveTo(1.25, 0.35, 1.0, 0.68);
  sideShape.quadraticCurveTo(0.45, 0.52, 0.0, 0.44);
  sideShape.quadraticCurveTo(-0.55, 0.42, -0.95, 0.78);
  sideShape.lineTo(-1.1, 0);

  const sideGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });

  const leftSide = new THREE.Mesh(sideGeo, crimsonLacquer);
  leftSide.rotation.y = Math.PI / 2;
  leftSide.position.set(-1.02, -1.04, -0.82);
  group.add(leftSide);

  const rightSide = new THREE.Mesh(sideGeo, crimsonLacquer);
  rightSide.rotation.y = Math.PI / 2;
  rightSide.position.set(0.93, -1.04, -0.82);
  group.add(rightSide);

  // Front curved cowling / dashboard
  const cowlGeo = new THREE.CylinderGeometry(1.06, 1.02, 0.56, 20, 1, false, Math.PI * 0.72, Math.PI * 0.56);
  const cowl = new THREE.Mesh(cowlGeo, crimsonLacquer);
  cowl.rotation.z = Math.PI / 2;
  cowl.rotation.y = Math.PI / 2;
  cowl.scale.set(1, 0.5, 1.05);
  cowl.position.set(0, -0.68, -1.52);
  group.add(cowl);

  // Solid front fascia panel so nothing clips through
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.54, 0.14), crimsonLacquer);
  fascia.position.set(0, -0.78, -1.78);
  fascia.rotation.x = -0.22;
  group.add(fascia);

  // Brass top rim curving across the bow
  const rimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.98, -0.58, -0.25),
    new THREE.Vector3(-0.98, -0.56, -1.15),
    new THREE.Vector3(-0.88, -0.45, -1.68),
    new THREE.Vector3(0, -0.36, -1.86),
    new THREE.Vector3(0.88, -0.45, -1.68),
    new THREE.Vector3(0.98, -0.56, -1.15),
    new THREE.Vector3(0.98, -0.58, -0.25),
  ]);
  const rimGeo = new THREE.TubeGeometry(rimCurve, 32, 0.045, 8, false);
  const rim = new THREE.Mesh(rimGeo, brassMat);
  group.add(rim);

  // Festive pine garland woven beneath the brass rim
  const garlandGeo = new THREE.TubeGeometry(rimCurve, 28, 0.068, 6, false);
  const garland = new THREE.Mesh(garlandGeo, garlandMat);
  garland.position.y = -0.075;
  garland.position.z = 0.02;
  group.add(garland);

  // Multicoloured twinkling Christmas bulbs along the sleigh rail
  const bulbColors = [0xff4b4b, 0xffd15c, 0x34d399, 0x60a5fa, 0xf472b6];
  const bulbGeo = new THREE.SphereGeometry(0.036, 8, 8);
  const bulbMaterials: THREE.MeshStandardMaterial[] = [];
  const bulbCount = 15;
  for (let i = 0; i < bulbCount; i++) {
    const t = 0.06 + (i / (bulbCount - 1)) * 0.88;
    const p = rimCurve.getPoint(t);
    const col = bulbColors[i % bulbColors.length];
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.1,
    });
    bulbMaterials.push(mat);
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.set(p.x * 0.96, p.y - 0.035, p.z + 0.065);
    group.add(bulb);
  }

  // Brass front lantern hood ornament
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.16, 8), brassMat);
  lanternBase.position.set(0, -0.28, -1.86);
  group.add(lanternBase);
  const lanternGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 10, 10),
    new THREE.MeshStandardMaterial({
      color: 0xffe6a6,
      emissive: 0xffc660,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    }),
  );
  lanternGlass.position.set(0, -0.17, -1.86);
  group.add(lanternGlass);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.08, 8), brassMat);
  lanternCap.position.set(0, -0.09, -1.86);
  group.add(lanternCap);

  // Brass dashboard trim & cozy velvet pad
  const dashPad = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.22), velvetMat);
  dashPad.position.set(0, -0.52, -1.66);
  group.add(dashPad);

  // Leather reins stretching ahead slightly
  for (const side of [-1, 1]) {
    const reinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.26, -0.54, -1.48),
      new THREE.Vector3(side * 0.34, -0.44, -2.2),
      new THREE.Vector3(side * 0.42, -0.52, -3.4),
    ]);
    const rein = new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 12, 0.015, 6, false), leatherMat);
    group.add(rein);
  }

  // Visible curved gold runner tips at far front-left and front-right
  for (const side of [-1, 1]) {
    const runnerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.12, -1.16, -0.5),
      new THREE.Vector3(side * 1.12, -1.12, -1.9),
      new THREE.Vector3(side * 1.08, -0.82, -2.65),
      new THREE.Vector3(side * 1.06, -0.5, -2.48),
    ]);
    const runner = new THREE.Mesh(
      new THREE.TubeGeometry(runnerCurve, 18, 0.036, 8, false),
      brassMat,
    );
    group.add(runner);
  }

  // Stack of wrapped presents visibly tucked beside Santa on both sides
  const giftPlacements: Array<{ x: number; y: number; z: number; rx: number; ry: number; rz: number; opts: GiftBoxOptions }> = [
    { x: 0.64, y: -0.92, z: -1.16, rx: 0, ry: -0.25, rz: 0.04, opts: { w: 0.36, h: 0.28, d: 0.34, wrapIndex: 0 } },
    { x: 0.68, y: -0.64, z: -1.2, rx: 0.04, ry: 0.4, rz: -0.05, opts: { w: 0.24, h: 0.19, d: 0.24, wrapIndex: 1 } },
    { x: -0.66, y: -0.92, z: -1.18, rx: 0, ry: 0.32, rz: -0.03, opts: { w: 0.34, h: 0.26, d: 0.32, wrapIndex: 2 } },
    { x: -0.64, y: -0.66, z: -1.22, rx: -0.03, ry: -0.35, rz: 0.04, opts: { w: 0.22, h: 0.18, d: 0.22, wrapIndex: 3 } },
    { x: 0.52, y: -0.92, z: -1.48, rx: 0, ry: 0.12, rz: 0, opts: { w: 0.28, h: 0.24, d: 0.26, wrapIndex: 1 } },
  ];
  for (const gp of giftPlacements) {
    const gift = createGiftBox(textures, gp.opts);
    gift.position.set(gp.x, gp.y, gp.z);
    gift.rotation.set(gp.rx, gp.ry, gp.rz);
    group.add(gift);
  }

  // Warm local sleigh lantern light illuminating the cockpit & gifts
  const lanternLight = new THREE.PointLight(0xffcb78, 2.2, 6.5, 1.8);
  lanternLight.position.set(0, -0.1, -1.25);
  group.add(lanternLight);

  return { group, bulbMaterials, lanternLight };
}

/**
 * Exterior parked sleigh model placed in the village meadow & used on the homepage diorama.
 */
export function createExteriorSleigh(textures: ProceduralTextures): {
  group: THREE.Group;
  bulbMaterials: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();

  const crimson = new THREE.MeshPhysicalMaterial({
    color: 0x991822,
    roughness: 0.26,
    metalness: 0.14,
    clearcoat: 0.9,
    clearcoatRoughness: 0.18,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xe0ae4c,
    roughness: 0.2,
    metalness: 0.92,
  });
  const velvet = new THREE.MeshStandardMaterial({
    color: 0x4b0f16,
    roughness: 0.92,
    metalness: 0.0,
  });
  const darkWood = new THREE.MeshStandardMaterial({
    map: textures.woodDeck,
    bumpMap: textures.woodBump,
    bumpScale: 0.06,
    color: 0xb68d6f,
    roughness: 0.78,
    metalness: 0.04,
  });

  // Curved runners resting on y = 0
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.95, 0.08, 1.9),
      new THREE.Vector3(side * 0.95, 0.08, -1.1),
      new THREE.Vector3(side * 0.95, 0.25, -2.0),
      new THREE.Vector3(side * 0.95, 0.82, -2.45),
      new THREE.Vector3(side * 0.95, 1.08, -2.05),
    ]);
    const runner = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.055, 8, false), brass);
    runner.castShadow = true;
    group.add(runner);

    // Runner struts
    for (const sz of [-0.9, 0.3, 1.35]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.62, 6), brass);
      strut.position.set(side * 0.92, 0.36, sz);
      strut.castShadow = true;
      group.add(strut);
    }
  }

  // Body hull using ExtrudeGeometry
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.85, 0.55);
  hullShape.lineTo(1.75, 0.55);
  hullShape.quadraticCurveTo(2.1, 1.25, 1.65, 1.95);
  hullShape.quadraticCurveTo(1.05, 1.75, 0.55, 1.22);
  hullShape.lineTo(-0.9, 1.22);
  hullShape.quadraticCurveTo(-1.65, 1.5, -2.05, 1.92);
  hullShape.quadraticCurveTo(-2.15, 1.15, -1.85, 0.55);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  hullGeo.center();
  const hull = new THREE.Mesh(hullGeo, crimson);
  hull.rotation.y = Math.PI / 2;
  hull.position.y = 1.24;
  hull.castShadow = true;
  hull.receiveShadow = true;
  group.add(hull);

  // Dark wooden deck & plush seat bench
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 0.72), velvet);
  seat.position.set(0, 1.22, 0.35);
  group.add(seat);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.62, 0.22), velvet);
  backrest.position.set(0, 1.56, 0.72);
  backrest.rotation.x = -0.15;
  group.add(backrest);

  // Brass side rails
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 3.2), brass);
    rail.position.set(side * 0.9, 1.55, -0.05);
    group.add(rail);
  }

  // Gift pile inside the rear cargo bay
  const giftSpecs: Array<[number, number, number, number, number, number, number]> = [
    [-0.36, 1.26, 1.22, 0.62, 0.48, 0.56, 0],
    [0.34, 1.26, 1.18, 0.54, 0.44, 0.52, 1],
    [0.02, 1.72, 1.26, 0.48, 0.38, 0.44, 2],
    [-0.28, 1.26, -0.45, 0.44, 0.34, 0.4, 3],
    [0.32, 1.26, -0.35, 0.38, 0.3, 0.36, 1],
  ];
  for (const [x, y, z, w, h, d, idx] of giftSpecs) {
    const gift = createGiftBox(textures, { w, h, d, wrapIndex: idx });
    gift.position.set(x, y, z);
    gift.rotation.y = (idx - 1.5) * 0.35;
    group.add(gift);
  }

  // Burlap sack leaning behind the bench
  const sack = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.92 }),
  );
  sack.scale.set(1, 1.25, 0.85);
  sack.position.set(-0.35, 1.65, 1.05);
  group.add(sack);

  // Wooden crossbar pole
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.85, 6), darkWood);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 0.62, -2.05);
  group.add(crossbar);

  // Glowing multicoloured Christmas bulbs along sides
  const bulbColors = [0xff4b4b, 0xffd15c, 0x34d399, 0x60a5fa, 0xf472b6];
  const bulbGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const bulbMaterials: THREE.MeshStandardMaterial[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const col = bulbColors[(i + (side > 0 ? 2 : 0)) % bulbColors.length];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.9,
        roughness: 0.18,
      });
      bulbMaterials.push(mat);
      const b = new THREE.Mesh(bulbGeo, mat);
      b.position.set(side * 0.95, 1.54 + Math.sin(i * 1.1) * 0.08, -1.35 + i * 0.56);
      group.add(b);
    }
  }

  // Soft warm lantern light & contact shadow
  const lamp = new THREE.PointLight(0xffcb78, 3.8, 13, 1.6);
  lamp.position.set(0, 2.2, -1.6);
  group.add(lamp);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 6.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  return { group, bulbMaterials };
}

/**
 * Composite snow-dusted Christmas spruce tree with ornaments (bottom-center pivot).
 */
export function createChristmasTree(scale = 1, decorated = true): THREE.Group {
  const g = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2 * scale, 0.3 * scale, 1.2 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x422a1b, roughness: 0.92 }),
  );
  trunk.position.y = 0.6 * scale;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: decorated ? 0x114029 : 0x0e3322,
    roughness: 0.85,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xdce8f8,
    roughness: 0.88,
  });

  const tiers = [
    { r: 1.75, h: 2.1, y: 1.9 },
    { r: 1.38, h: 1.85, y: 3.15 },
    { r: 0.98, h: 1.55, y: 4.25 },
    { r: 0.56, h: 1.2, y: 5.15 },
  ];
  for (const tier of tiers) {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(tier.r * scale, tier.h * scale, 7),
      foliageMat,
    );
    cone.position.y = tier.y * scale;
    g.add(cone);

    const snow = new THREE.Mesh(
      new THREE.ConeGeometry(tier.r * 0.72 * scale, tier.h * 0.44 * scale, 7),
      snowCapMat,
    );
    snow.position.y = (tier.y + tier.h * 0.28) * scale;
    g.add(snow);
  }

  if (decorated) {
    const colors = [0xff4b4b, 0xffd15c, 0x60a5fa, 0xf472b6];
    const orbGeo = new THREE.SphereGeometry(0.11 * scale, 5, 5);
    const orbMats = colors.map((col) => new THREE.MeshBasicMaterial({ color: col }));
    for (let i = 0; i < 8; i++) {
      const tierIdx = i % 3;
      const tier = tiers[tierIdx];
      const ang = i * 2.1 + tierIdx;
      const r = tier.r * 0.68 * scale;
      const orb = new THREE.Mesh(orbGeo, orbMats[i % orbMats.length]);
      orb.position.set(Math.cos(ang) * r, (tier.y - 0.35) * scale, Math.sin(ang) * r);
      g.add(orb);
    }

    // Golden star topper
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28 * scale, 0),
      new THREE.MeshBasicMaterial({ color: 0xffde70 }),
    );
    star.position.y = 5.9 * scale;
    g.add(star);
  }

  return g;
}

/**
 * Vintage wrought-iron village streetlight with warm lantern glow.
 */
export function createStreetlight(includePointLight = false): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.45,
    metalness: 0.8,
  });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.45, 8), ironMat);
  base.position.y = 0.225;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 3.8, 6), ironMat);
  pole.position.y = 2.2;
  g.add(pole);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.16, 6), ironMat);
  collar.position.y = 4.1;
  g.add(collar);

  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.15, 0.46, 6),
    new THREE.MeshBasicMaterial({ color: 0xffcb78 }),
  );
  glass.position.y = 4.4;
  g.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 6), ironMat);
  cap.position.y = 4.74;
  g.add(cap);

  // Festive red bow wreath accent on the post
  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.06, 5, 10),
    new THREE.MeshStandardMaterial({ color: 0x14452b, roughness: 0.85 }),
  );
  wreath.position.set(0, 3.2, 0.1);
  g.add(wreath);

  if (includePointLight) {
    // Key central streetlights keep real illumination; others use cheap additive ground glow decals
    const light = new THREE.PointLight(0xffa947, 18, 28, 1.65);
    light.position.y = 4.3;
    g.add(light);
  }

  return g;
}

/**
 * Cheerful snowman with scarf, carrot nose, coal eyes, and top hat.
 */
export function createSnowman(): THREE.Group {
  const g = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xe3edf8, roughness: 0.86 });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.7 });
  const scarfMat = new THREE.MeshStandardMaterial({ color: 0xb9222a, roughness: 0.88 });

  const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), snowMat);
  bottom.position.y = 0.48;
  g.add(bottom);

  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), snowMat);
  mid.position.y = 1.24;
  g.add(mid);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), snowMat);
  head.position.y = 1.82;
  g.add(head);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 6, 14), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.58;
  g.add(scarf);

  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.28, 7),
    new THREE.MeshStandardMaterial({ color: 0xea6a24, roughness: 0.7 }),
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.82, 0.34);
  g.add(nose);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 10), coalMat);
  hatBrim.position.y = 2.08;
  g.add(hatBrim);
  const hatTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.36, 10), coalMat);
  hatTop.position.y = 2.28;
  g.add(hatTop);

  for (const sx of [-0.1, 0.1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), coalMat);
    eye.position.set(sx, 1.9, 0.26);
    g.add(eye);
  }

  return g;
}

/**
 * Composite stylized pedestrian villager in winter coat with warm lantern.
 */
export function createPedestrianMesh(seed: number): {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  lanternMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const coatPalette = [0x2a4365, 0x5c2b3a, 0x2f4f42, 0x4b3b52, 0x704224];
  const hatPalette = [0xb4232c, 0xdca94b, 0x2b6cb0, 0x1e6049];
  const coatColor = coatPalette[seed % coatPalette.length];
  const hatColor = hatPalette[(seed + 1) % hatPalette.length];

  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6bfa0, roughness: 0.72 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x231d19, roughness: 0.75 });
  const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.88 });

  // Legs pivoted at hip
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.82, 0);
  const lLegMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.74, 7), bootMat);
  lLegMesh.position.y = -0.37;
  leftLeg.add(lLegMesh);
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.26), bootMat);
  lBoot.position.set(0, -0.75, 0.05);
  leftLeg.add(lBoot);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.82, 0);
  const rLegMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.74, 7), bootMat);
  rLegMesh.position.y = -0.37;
  rightLeg.add(rLegMesh);
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.26), bootMat);
  rBoot.position.set(0, -0.75, 0.05);
  rightLeg.add(rBoot);
  group.add(rightLeg);

  // Coat torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.92, 9), coatMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  group.add(torso);

  // Scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 12), hatMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.6;
  group.add(scarf);

  // Head + knit beanie
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), skinMat);
  head.position.y = 1.82;
  group.add(head);

  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hatMat);
  hat.position.y = 1.86;
  group.add(hat);
  const pom = new THREE.Mesh(
    new THREE.SphereGeometry(0.065, 7, 7),
    new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.9 }),
  );
  pom.position.y = 2.1;
  group.add(pom);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.3, 1.5, 0);
  const lArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.62, 6), coatMat);
  lArmMesh.position.y = -0.28;
  leftArm.add(lArmMesh);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.3, 1.5, 0);
  const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.62, 6), coatMat);
  rArmMesh.position.y = -0.28;
  rightArm.add(rArmMesh);

  // Handheld warm brass lantern so pedestrians read clearly in the dark night
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0,
    emissive: 0xffb84d,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.18, 6), lanternMat);
  lantern.position.set(0, -0.62, 0.14);
  rightArm.add(lantern);
  group.add(rightArm);

  return { group, leftLeg, rightLeg, leftArm, rightArm, lanternMat };
}

/**
 * Small brass distraction bell mounted behind each house on a wooden post.
 */
export function createBackBell(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xf4c961,
    emissive: 0xc28725,
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.88,
  });

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.14), woodMat);
  post.position.y = 0.775;
  g.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.48), woodMat);
  arm.position.set(0, 1.48, 0.18);
  g.add(arm);

  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.24, 10), brassMat);
  bell.position.set(0, 1.32, 0.34);
  g.add(bell);

  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.045, 7, 7), brassMat);
  clapper.position.set(0, 1.18, 0.34);
  g.add(clapper);

  return g;
}

/**
 * Grand centerpiece Christmas tree with textured bark trunk, lush snow-dusted tiers,
 * warm spiraled fairy garlands, red/green/gold ornaments, and glowing star topper.
 */
export function createGiantChristmasTree(textures: ProceduralTextures): {
  group: THREE.Group;
  bulbMaterials: THREE.MeshStandardMaterial[];
} {
  const g = new THREE.Group();
  const bulbMaterials: THREE.MeshStandardMaterial[] = [];

  // Textured bark trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.85, 3.0, 10),
    new THREE.MeshStandardMaterial({
      map: textures.treeBark,
      roughness: 0.94,
    }),
  );
  trunk.position.y = 1.5;
  trunk.castShadow = true;
  g.add(trunk);

  // Decorative wooden planter skirt base
  const planter = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.35, 0.7, 10),
    new THREE.MeshStandardMaterial({
      map: textures.woodDeck,
      bumpMap: textures.woodBump,
      bumpScale: 0.08,
      roughness: 0.86,
    }),
  );
  planter.position.y = 0.35;
  g.add(planter);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x0f3b24, roughness: 0.86 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xadc4df, roughness: 0.9 });

  const tiers = [
    { r: 4.1, h: 3.4, y: 3.4 },
    { r: 3.4, h: 3.1, y: 5.4 },
    { r: 2.65, h: 2.8, y: 7.2 },
    { r: 1.95, h: 2.5, y: 8.85 },
    { r: 1.25, h: 2.2, y: 10.3 },
    { r: 0.65, h: 1.8, y: 11.45 },
  ];
  for (const tier of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 12), foliageMat);
    cone.position.y = tier.y;
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);

    const snow = new THREE.Mesh(new THREE.ConeGeometry(tier.r * 0.7, tier.h * 0.36, 12), snowMat);
    snow.position.y = tier.y + tier.h * 0.32;
    g.add(snow);
  }

  // Festive red, green, and warm gold lights sharing just 3 materials (instead of 42!)
  const colors = [0xff2e38, 0x22e066, 0xffd15c];
  const orbGeo = new THREE.SphereGeometry(0.18, 5, 5);
  for (const col of colors) {
    bulbMaterials.push(
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      }),
    );
  }
  for (let i = 0; i < 42; i++) {
    const frac = i / 41;
    const angle = frac * Math.PI * 10;
    const r = (1 - frac * 0.84) * 3.85;
    const y = 2.4 + frac * 9.0;
    const orb = new THREE.Mesh(orbGeo, bulbMaterials[i % bulbMaterials.length]);
    orb.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    g.add(orb);
  }

  // Glowing golden star topper
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe484 }),
  );
  star.position.y = 12.8;
  g.add(star);

  // Cozy warm pool around the giant tree base (1 key village PointLight)
  const treeLight = new THREE.PointLight(0xffb85c, 22, 30, 1.65);
  treeLight.position.y = 5.5;
  g.add(treeLight);

  return { group: g, bulbMaterials };
}

/**
 * Distinct brick-and-wood Police Station with alternating red & blue roof sirens.
 */
export function createPoliceStation(textures: ProceduralTextures): {
  group: THREE.Group;
  sirenRed: THREE.MeshStandardMaterial;
  sirenBlue: THREE.MeshStandardMaterial;
  lightRed: THREE.PointLight;
  lightBlue: THREE.PointLight;
} {
  const group = new THREE.Group();

  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.brickWall,
    color: 0x62708a,
    roughness: 0.88,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c44,
    roughness: 0.65,
    metalness: 0.2,
  });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0x9ab0c7, roughness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodDeck,
    roughness: 0.84,
  });

  // Main brick precinct hall
  const body = new THREE.Mesh(new THREE.BoxGeometry(11.5, 6.2, 8.2), brickMat);
  body.position.y = 3.1;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Parapet cornice & snow roof
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.7, 8.9), trimMat);
  parapet.position.y = 6.35;
  group.add(parapet);
  const snowRoof = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.3, 8.3), snowMat);
  snowRoof.position.y = 6.72;
  group.add(snowRoof);

  // Raised wooden entrance canopy & double doors
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 2.2), trimMat);
  canopy.position.set(0, 3.2, 5.1);
  group.add(canopy);
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 0.16), woodMat);
  door.position.set(0, 1.3, 4.15);
  group.add(door);

  // Subtle illuminated POLICE facade sign strip
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.75, 0.18),
    new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    }),
  );
  sign.position.set(0, 4.45, 4.18);
  group.add(sign);

  // Precinct windows (cool bluish glow distinguishing from warm homes)
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xaad4ff,
    emissive: 0x4b89dc,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  for (const wx of [-3.6, 3.6]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.6, 0.12), winMat);
    win.position.set(wx, 2.7, 4.12);
    group.add(win);
  }

  // Rooftop police siren bar (red & blue)
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.22, 0.6), trimMat);
  barBase.position.set(0, 6.95, 2.8);
  group.add(barBase);

  const sirenRed = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xff2222,
    emissiveIntensity: 2.5,
    roughness: 0.18,
  });
  const sirenBlue = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 2.5,
    roughness: 0.18,
  });
  const redDome = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.55), sirenRed);
  redDome.position.set(-0.72, 7.25, 2.8);
  group.add(redDome);
  const blueDome = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.55), sirenBlue);
  blueDome.position.set(0.72, 7.25, 2.8);
  group.add(blueDome);

  const lightRed = new THREE.PointLight(0xff3030, 14, 22, 1.8);
  lightRed.position.set(0, 7.6, 3.8);
  group.add(lightRed);

  // Reuse lightRed as a single alternating siren light (halves PointLight shader cost!)
  return { group, sirenRed, sirenBlue, lightRed, lightBlue: lightRed };
}

/**
 * Uniformed police officer mesh who runs out of the station if Santa enters the red zone.
 */
export function createPoliceOfficerMesh(): {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  sirenMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x10203a, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6bfa0, roughness: 0.7 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.65 });
  const badgeMat = new THREE.MeshStandardMaterial({
    color: 0xffd75e,
    metalness: 0.9,
    roughness: 0.22,
  });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, 0.85, 0);
  const lLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.78, 7), navyMat);
  lLeg.position.y = -0.39;
  leftLeg.add(lLeg);
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.28), bootMat);
  lBoot.position.set(0, -0.78, 0.05);
  leftLeg.add(lBoot);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, 0.85, 0);
  const rLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.78, 7), navyMat);
  rLeg.position.y = -0.39;
  rightLeg.add(rLeg);
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.28), bootMat);
  rBoot.position.set(0, -0.78, 0.05);
  rightLeg.add(rBoot);
  group.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.96, 9), navyMat);
  torso.position.y = 1.24;
  group.add(torso);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), badgeMat);
  badge.position.set(-0.12, 1.44, 0.29);
  group.add(badge);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), skinMat);
  head.position.y = 1.9;
  group.add(head);

  const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 10), navyMat);
  capBrim.position.set(0, 2.04, 0.04);
  group.add(capBrim);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.2, 10), navyMat);
  capTop.position.y = 2.15;
  group.add(capTop);

  // Bright shoulder beacon flashing red/blue while chasing
  const sirenMat = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xff2222,
    emissiveIntensity: 3.0,
    roughness: 0.15,
  });
  const shoulderLight = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 7), sirenMat);
  shoulderLight.position.set(0.28, 1.66, 0.12);
  group.add(shoulderLight);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34, 1.54, 0);
  const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.66, 6), navyMat);
  lArm.position.y = -0.3;
  leftArm.add(lArm);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.34, 1.54, 0);
  const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.66, 6), navyMat);
  rArm.position.y = -0.3;
  rightArm.add(rArm);
  // Flashlight held forward (unlit glowing lens avoids 5 extra PointLights!)
  const torch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.035, 0.22, 5),
    new THREE.MeshBasicMaterial({ color: 0xe6f4ff }),
  );
  torch.rotation.x = Math.PI / 2;
  torch.position.set(0, -0.58, 0.16);
  rightArm.add(torch);
  group.add(rightArm);

  return { group, leftLeg, rightLeg, leftArm, rightArm, sirenMat };
}
