import * as THREE from 'three';

export interface SteelTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

/**
 * Generates procedural PBR textures for Super Heavy 304L brushed stainless steel:
 * - 36 stacked horizontal weld rings with panel-to-panel tonal variance
 * - Vertical re-entry soot streaks & aft heat darkening
 * - Subtle SH-B12 / GNC LAB stenciling
 */
export function createStainlessSteelTextures(): SteelTextureSet {
  const width = 1024;
  const height = 2048;

  // 1. Albedo / Base Color Map
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cctx = colorCanvas.getContext('2d')!;

  // Base metallic silver-gray
  cctx.fillStyle = '#c4cbd4';
  cctx.fillRect(0, 0, width, height);

  const ringCount = 38;
  const ringH = height / ringCount;

  // Deterministic pseudo-random helper
  let seed = 104729;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Draw stacked stainless barrel rings with subtle specular/tonal variation
  for (let i = 0; i < ringCount; i++) {
    const y = i * ringH;
    const tone = Math.round(178 + (rand() - 0.5) * 28);
    const blueShift = Math.round(tone + 6 + (rand() - 0.5) * 8);
    cctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${blueShift})`;
    cctx.fillRect(0, y, width, ringH);

    // Subtle vertical brushed streaks inside each ring
    for (let s = 0; s < 18; s++) {
      const sx = rand() * width;
      const sw = 8 + rand() * 36;
      const alpha = 0.03 + rand() * 0.05;
      cctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(20,25,35,${alpha})`;
      cctx.fillRect(sx, y, sw, ringH);
    }

    // Horizontal weld seam line
    cctx.fillStyle = 'rgba(35, 42, 52, 0.52)';
    cctx.fillRect(0, y, width, 2.2);
    cctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    cctx.fillRect(0, y + 2.2, width, 1.3);

    // Vertical panel weld seam per ring (staggered)
    const vSeamX = ((i * 197 + 120) % width);
    cctx.fillStyle = 'rgba(40, 48, 58, 0.35)';
    cctx.fillRect(vSeamX, y, 2, ringH);
  }

  // Re-entry thermal soot darkening near bottom aft skirt (bottom 22%) & top grid fin zone (top 14%)
  const aftGrad = cctx.createLinearGradient(0, height * 0.72, 0, height);
  aftGrad.addColorStop(0, 'rgba(20, 18, 16, 0.0)');
  aftGrad.addColorStop(0.55, 'rgba(26, 22, 18, 0.42)');
  aftGrad.addColorStop(1, 'rgba(15, 14, 14, 0.78)');
  cctx.fillStyle = aftGrad;
  cctx.fillRect(0, height * 0.72, width, height * 0.28);

  const topGrad = cctx.createLinearGradient(0, 0, 0, height * 0.18);
  topGrad.addColorStop(0, 'rgba(22, 22, 24, 0.58)');
  topGrad.addColorStop(0.6, 'rgba(34, 30, 26, 0.22)');
  topGrad.addColorStop(1, 'rgba(34, 30, 26, 0.0)');
  cctx.fillStyle = topGrad;
  cctx.fillRect(0, 0, width, height * 0.18);

  // Subtle vertical soot streaks from atmospheric reentry
  for (let i = 0; i < 65; i++) {
    const sx = rand() * width;
    const sy = rand() * height * 0.7;
    const sh = 140 + rand() * 480;
    const sw = 4 + rand() * 14;
    const g = cctx.createLinearGradient(0, sy, 0, sy + sh);
    g.addColorStop(0, 'rgba(18, 17, 16, 0)');
    g.addColorStop(0.35, `rgba(24, 21, 18, ${0.06 + rand() * 0.1})`);
    g.addColorStop(1, 'rgba(18, 17, 16, 0)');
    cctx.fillStyle = g;
    cctx.fillRect(sx, sy, sw, sh);
  }

  // Subtle SpaceX-style vertical stencil markings
  cctx.save();
  cctx.fillStyle = 'rgba(20, 24, 32, 0.65)';
  cctx.font = 'bold 42px monospace';
  cctx.fillText('B12', width * 0.24, height * 0.28);
  cctx.fillText('B12', width * 0.74, height * 0.28);
  cctx.font = '600 22px monospace';
  cctx.fillStyle = 'rgba(30, 36, 46, 0.5)';
  cctx.fillText('STARBASE GNC', width * 0.21, height * 0.31);
  cctx.fillText('STARBASE GNC', width * 0.71, height * 0.31);
  cctx.restore();

  // 2. Roughness Map (shiny mid-steel, rougher soot zones & weld lines)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 1024;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#484848'; // ~0.28 base roughness
  rctx.fillRect(0, 0, 512, 1024);

  const rRingH = 1024 / ringCount;
  for (let i = 0; i < ringCount; i++) {
    const y = i * rRingH;
    const v = Math.round(52 + (rand() - 0.5) * 32);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(0, y, 512, rRingH);
    rctx.fillStyle = '#9a9a9a';
    rctx.fillRect(0, y, 512, 2);
  }
  const rAft = rctx.createLinearGradient(0, 740, 0, 1024);
  rAft.addColorStop(0, 'rgba(180,180,180,0)');
  rAft.addColorStop(1, 'rgba(210,210,210,0.85)');
  rctx.fillStyle = rAft;
  rctx.fillRect(0, 740, 512, 284);

  // 3. Bump Map (horizontal barrel weld seams + subtle oil-canning)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 1024;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < ringCount; i++) {
    const y = i * rRingH;
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, y, 512, 1.8);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, y + 1.8, 512, 1.5);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, roughnessMap, bumpMap };
}

