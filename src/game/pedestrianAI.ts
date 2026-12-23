import * as THREE from 'three';
import type { BoxObstacle, PedestrianData } from './types';

function segmentIntersectsBox2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  box: BoxObstacle,
): boolean {
  // Slab method in XZ plane
  const dx = bx - ax;
  const dz = bz - az;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ax < box.minX || ax > box.maxX) return false;
  } else {
    let t1 = (box.minX - ax) / dx;
    let t2 = (box.maxX - ax) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (az < box.minZ || az > box.maxZ) return false;
  } else {
    let t1 = (box.minZ - az) / dz;
    let t2 = (box.maxZ - az) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax >= 0 && tMin <= 1;
}

/**
 * Updates pedestrian patrol movement, animated leg/arm swings, and fair
 * stealth detection checks blocked by houses.
 * Returns true on the exact frame a pedestrian spots Santa.
 */
export function updatePedestrians(
  peds: PedestrianData[],
  dt: number,
  neighbourhoodCenter: THREE.Vector3,
  playerPos: THREE.Vector3,
  houseBoxes: BoxObstacle[],
  checkDetection: boolean,
  isCrouching = false,
): boolean {
  let spottedNow = false;

  for (const p of peds) {
    if (p.alertCooldown > 0) p.alertCooldown -= dt;
    if (p.alertTimer > 0) {
      p.alertTimer -= dt;
      p.lanternMat.emissive.setHex(p.alertTimer > 0 ? 0xff5a36 : 0xffb84d);
      p.lanternMat.emissiveIntensity = p.alertTimer > 0 ? 3.2 : 2.0;
    }

    const worldPx = neighbourhoodCenter.x + p.group.position.x;
    const worldPz = neighbourhoodCenter.z + p.group.position.z;

    // 1. Investigating a rung back-door bell overrides normal patrol!
    if (p.investigateTarget) {
      const ix = p.investigateTarget.x - worldPx;
      const iz = p.investigateTarget.z - worldPz;
      const iDist = Math.hypot(ix, iz);

      if (iDist > 1.2) {
        const targetYaw = Math.atan2(ix, iz);
        let diff = targetYaw - p.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.heading += diff * Math.min(1, dt * 8);
        p.group.rotation.y = p.heading;

        const rushSpeed = p.speed * 1.45;
        const step = Math.min(iDist, rushSpeed * dt);
        p.group.position.x += (ix / iDist) * step;
        p.group.position.z += (iz / iDist) * step;

        p.walkPhase += dt * rushSpeed * 3.1;
        const swing = Math.sin(p.walkPhase) * 0.52;
        p.leftLeg.rotation.x = swing;
        p.rightLeg.rotation.x = -swing;
        p.leftArm.rotation.x = -swing * 0.7;
        p.rightArm.rotation.x = swing * 0.25;
        p.lanternMat.emissive.setHex(0xfde047);
        p.lanternMat.emissiveIntensity = 2.6;
      } else {
        // Reached the bell — look around curiously for a few seconds!
        p.investigateTimer -= dt;
        p.leftLeg.rotation.x *= 0.85;
        p.rightLeg.rotation.x *= 0.85;
        p.leftArm.rotation.x *= 0.85;
        p.rightArm.rotation.x *= 0.85;
        p.group.rotation.y = p.heading + Math.sin(p.investigateTimer * 2.2) * 0.55;
        if (p.investigateTimer <= 0) {
          p.investigateTarget = null;
          p.lanternMat.emissive.setHex(0xffb84d);
          p.lanternMat.emissiveIntensity = 2.0;
        }
      }
      // While distracted by the back bell, detection range drops drastically so front door is safe!
      continue;
    }

    if (p.pausedTimer > 0) {
      p.pausedTimer -= dt;
      p.leftLeg.rotation.x *= 0.85;
      p.rightLeg.rotation.x *= 0.85;
      p.leftArm.rotation.x *= 0.85;
      p.rightArm.rotation.x *= 0.85;
      continue;
    }

    const wp = p.waypoints[p.currentWaypoint];
    const dx = wp.x - worldPx;
    const dz = wp.z - worldPz;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.75) {
      p.currentWaypoint = (p.currentWaypoint + 1) % p.waypoints.length;
      p.pausedTimer = 0.65;
    } else {
      const targetYaw = Math.atan2(dx, dz);
      // Shortest angle interpolation
      let diff = targetYaw - p.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.heading += diff * Math.min(1, dt * 6);
      p.group.rotation.y = p.heading;

      const step = Math.min(dist, p.speed * dt);
      p.group.position.x += (dx / dist) * step;
      p.group.position.z += (dz / dist) * step;

      p.walkPhase += dt * p.speed * 3.1;
      const swing = Math.sin(p.walkPhase) * 0.48;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
      p.leftArm.rotation.x = -swing * 0.7;
      p.rightArm.rotation.x = swing * 0.25;
    }

    if (checkDetection && p.alertCooldown <= 0) {
      const toSantaX = playerPos.x - worldPx;
      const toSantaZ = playerPos.z - worldPz;
      const sDist = Math.hypot(toSantaX, toSantaZ);

      const effectiveRange = isCrouching ? p.viewRange * 0.48 : p.viewRange;
      const effectiveCloseRange = isCrouching ? 1.8 : 3.4;
      const effectiveHalfAngle = isCrouching ? p.viewHalfAngle * 0.75 : p.viewHalfAngle;

      if (sDist < effectiveRange && sDist > 0.1) {
        const fx = Math.sin(p.heading);
        const fz = Math.cos(p.heading);
        const dot = (toSantaX * fx + toSantaZ * fz) / sDist;

        if (dot > Math.cos(effectiveHalfAngle) || sDist < effectiveCloseRange) {
          // Check line of sight isn't occluded by a house
          let blocked = false;
          for (const box of houseBoxes) {
            if (segmentIntersectsBox2D(worldPx, worldPz, playerPos.x, playerPos.z, box)) {
              blocked = true;
              break;
            }
          }
          if (!blocked) {
            p.alertCooldown = 6.0;
            p.alertTimer = 2.0;
            p.pausedTimer = 1.6;
            p.heading = Math.atan2(toSantaX, toSantaZ);
            p.group.rotation.y = p.heading;
            spottedNow = true;
          }
        }
      }
    }
  }

  return spottedNow;
}
