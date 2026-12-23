import type { MinimapSnapshot } from './types';

/**
 * Draws the persistent top-center navigation radar map.
 * ALL navigation cues live strictly on this map — never floating inside the 3D world.
 */
export function drawMinimap(
  canvas: HTMLCanvasElement,
  snap: MinimapSnapshot,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const radius = Math.min(w, h) / 2 - 6;

  ctx.clearRect(0, 0, w, h);

  // Outer radar disc background
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
  bg.addColorStop(0, '#101d3b');
  bg.addColorStop(1, '#070e21');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle range rings
  ctx.strokeStyle = 'rgba(186, 212, 255, 0.14)';
  ctx.lineWidth = 1;
  for (const frac of [0.35, 0.7]) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy + radius);
  ctx.stroke();

  // Heading-up rotation: camera forward (-Z when yaw=0) maps to UP (-Y on canvas)
  const isWalking = snap.phase === 'walking' || snap.phase === 'landing';
  const worldRange = isWalking ? 74 : 420;
  const scale = radius / worldRange;
  const cosY = Math.cos(snap.playerYaw);
  const sinY = Math.sin(snap.playerYaw);

  // Transform world delta (dx, dz) into heading-up map coordinates
  const toMap = (wx: number, wz: number): [number, number] => {
    const dx = wx - snap.playerX;
    const dz = wz - snap.playerZ;
    const rx = dx * cosY - dz * sinY;
    const rz = dx * sinY + dz * cosY;
    return [cx + rx * scale, cy + rz * scale];
  };

  if (!isWalking) {
    // Flight mode: draw storm clouds
    for (const c of snap.clouds) {
      const [mx, my] = toMap(c.x, c.z);
      const mr = Math.max(4, ((c.rx + c.rz) * 0.5) * scale);
      if (Math.hypot(mx - cx, my - cy) > radius + mr) continue;
      ctx.fillStyle = 'rgba(130, 152, 196, 0.34)';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw high-rise building footprints
    ctx.fillStyle = 'rgba(165, 190, 230, 0.45)';
    for (const b of snap.buildings) {
      const [mx, my] = toMap(b.x, b.z);
      if (Math.hypot(mx - cx, my - cy) > radius + 14) continue;
      const bw = Math.max(3, b.w * scale);
      const bd = Math.max(3, b.d * scale);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(snap.playerYaw);
      ctx.fillRect(-bw / 2, -bd / 2, bw, bd);
      ctx.restore();
    }

    // Highlight every deliverable house in the upcoming neighbourhood (no radius boundary!)
    for (const house of snap.houses) {
      const [hx, hy] = toMap(house.x, house.z);
      if (Math.hypot(hx - cx, hy - cy) > radius + 6) continue;
      ctx.fillStyle = house.delivered ? 'rgba(52, 211, 153, 0.85)' : 'rgba(251, 191, 36, 0.96)';
      ctx.beginPath();
      ctx.arc(hx, hy, house.delivered ? 2.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Show Police Station beacon on flight radar too
    if (snap.policeStation) {
      const [psx, psy] = toMap(snap.policeStation.x, snap.policeStation.z);
      if (Math.hypot(psx - cx, psy - cy) <= radius + 6) {
        ctx.fillStyle = '#3b82f6';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(psx, psy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else {
    // Shifting Police Red Zone (drawn underneath buildings/houses so layout stays legible)
    if (snap.redZone) {
      const [rzx, rzy] = toMap(snap.redZone.x, snap.redZone.z);
      const rzr = Math.max(8, snap.redZone.radius * scale);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rzx, rzy, rzr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Open-world walking mode (NO boundary radius circle)
    // Highlight all houses clearly: glowing amber = undelivered, emerald = delivered
    for (const house of snap.houses) {
      const [hx, hy] = toMap(house.x, house.z);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(snap.playerYaw - house.rot);
      const hw = Math.max(8, house.w * scale);
      const hd = Math.max(8, house.d * scale);

      if (!house.delivered) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
        ctx.fillRect(-hw / 2 - 3, -hd / 2 - 3, hw + 6, hd + 6);
      }

      ctx.fillStyle = house.delivered ? 'rgba(52, 211, 153, 0.9)' : '#fbbf24';
      ctx.strokeStyle = house.delivered ? '#064e3b' : '#fef3c7';
      ctx.lineWidth = house.delivered ? 1.1 : 1.5;
      ctx.fillRect(-hw / 2, -hd / 2, hw, hd);
      ctx.strokeRect(-hw / 2, -hd / 2, hw, hd);
      ctx.restore();
    }

    // Police Station building marker
    if (snap.policeStation) {
      const [psx, psy] = toMap(snap.policeStation.x, snap.policeStation.z);
      ctx.save();
      ctx.translate(psx, psy);
      ctx.fillStyle = '#2563eb';
      ctx.strokeStyle = '#dbeafe';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-6, -6, 12, 12);
      ctx.strokeRect(-6, -6, 12, 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', 0, 0.5);
      ctx.restore();
    }

    // Draw parked sleigh marker
    const [sx, sy] = toMap(snap.sleighX, snap.sleighZ);
    ctx.fillStyle = snap.allHousesDelivered ? '#fbbf24' : '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, snap.allHousesDelivered ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Draw pedestrians (yellow if distracted by bell, orange if alerted)
    for (const p of snap.pedestrians) {
      const [px, py] = toMap(p.x, p.z);
      ctx.fillStyle = p.alerted ? '#f97316' : p.investigating ? '#fde047' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw every active chasing Police Officer!
    for (const officer of snap.policeOfficers) {
      if (!officer.active) continue;
      const [ox, oy] = toMap(officer.x, officer.z);
      ctx.fillStyle = '#ff2a38';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ox, oy, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Draw directional chevron pointing to current target (next neighbourhood / next house / sleigh)
  const [rawTx, rawTy] = toMap(snap.targetX, snap.targetZ);
  const tdx = rawTx - cx;
  const tdy = rawTy - cy;
  const tDist = Math.hypot(tdx, tdy);
  const angle = Math.atan2(tdy, tdx);

  if (tDist > radius - 12) {
    // Pin marker on rim edge pointing toward target
    const ex = cx + Math.cos(angle) * (radius - 10);
    const ey = cy + Math.sin(angle) * (radius - 10);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (tDist > 6) {
    // Draw subtle beacon dot on target inside radar
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillStyle = snap.allHousesDelivered && isWalking ? '#f87171' : '#fde047';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(rawTx, rawTy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Santa player arrow at center pointing straight up
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#b91c1c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5.2, 5.5);
  ctx.lineTo(0, 2.8);
  ctx.lineTo(-5.2, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // North indicator tick on compass ring
  const nx = cx + Math.sin(snap.playerYaw) * (radius - 10);
  const ny = cy - Math.cos(snap.playerYaw) * (radius - 10);
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(219, 234, 254, 0.72)';
  ctx.fillText('N', nx, ny);

  ctx.restore();

  // Crisp outer brass/gold bezel ring
  ctx.strokeStyle = 'rgba(244, 201, 97, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
}
