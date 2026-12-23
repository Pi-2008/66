import * as THREE from 'three';
import type { BoxObstacle, HighRiseData, StormCloudData } from './types';
import type { ProceduralTextures } from './textures';

/**
 * Generates the distant illuminated night city ground carpet (using InstancedMesh
 * for low draw calls on integrated GPUs) plus procedural flight corridors with
 * high-rise buildings and dynamic drifting storm clouds.
 */
export class CityAndObstacleSystem {
  public group = new THREE.Group();
  public corridorGroup = new THREE.Group();
  public clouds: StormCloudData[] = [];
  public highRises: HighRiseData[] = [];

  private textures: ProceduralTextures;
  private disposed = false;
  private skyGlowMat: THREE.MeshStandardMaterial[] = [];

  constructor(textures: ProceduralTextures) {
    this.textures = textures;
    this.group.add(this.corridorGroup);
    this.buildDistantCityCarpet();
  }

  /**
   * Instanced low-rise illuminated residential houses and city blocks far below
   * so looking down from the sleigh reveals a rich glowing Christmas landscape.
   */
  private buildDistantCityCarpet(): void {
    const houseCount = 420;
    const bodyGeo = new THREE.BoxGeometry(1, 1, 1);
    const roofGeo = new THREE.ConeGeometry(0.82, 0.72, 4);
    roofGeo.rotateY(Math.PI / 4);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffba5c,
      emissiveIntensity: 0.28,
      roughness: 0.78,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xd0dfef,
      roughness: 0.9,
    });

    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, houseCount);
    const roofs = new THREE.InstancedMesh(roofGeo, roofMat, houseCount);

    const windowDotGeo = new THREE.BoxGeometry(0.32, 0.28, 1.04);
    const windowDotMat = new THREE.MeshBasicMaterial({ color: 0xffd782 });
    const windows = new THREE.InstancedMesh(windowDotGeo, windowDotMat, houseCount);

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const palette = [0x334155, 0x3f3347, 0x2c3f4d, 0x4b3832, 0x293548];

    let placed = 0;
    for (let i = 0; i < houseCount * 2 && placed < houseCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 85 + Math.random() * 520;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const w = 6 + Math.random() * 7;
      const h = 4 + Math.random() * 8;
      const d = 6 + Math.random() * 7;
      const rot = (Math.floor(Math.random() * 4) * Math.PI) / 2;

      dummy.position.set(x, h / 2, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      bodies.setMatrixAt(placed, dummy.matrix);
      tint.setHex(palette[placed % palette.length]);
      bodies.setColorAt(placed, tint);

      dummy.position.set(x, h + h * 0.28, z);
      dummy.scale.set(w * 1.06, Math.max(2.6, h * 0.72), d * 1.06);
      dummy.updateMatrix();
      roofs.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(x, h * 0.56, z);
      dummy.scale.set(w * 0.65, h * 0.4, d);
      dummy.updateMatrix();
      windows.setMatrixAt(placed, dummy.matrix);

      placed++;
    }
    bodies.instanceMatrix.needsUpdate = true;
    roofs.instanceMatrix.needsUpdate = true;
    windows.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
    bodies.computeBoundingSphere();
    roofs.computeBoundingSphere();
    windows.computeBoundingSphere();

    this.group.add(bodies, roofs, windows);

    // Subtle glowing amber street-light strips far below forming a city grid
    const lampCount = 260;
    const lampGeo = new THREE.SphereGeometry(0.65, 5, 5);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd07b });
    const lamps = new THREE.InstancedMesh(lampGeo, lampMat, lampCount);
    const lampColor = new THREE.Color();
    const lampPalette = [0xffcf78, 0xff9b6a, 0x99f6e4, 0xff6b6b];
    for (let i = 0; i < lampCount; i++) {
      const gx = (Math.floor(Math.random() * 30) - 15) * 32 + (Math.random() - 0.5) * 6;
      const gz = (Math.floor(Math.random() * 30) - 15) * 32 + (Math.random() - 0.5) * 6;
      dummy.position.set(gx, 2.2, gz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lamps.setMatrixAt(i, dummy.matrix);
      lampColor.setHex(lampPalette[i % lampPalette.length]);
      lamps.setColorAt(i, lampColor);
    }
    lamps.instanceMatrix.needsUpdate = true;
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
    lamps.computeBoundingSphere();
    this.group.add(lamps);

    // Scatter distant instanced evergreen silhouettes on outer hills
    const pineCount = 220;
    const pineGeo = new THREE.ConeGeometry(3.2, 11, 6);
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x0e2f20, roughness: 0.92 });
    const pines = new THREE.InstancedMesh(pineGeo, pineMat, pineCount);
    for (let i = 0; i < pineCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 130 + Math.random() * 440;
      const s = 0.75 + Math.random() * 0.9;
      dummy.position.set(Math.cos(a) * r, 5.2 * s, Math.sin(a) * r);
      dummy.rotation.set(0, Math.random() * Math.PI, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      pines.setMatrixAt(i, dummy.matrix);
    }
    pines.instanceMatrix.needsUpdate = true;
    pines.computeBoundingSphere();
    this.group.add(pines);
  }

  /**
   * Re-generates procedural high-rise buildings and storm clouds along the flight
   * corridor between `startPos` and `targetPos`. Clearances stay generous & fair.
   */
  public populateFlightCorridor(
    startPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    difficulty: number,
  ): void {
    // Clear and dispose previous corridor objects to keep memory flat across flights
    while (this.corridorGroup.children.length > 0) {
      const child = this.corridorGroup.children[0];
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        } else if (obj instanceof THREE.Sprite) {
          obj.material.dispose();
        }
      });
      this.corridorGroup.remove(child);
    }
    this.highRises = [];
    this.clouds = [];
    this.skyGlowMat = [];

    const dir = new THREE.Vector3(targetPos.x - startPos.x, 0, targetPos.z - startPos.z);
    const totalDist = Math.max(120, dir.length());
    dir.normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);

    const facadeMats = this.textures.skyscraperWindows.map(
      (tex) =>
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xffd590,
          emissiveIntensity: 0.72,
          roughness: 0.42,
          metalness: 0.35,
        }),
    );
    const roofTrimMat = new THREE.MeshStandardMaterial({
      color: 0x2a364e,
      roughness: 0.55,
      metalness: 0.5,
    });
    const snowRoofMat = new THREE.MeshStandardMaterial({
      color: 0xdbe8f8,
      roughness: 0.88,
    });
    const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xff4444 });
    const beaconGoldMat = new THREE.MeshBasicMaterial({ color: 0xffd666 });

    // Generate high-rise towers framing and intruding into the longer flight corridor
    const numRows = Math.min(13, Math.max(8, Math.floor(totalDist / 52)));
    for (let r = 0; r < numRows; r++) {
      const t = 0.11 + (r / Math.max(1, numRows - 1)) * 0.76;
      const center = new THREE.Vector3(
        startPos.x + dir.x * totalDist * t,
        0,
        startPos.z + dir.z * totalDist * t,
      );

      // Build 3-4 skyscrapers across each slice with guaranteed flyable lanes
      const countInRow = 3 + (r % 2);
      const safeLaneOffset = (Math.random() - 0.5) * 44;

      for (let b = 0; b < countInRow; b++) {
        let lateral = -105 + b * (210 / (countInRow - 1)) + (Math.random() - 0.5) * 26;
        if (Math.abs(lateral - safeLaneOffset) < 22) {
          lateral += lateral >= safeLaneOffset ? 26 : -26;
        }
        const bx = center.x + right.x * lateral;
        const bz = center.z + right.z * lateral;

        // Avoid blocking landing zone or starting point
        if (
          Math.hypot(bx - targetPos.x, bz - targetPos.z) < 88 ||
          Math.hypot(bx - startPos.x, bz - startPos.z) < 62
        ) {
          continue;
        }

        const w = 14 + Math.random() * 14;
        const d = 14 + Math.random() * 14;
        const h = 44 + Math.random() * (46 + Math.min(difficulty, 4) * 5);

        const building = new THREE.Group();
        building.position.set(bx, 0, bz);

        const mat = facadeMats[(r + b) % facadeMats.length];

        // Podium base
        const podiumH = Math.min(12, h * 0.22);
        const podium = new THREE.Mesh(
          new THREE.BoxGeometry(w * 1.18, podiumH, d * 1.18),
          roofTrimMat,
        );
        podium.position.y = podiumH / 2;
        building.add(podium);

        // Main tower shaft
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        shaft.position.y = h / 2;
        shaft.castShadow = false;
        shaft.receiveShadow = true;
        building.add(shaft);

        // Upper architectural setback
        const capW = w * 0.72;
        const capD = d * 0.72;
        const capH = 6 + Math.random() * 10;
        const setback = new THREE.Mesh(new THREE.BoxGeometry(capW, capH, capD), mat);
        setback.position.y = h + capH / 2;
        building.add(setback);

        // Snow-dusted roof lip
        const snowCap = new THREE.Mesh(
          new THREE.BoxGeometry(capW + 0.6, 0.8, capD + 0.6),
          snowRoofMat,
        );
        snowCap.position.y = h + capH + 0.35;
        building.add(snowCap);

        // Spire + aviation warning beacon or festive rooftop glow
        const spireH = 8 + Math.random() * 10;
        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.45, spireH, 6),
          roofTrimMat,
        );
        spire.position.y = h + capH + spireH / 2;
        building.add(spire);

        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.75, 7, 7),
          (r + b) % 2 === 0 ? beaconRedMat : beaconGoldMat,
        );
        beacon.position.y = h + capH + spireH + 0.4;
        building.add(beacon);

        // Festive glowing cornice band near top so towers read dramatically against storm sky
        const trimBand = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5),
          (r + b) % 3 === 0 ? beaconGoldMat : beaconRedMat,
        );
        trimBand.position.y = h - 0.8;
        building.add(trimBand);

        this.corridorGroup.add(building);

        const totalH = h + capH;
        const box: BoxObstacle = {
          minX: bx - w / 2,
          maxX: bx + w / 2,
          minY: 0,
          maxY: totalH,
          minZ: bz - d / 2,
          maxZ: bz + d / 2,
          type: 'building',
        };
        this.highRises.push({ x: bx, z: bz, width: w, depth: d, height: totalH, box });
      }
    }

    // Add background skyline silhouettes ringing the outer city for epic depth
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.random() * 0.25;
      const dist = 360 + Math.random() * 200;
      const midX = (startPos.x + targetPos.x) * 0.5 + Math.cos(a) * dist;
      const midZ = (startPos.z + targetPos.z) * 0.5 + Math.sin(a) * dist;
      const w = 22 + Math.random() * 20;
      const d = 22 + Math.random() * 20;
      const h = 65 + Math.random() * 85;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[i % facadeMats.length]);
      mesh.position.set(midX, h / 2, midZ);
      this.corridorGroup.add(mesh);
    }

    // Generate dense dynamic storm cloud formations along the flight path
    const cloudCount = Math.min(28, 18 + difficulty * 3);
    for (let c = 0; c < cloudCount; c++) {
      const t = 0.14 + (c / Math.max(1, cloudCount - 1)) * 0.72;
      const lateral = (Math.random() - 0.5) * 165;
      const cy = 28 + Math.random() * 58;
      const cx = startPos.x + dir.x * totalDist * t + right.x * lateral;
      const cz = startPos.z + dir.z * totalDist * t + right.z * lateral;

      if (Math.hypot(cx - targetPos.x, cz - targetPos.z) < 62) continue;

      const cloudGroup = new THREE.Group();
      cloudGroup.position.set(cx, cy, cz);

      const puffMat = new THREE.MeshStandardMaterial({
        color: 0x3b4d6b,
        emissive: 0x162440,
        emissiveIntensity: 0.35,
        roughness: 0.96,
        transparent: true,
        opacity: 0.86,
      });
      const lightMatList: THREE.MeshStandardMaterial[] = [puffMat];
      this.skyGlowMat.push(puffMat);

      const puffCount = 5 + Math.floor(Math.random() * 4);
      const scaleMul = 0.85 + Math.random() * 0.55;
      for (let p = 0; p < puffCount; p++) {
        const pr = (7 + Math.random() * 6.5) * scaleMul;
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(pr, 1), puffMat);
        puff.scale.set(1.25, 0.62, 1.05);
        puff.position.set(
          (Math.random() - 0.5) * 20 * scaleMul,
          (Math.random() - 0.5) * 5.5 * scaleMul,
          (Math.random() - 0.5) * 14 * scaleMul,
        );
        puff.rotation.set(Math.random(), Math.random(), Math.random());
        cloudGroup.add(puff);
      }

      // Soft billowing dark underside sprite for atmospheric storm depth
      const spriteMat = new THREE.SpriteMaterial({
        map: this.textures.cloudPuff,
        color: 0x2a3b58,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(34 * scaleMul, 18 * scaleMul, 1);
      sprite.position.y = -2 * scaleMul;
      cloudGroup.add(sprite);

      this.corridorGroup.add(cloudGroup);

      const basePos = new THREE.Vector3(cx, cy, cz);
      this.clouds.push({
        id: c,
        mesh: cloudGroup,
        position: basePos.clone(),
        basePosition: basePos,
        radiusX: 16 * scaleMul,
        radiusY: 7.5 * scaleMul,
        radiusZ: 12 * scaleMul,
        driftSpeed: 0.35 + Math.random() * 0.5,
        driftRange: 14 + Math.random() * 20,
        driftPhase: Math.random() * Math.PI * 2,
        driftAxis: c % 2 === 0 ? 'x' : 'z',
        lightMat: lightMatList,
        flashIntensity: 0,
        cooldown: 0,
      });
    }
  }

  public triggerCloudLightning(): THREE.Vector3 | null {
    if (this.clouds.length === 0) return null;
    const cloud = this.clouds[Math.floor(Math.random() * this.clouds.length)];
    cloud.flashIntensity = 1.0;
    return cloud.position.clone();
  }

  public update(dt: number, elapsed: number): void {
    for (const c of this.clouds) {
      const offset = Math.sin(elapsed * c.driftSpeed + c.driftPhase) * c.driftRange;
      if (c.driftAxis === 'x') {
        c.position.x = c.basePosition.x + offset;
        c.position.z = c.basePosition.z;
      } else {
        c.position.z = c.basePosition.z + offset;
        c.position.x = c.basePosition.x;
      }
      c.position.y = c.basePosition.y + Math.sin(elapsed * 0.6 + c.driftPhase) * 1.4;
      c.mesh.position.copy(c.position);

      if (c.cooldown > 0) c.cooldown -= dt;
      if (c.flashIntensity > 0) {
        c.flashIntensity = Math.max(0, c.flashIntensity - dt * 2.8);
        for (const m of c.lightMat) {
          m.emissive.setHex(c.flashIntensity > 0.25 ? 0x9ac6ff : 0x162440);
          m.emissiveIntensity = 0.35 + c.flashIntensity * 2.4;
        }
      }
    }
  }

  /**
   * Checks collision between Santa's sleigh (radius ~3.2m) and buildings / storm clouds.
   */
  public checkSleighCollision(
    pos: THREE.Vector3,
    sleighRadius = 3.2,
  ): { type: 'building' | 'cloud'; push: THREE.Vector3 } | null {
    // 1. Check high-rise AABBs
    for (const hr of this.highRises) {
      const b = hr.box;
      const clampedX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const clampedY = Math.max(b.minY, Math.min(pos.y, b.maxY));
      const clampedZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));

      const dx = pos.x - clampedX;
      const dy = pos.y - clampedY;
      const dz = pos.z - clampedZ;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq < sleighRadius * sleighRadius) {
        const push = new THREE.Vector3(dx, dy * 0.5, dz);
        if (push.lengthSq() < 0.001) {
          push.set(pos.x - hr.x, 0.3, pos.z - hr.z);
        }
        push.normalize().multiplyScalar(5.5);
        return { type: 'building', push };
      }
    }

    // 2. Check storm clouds (ellipsoids)
    for (const c of this.clouds) {
      if (c.cooldown > 0) continue;
      const nx = (pos.x - c.position.x) / (c.radiusX + sleighRadius * 0.4);
      const ny = (pos.y - c.position.y) / (c.radiusY + sleighRadius * 0.4);
      const nz = (pos.z - c.position.z) / (c.radiusZ + sleighRadius * 0.4);
      const d = nx * nx + ny * ny + nz * nz;
      if (d < 1.0) {
        c.cooldown = 1.6;
        c.flashIntensity = 0.85;
        const push = new THREE.Vector3(
          pos.x - c.position.x,
          (pos.y - c.position.y) * 0.5,
          pos.z - c.position.z,
        );
        if (push.lengthSq() < 0.001) push.set(0, 1, 0);
        push.normalize().multiplyScalar(3.5);
        return { type: 'cloud', push };
      }
    }

    return null;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
  }
}