/**
 * Procedural Boca Chica coastal sandy scrub / concrete apron ground texture.
 */
export function createTerrainTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6f6556';
  ctx.fillRect(0, 0, size, size);

  let s = 7731;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 5;
    const pick = rand();
    if (pick < 0.45) {
      ctx.fillStyle = `rgba(148, 134, 112, ${0.15 + rand() * 0.2})`;
    } else if (pick < 0.78) {
      ctx.fillStyle = `rgba(74, 82, 62, ${0.14 + rand() * 0.22})`;
    } else {
      ctx.fillStyle = `rgba(56, 50, 44, ${0.12 + rand() * 0.18})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural Starbase concrete launch pad apron texture with radial scorch & markings.
 */
export function createPadApronTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#565a60';
  ctx.fillRect(0, 0, size, size);

  // Concrete expansion grid
  ctx.strokeStyle = 'rgba(28, 32, 38, 0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Central Raptor blast scorch mark
  const scorch = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, 190);
  scorch.addColorStop(0, 'rgba(12, 12, 14, 0.85)');
  scorch.addColorStop(0.45, 'rgba(25, 23, 22, 0.55)');
  scorch.addColorStop(0.8, 'rgba(42, 38, 34, 0.2)');
  scorch.addColorStop(1, 'rgba(42, 38, 34, 0)');
  ctx.fillStyle = scorch;
  ctx.fillRect(0, 0, size, size);

  // Subtle yellow safety perimeter ring
  ctx.strokeStyle = 'rgba(234, 179, 8, 0.55)';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 155, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Soft billowy radial cloud/smoke particle sprite.
 */
export function createSmokeSpriteTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Layered soft off-center puffs for organic smoke look
  const puffs = [
    { x: cx, y: cy, r: 58, a: 0.42 },
    { x: cx - 14, y: cy - 8, r: 40, a: 0.32 },
    { x: cx + 15, y: cy + 6, r: 42, a: 0.3 },
    { x: cx + 4, y: cy - 16, r: 36, a: 0.28 },
    { x: cx - 8, y: cy + 14, r: 38, a: 0.26 },
  ];

  for (const p of puffs) {
    const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(255, 255, 255, ${p.a})`);
    g.addColorStop(0.55, `rgba(240, 244, 248, ${p.a * 0.48})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sharp bright glowing spark/ember sprite.
 */
export function createSparkSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.25, 'rgba(255, 220, 140, 0.9)');
  g.addColorStop(0.6, 'rgba(255, 120, 30, 0.35)');
  g.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural architectural cladding texture for Starbase Mega Bay 1, Mega Bay 2 & High Bay:
 * Dark charcoal ribbed steel panels, structural floor bands, and upper glass bar/observation deck.
 */
export function createMegaBayTexture(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const ectx = emCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Base dark charcoal architectural steel
  ctx.fillStyle = '#1b2028';
  ctx.fillRect(0, 0, w, h);

  // Fine vertical corrugated metal ribs
  for (let x = 0; x < w; x += 8) {
    ctx.fillStyle = x % 16 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 3, h);
  }

  // Horizontal steel girder bands across the 116m height
  for (let y = 90; y < h; y += 110) {
    ctx.fillStyle = '#2d3542';
    ctx.fillRect(0, y, w, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    ctx.fillRect(0, y, w, 2);
  }

  // Iconic top "High Bar" / observation deck glass window band (near top 12%)
  const barY = 74;
  const barH = 44;
  ctx.fillStyle = '#334863';
  ctx.fillRect(18, barY, w - 36, barH);
  ectx.fillStyle = '#ffd599';
  ectx.fillRect(22, barY + 4, w - 44, barH - 8);

  // Mullions across top observation glass
  ctx.fillStyle = '#12161d';
  ectx.fillStyle = '#000000';
  for (let x = 18; x <= w - 18; x += 32) {
    ctx.fillRect(x, barY, 4, barH);
    ectx.fillRect(x, barY, 5, barH);
  }

  // Lower technical floor window strips
  for (const wy of [260, 510, 740, 915]) {
    ctx.fillStyle = '#273649';
    ctx.fillRect(28, wy, w - 56, 12);
    ectx.fillStyle = '#8ec5ff';
    ectx.fillRect(32, wy + 2, w - 64, 8);
    for (let x = 28; x <= w - 28; x += 44) {
      ectx.fillStyle = '#000000';
      ectx.fillRect(x, wy, 14, 12);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

/**
 * Procedural facade texture for SpaceX Starfactory (massive white/light-gray industrial hall
 * with signature horizontal dark-glass clerestory windows and hangar bay doors).
 */
export function createStarfactoryTexture(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const ectx = emCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Clean light-gray / off-white industrial cladding
  ctx.fillStyle = '#cfd6de';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical metal cladding panels
  for (let x = 0; x < w; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(30,41,59,0.08)';
    ctx.fillRect(x, 0, 2, h);
  }

  // Dark charcoal roof parapet trim
  ctx.fillStyle = '#252e3a';
  ctx.fillRect(0, 0, w, 24);

  // Lower concrete foundation skirt
  ctx.fillStyle = '#6c7582';
  ctx.fillRect(0, h - 26, w, 26);

  // Iconic long horizontal clerestory window ribbon across Starfactory
  ctx.fillStyle = '#1e2c3f';
  ctx.fillRect(16, 48, w - 32, 34);
  ectx.fillStyle = '#cfe8ff';
  ectx.fillRect(20, 52, w - 40, 26);

  // Second subtle mid-level window ribbon
  ctx.fillStyle = '#253549';
  ctx.fillRect(16, 108, w - 32, 18);
  ectx.fillStyle = '#ffe2b3';
  ectx.fillRect(20, 111, w - 40, 12);

  // Window mullions
  for (let x = 16; x < w; x += 26) {
    ctx.fillStyle = '#cfd6de';
    ctx.fillRect(x, 48, 3, 34);
    ctx.fillRect(x, 108, 3, 18);
    ectx.fillStyle = '#000000';
    ectx.fillRect(x, 48, 4, 80);
  }

  // Wide industrial rolling bay doors at ground level
  for (let bx = 70; bx < w - 100; bx += 220) {
    ctx.fillStyle = '#364152';
    ctx.fillRect(bx, h - 105, 84, 79);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, h - 105, 84, 79);
    // Warm factory interior glow leaking out of partial open bay doors
    if (bx % 440 === 70) {
      ectx.fillStyle = '#ffcf86';
      ectx.fillRect(bx + 6, h - 68, 72, 40);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

/**
 * Iconic Highway 4 "STARBASE" architectural monument wall sign.
 */
export function createStarbaseSignTexture(): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = w;
  emCanvas.height = h;
  const ectx = emCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  // Dark corrugated obsidian monument wall
  ctx.fillStyle = '#151a22';
  ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 14) {
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(x, 0, 4, h);
  }

  // Subtle horizontal metallic accent trim
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 14, w, 14);

  // Bold spaced "S T A R B A S E" lettering
  ctx.font = '800 94px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f1f5f9';
  const text = 'S T A R B A S E';
  ctx.fillText(text, w / 2, h / 2 + 4);

  ectx.font = '800 94px Inter, Arial, sans-serif';
  ectx.textAlign = 'center';
  ectx.textBaseline = 'middle';
  ectx.fillStyle = '#e2f1ff';
  ectx.fillText(text, w / 2, h / 2 + 4);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, emissiveMap };
}

