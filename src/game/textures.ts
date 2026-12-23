import * as THREE from 'three';

export interface ProceduralTextures {
  snowAlbedo: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  roadAlbedo: THREE.CanvasTexture;
  woodSiding: THREE.CanvasTexture;
  woodDeck: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  skyscraperWindows: THREE.CanvasTexture[];
  houseWindowWarm: THREE.CanvasTexture;
  giftWraps: THREE.CanvasTexture[];
  snowflakeSprite: THREE.CanvasTexture;
  cloudPuff: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const created: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    created.push(t);
    return t;
  };

  // 1. Snow albedo (subtle cool blue-white variation & soft frost sparkles)
  const [snowC, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#dce8f6';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 4 + Math.random() * 18;
    const g = sCtx.createRadialGradient(x, y, 0, x, y, r);
    const bright = Math.random() > 0.45;
    g.addColorStop(0, bright ? 'rgba(244,249,255,0.32)' : 'rgba(162,188,220,0.22)');
    g.addColorStop(1, 'rgba(220,232,246,0)');
    sCtx.fillStyle = g;
    sCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 260; i++) {
    sCtx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.5})`;
    sCtx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }
  const snowAlbedo = track(configureTexture(snowC, maxAnisotropy, true, 16, 16));

  // 2. Snow bump (linear space)
  const [snowBC, sbCtx] = makeCanvas(256, 256);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 5 + Math.random() * 22;
    const v = Math.floor(100 + Math.random() * 80);
    const g = sbCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v},${v},${v},0.4)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    sbCtx.fillStyle = g;
    sbCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const snowBump = track(configureTexture(snowBC, maxAnisotropy, false, 16, 16));

  // 3. Snowy cobblestone village road
  const [roadC, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#2b3446';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 35 + Math.floor(Math.random() * 28);
    rCtx.fillStyle = `rgb(${v},${v + 8},${v + 20})`;
    rCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  // Soft snow drifts along road edges
  const leftEdge = rCtx.createLinearGradient(0, 0, 48, 0);
  leftEdge.addColorStop(0, 'rgba(218, 232, 248, 0.92)');
  leftEdge.addColorStop(1, 'rgba(218, 232, 248, 0)');
  rCtx.fillStyle = leftEdge;
  rCtx.fillRect(0, 0, 48, 256);
  const rightEdge = rCtx.createLinearGradient(256, 0, 208, 0);
  rightEdge.addColorStop(0, 'rgba(218, 232, 248, 0.92)');
  rightEdge.addColorStop(1, 'rgba(218, 232, 248, 0)');
  rCtx.fillStyle = rightEdge;
  rCtx.fillRect(208, 0, 48, 256);
  // Subtle frost streaks
  for (let i = 0; i < 24; i++) {
    rCtx.fillStyle = 'rgba(210, 226, 246, 0.14)';
    rCtx.fillRect(36 + Math.random() * 170, Math.random() * 256, 12 + Math.random() * 34, 4 + Math.random() * 8);
  }
  const roadAlbedo = track(configureTexture(roadC, maxAnisotropy, true, 1, 6));

  // 4. Three distinct skyscraper lit window facade textures
  const skyscraperWindows: THREE.CanvasTexture[] = [];
  const facadeBases = ['#121b2e', '#172033', '#101828'];
  for (let f = 0; f < 3; f++) {
    const [wc, wCtx] = makeCanvas(256, 512);
    wCtx.fillStyle = facadeBases[f];
    wCtx.fillRect(0, 0, 256, 512);

    // Subtle vertical mullions
    wCtx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let x = 0; x < 256; x += 32) {
      wCtx.fillRect(x, 0, 2, 512);
    }

    const cols = 8;
    const rows = 24;
    const cw = 256 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const floorLitChance = 0.28 + Math.random() * 0.34;
      for (let c = 0; c < cols; c++) {
        const px = c * cw + 5;
        const py = r * rh + 4;
        const pw = cw - 10;
        const ph = rh - 8;
        const roll = Math.random();
        if (roll < floorLitChance) {
          // Warm amber/gold predominant with occasional cool office glow
          if (Math.random() < 0.78) {
            const warm = Math.random() > 0.35 ? '#ffd485' : '#ffba52';
            wCtx.fillStyle = warm;
          } else {
            wCtx.fillStyle = '#9ec7f5';
          }
          wCtx.fillRect(px, py, pw, ph);
          wCtx.fillStyle = 'rgba(255,255,255,0.22)';
          wCtx.fillRect(px, py, pw, ph * 0.35);
        } else {
          wCtx.fillStyle = '#091020';
          wCtx.fillRect(px, py, pw, ph);
        }
      }
    }
    const tex = track(configureTexture(wc, maxAnisotropy, true, 1, 1));
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    skyscraperWindows.push(tex);
  }

  // 5. Cozy mullioned house window glow
  const [hwC, hwCtx] = makeCanvas(128, 128);
  const wg = hwCtx.createRadialGradient(64, 68, 8, 64, 64, 72);
  wg.addColorStop(0, '#fff4cf');
  wg.addColorStop(0.55, '#ffca6b');
  wg.addColorStop(1, '#c97926');
  hwCtx.fillStyle = wg;
  hwCtx.fillRect(0, 0, 128, 128);
  // Warm curtains hint
  hwCtx.fillStyle = 'rgba(130, 52, 24, 0.25)';
  hwCtx.fillRect(0, 0, 22, 128);
  hwCtx.fillRect(106, 0, 22, 128);
  // Wood mullions
  hwCtx.fillStyle = '#332018';
  hwCtx.fillRect(60, 0, 8, 128);
  hwCtx.fillRect(0, 60, 128, 8);
  hwCtx.lineWidth = 10;
  hwCtx.strokeStyle = '#332018';
  hwCtx.strokeRect(5, 5, 118, 118);
  const houseWindowWarm = track(configureTexture(hwC, maxAnisotropy, true, 1, 1));
  houseWindowWarm.wrapS = THREE.ClampToEdgeWrapping;
  houseWindowWarm.wrapT = THREE.ClampToEdgeWrapping;

  // 6. Gift wrapping textures
  const giftWraps: THREE.CanvasTexture[] = [];
  const wrapConfigs = [
    { bg: '#b4232c', stripe: '#f2c15a', dot: '#fff5dc' },
    { bg: '#1e5b41', stripe: '#e6b85c', dot: '#d82e3b' },
    { bg: '#203b73', stripe: '#dce8f8', dot: '#f3d27a' },
    { bg: '#7c2444', stripe: '#f4d38c', dot: '#ffffff' },
  ];
  for (const cfg of wrapConfigs) {
    const [gc, gCtx] = makeCanvas(128, 128);
    gCtx.fillStyle = cfg.bg;
    gCtx.fillRect(0, 0, 128, 128);
    gCtx.strokeStyle = cfg.stripe;
    gCtx.lineWidth = 5;
    for (let i = -128; i < 256; i += 24) {
      gCtx.beginPath();
      gCtx.moveTo(i, 0);
      gCtx.lineTo(i + 128, 128);
      gCtx.stroke();
    }
    gCtx.fillStyle = cfg.dot;
    for (let y = 12; y < 128; y += 28) {
      for (let x = 12; x < 128; x += 28) {
        gCtx.beginPath();
        gCtx.arc(x, y, 2.5, 0, Math.PI * 2);
        gCtx.fill();
      }
    }
    giftWraps.push(track(configureTexture(gc, maxAnisotropy, true, 1, 1)));
  }

  // 7. Soft radial snowflake sprite
  const [sfC, sfCtx] = makeCanvas(64, 64);
  const sfg = sfCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  sfg.addColorStop(0, 'rgba(255,255,255,1)');
  sfg.addColorStop(0.45, 'rgba(220,238,255,0.85)');
  sfg.addColorStop(1, 'rgba(200,225,255,0)');
  sfCtx.fillStyle = sfg;
  sfCtx.fillRect(0, 0, 64, 64);
  const snowflakeSprite = track(configureTexture(sfC, maxAnisotropy, true, 1, 1));
  snowflakeSprite.wrapS = THREE.ClampToEdgeWrapping;
  snowflakeSprite.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Soft storm cloud puff sprite
  const [clC, clCtx] = makeCanvas(128, 128);
  const clg = clCtx.createRadialGradient(64, 58, 10, 64, 64, 62);
  clg.addColorStop(0, 'rgba(210, 224, 245, 0.95)');
  clg.addColorStop(0.55, 'rgba(130, 150, 185, 0.65)');
  clg.addColorStop(1, 'rgba(70, 88, 120, 0)');
  clCtx.fillStyle = clg;
  clCtx.fillRect(0, 0, 128, 128);
  const cloudPuff = track(configureTexture(clC, maxAnisotropy, true, 1, 1));
  cloudPuff.wrapS = THREE.ClampToEdgeWrapping;
  cloudPuff.wrapT = THREE.ClampToEdgeWrapping;

  // 9. Soft radial contact shadow
  const [csC, csCtx] = makeCanvas(128, 128);
  const csg = csCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  csg.addColorStop(0, 'rgba(3, 7, 18, 0.55)');
  csg.addColorStop(0.6, 'rgba(3, 7, 18, 0.25)');
  csg.addColorStop(1, 'rgba(3, 7, 18, 0)');
  csCtx.fillStyle = csg;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = track(configureTexture(csC, maxAnisotropy, true, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Procedural horizontal wood clapboard siding (for cozy cottages)
  const [wsC, wsCtx] = makeCanvas(256, 256);
  wsCtx.fillStyle = '#d4c3b0';
  wsCtx.fillRect(0, 0, 256, 256);
  const plankH = 32;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const tone = 192 + Math.floor((Math.random() - 0.5) * 26);
    wsCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.91)}, ${Math.floor(tone * 0.82)})`;
    wsCtx.fillRect(0, y, 256, plankH);
    // Subtle wood grain fibers
    for (let g = 0; g < 18; g++) {
      wsCtx.fillStyle = `rgba(92, 62, 38, ${0.06 + Math.random() * 0.1})`;
      wsCtx.fillRect(0, y + Math.random() * plankH, 256, 1.2);
    }
    // Plank shadow lap groove
    const grad = wsCtx.createLinearGradient(0, y, 0, y + 6);
    grad.addColorStop(0, 'rgba(20, 14, 10, 0.42)');
    grad.addColorStop(1, 'rgba(20, 14, 10, 0)');
    wsCtx.fillStyle = grad;
    wsCtx.fillRect(0, y, 256, 6);
  }
  const woodSiding = track(configureTexture(wsC, maxAnisotropy, true, 2, 2));

  // 11. Procedural warm dark wood plank decking (porches, sleigh floorboards, fences)
  const [wdC, wdCtx] = makeCanvas(256, 256);
  wdCtx.fillStyle = '#5c3b24';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 8; p++) {
    const x = p * 32;
    const shade = 78 + Math.floor((Math.random() - 0.5) * 22);
    wdCtx.fillStyle = `rgb(${shade + 22}, ${shade - 4}, ${shade - 26})`;
    wdCtx.fillRect(x + 1, 0, 30, 256);
    for (let s = 0; s < 24; s++) {
      wdCtx.fillStyle = `rgba(28, 16, 8, ${0.12 + Math.random() * 0.16})`;
      wdCtx.fillRect(x + Math.random() * 30, 0, 1.5, 256);
    }
    wdCtx.fillStyle = 'rgba(18, 10, 6, 0.65)';
    wdCtx.fillRect(x, 0, 2, 256);
  }
  const woodDeck = track(configureTexture(wdC, maxAnisotropy, true, 2, 2));

  // 12. Linear-space wood grain bump map
  const [wbC, wbCtx] = makeCanvas(256, 256);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    wbCtx.fillStyle = '#202020';
    wbCtx.fillRect(0, row * 32, 256, 3);
    for (let g = 0; g < 16; g++) {
      const v = 110 + Math.floor(Math.random() * 50);
      wbCtx.fillStyle = `rgb(${v},${v},${v})`;
      wbCtx.fillRect(0, row * 32 + 3 + Math.random() * 27, 256, 1.5);
    }
  }
  const woodBump = track(configureTexture(wbC, maxAnisotropy, false, 2, 2));

  // 13. Procedural pine tree bark texture (for the giant Christmas tree & trunks)
  const [tbC, tbCtx] = makeCanvas(128, 256);
  tbCtx.fillStyle = '#3c2618';
  tbCtx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 256;
    const w = 3 + Math.random() * 7;
    const h = 16 + Math.random() * 34;
    tbCtx.fillStyle = Math.random() > 0.45 ? 'rgba(30,18,10,0.55)' : 'rgba(92,58,36,0.38)';
    tbCtx.fillRect(x, y, w, h);
  }
  const treeBark = track(configureTexture(tbC, maxAnisotropy, true, 1, 2));

  // 14. Procedural brick masonry texture (for Police Station & chimneys)
  const [brC, brCtx] = makeCanvas(256, 256);
  brCtx.fillStyle = '#2f3745'; // mortar
  brCtx.fillRect(0, 0, 256, 256);
  const bh = 24;
  const bw = 54;
  for (let r = 0; r < 11; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let c = -1; c < 6; c++) {
      const bx = c * bw + offset;
      const by = r * bh;
      const tint = Math.floor((Math.random() - 0.5) * 20);
      brCtx.fillStyle = `rgb(${84 + tint}, ${76 + tint}, ${86 + tint})`;
      brCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
    }
  }
  const brickWall = track(configureTexture(brC, maxAnisotropy, true, 2, 2));

  return {
    snowAlbedo,
    snowBump,
    roadAlbedo,
    woodSiding,
    woodDeck,
    woodBump,
    treeBark,
    brickWall,
    skyscraperWindows,
    houseWindowWarm,
    giftWraps,
    snowflakeSprite,
    cloudPuff,
    contactShadow,
    dispose: () => {
      for (const t of created) t.dispose();
    },
  };
}
