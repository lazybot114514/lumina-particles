import type { SampleId } from '../types';

export interface SampleArtworkMeta {
  id: SampleId;
  name: string;
  subtitle: string;
}

export const SAMPLE_ARTWORKS: SampleArtworkMeta[] = [
  { id: 'butterfly', name: '蓝闪蝶', subtitle: '虹彩蝶翼与金粉脉络' },
  { id: 'eclipse', name: '日冕星环', subtitle: '熔金日食与冰蓝大气' },
  { id: 'mountain', name: '月夜雪峰', subtitle: '绯红明月与星河倒影' },
];

function drawMorphoButterfly(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.52;

  // Ambient subtle cosmic nebula halo behind wings
  const halo = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.46);
  halo.addColorStop(0, 'rgba(30, 144, 255, 0.28)');
  halo.addColorStop(0.55, 'rgba(98, 54, 255, 0.10)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const drawWingSide = (dir: 1 | -1) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(dir, 1);

    // Upper forewing
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.02);
    ctx.bezierCurveTo(
      size * 0.14, -size * 0.34,
      size * 0.42, -size * 0.40,
      size * 0.44, -size * 0.14
    );
    ctx.bezierCurveTo(
      size * 0.45, size * 0.04,
      size * 0.28, size * 0.11,
      0, size * 0.06
    );
    ctx.closePath();

    const upperGrad = ctx.createLinearGradient(0, -size * 0.32, size * 0.44, size * 0.08);
    upperGrad.addColorStop(0, '#9bf6ff');
    upperGrad.addColorStop(0.28, '#38bdf8');
    upperGrad.addColorStop(0.62, '#2563eb');
    upperGrad.addColorStop(0.86, '#4338ca');
    upperGrad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = upperGrad;
    ctx.fill();

    // Luminous inner cyan highlight on upper wing
    ctx.save();
    ctx.clip();
    const innerGlow = ctx.createRadialGradient(
      size * 0.17, -size * 0.13, size * 0.02,
      size * 0.2, -size * 0.12, size * 0.25
    );
    innerGlow.addColorStop(0, 'rgba(224, 251, 255, 0.95)');
    innerGlow.addColorStop(0.45, 'rgba(56, 189, 248, 0.55)');
    innerGlow.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = innerGlow;
    ctx.fillRect(0, -size * 0.42, size * 0.48, size * 0.55);

    // Delicate wing veins
    ctx.strokeStyle = 'rgba(255, 224, 150, 0.65)';
    ctx.lineWidth = size * 0.0045;
    const veins: Array<[number, number, number, number]> = [
      [0.02, -0.02, 0.36, -0.25],
      [0.03, -0.01, 0.41, -0.15],
      [0.03, 0.01, 0.39, -0.04],
      [0.02, 0.03, 0.31, 0.05],
      [0.08, -0.12, 0.28, -0.30],
    ];
    for (const [x1, y1, x2, y2] of veins) {
      ctx.beginPath();
      ctx.moveTo(x1 * size, y1 * size);
      ctx.quadraticCurveTo(
        (x1 + x2) * 0.52 * size,
        (y1 + y2) * 0.45 * size - size * 0.02,
        x2 * size,
        y2 * size
      );
      ctx.stroke();
    }

    // Golden-pearl edge spots
    const edgeSpots = [
      [0.37, -0.26, 0.012],
      [0.40, -0.19, 0.014],
      [0.41, -0.11, 0.013],
      [0.39, -0.03, 0.011],
      [0.34, 0.03, 0.010],
    ];
    for (const [sx, sy, sr] of edgeSpots) {
      ctx.beginPath();
      ctx.arc(sx * size, sy * size, sr * size, 0, Math.PI * 2);
      ctx.fillStyle = '#fde68a';
      ctx.fill();
    }
    ctx.restore();

    // Lower hindwing
    ctx.beginPath();
    ctx.moveTo(0, size * 0.04);
    ctx.bezierCurveTo(
      size * 0.24, size * 0.06,
      size * 0.34, size * 0.22,
      size * 0.22, size * 0.34
    );
    ctx.bezierCurveTo(
      size * 0.12, size * 0.42,
      size * 0.03, size * 0.30,
      0, size * 0.18
    );
    ctx.closePath();

    const lowerGrad = ctx.createLinearGradient(0, size * 0.04, size * 0.3, size * 0.36);
    lowerGrad.addColorStop(0, '#67e8f9');
    lowerGrad.addColorStop(0.38, '#3b82f6');
    lowerGrad.addColorStop(0.75, '#7c3aed');
    lowerGrad.addColorStop(1, '#312e81');
    ctx.fillStyle = lowerGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = size * 0.004;
    const lowerVeins: Array<[number, number, number, number]> = [
      [0.02, 0.07, 0.26, 0.18],
      [0.02, 0.10, 0.24, 0.27],
      [0.01, 0.13, 0.16, 0.34],
    ];
    for (const [x1, y1, x2, y2] of lowerVeins) {
      ctx.beginPath();
      ctx.moveTo(x1 * size, y1 * size);
      ctx.lineTo(x2 * size, y2 * size);
      ctx.stroke();
    }
    const hindSpots = [
      [0.26, 0.22, 0.011],
      [0.22, 0.29, 0.012],
      [0.15, 0.34, 0.010],
    ];
    for (const [sx, sy, sr] of hindSpots) {
      ctx.beginPath();
      ctx.arc(sx * size, sy * size, sr * size, 0, Math.PI * 2);
      ctx.fillStyle = '#f5d0fe';
      ctx.fill();
    }
    ctx.restore();

    // Antenna
    ctx.beginPath();
    ctx.moveTo(size * 0.006, -size * 0.08);
    ctx.quadraticCurveTo(size * 0.06, -size * 0.23, size * 0.13, -size * 0.28);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = size * 0.0045;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(size * 0.13, -size * 0.28, size * 0.008, 0, Math.PI * 2);
    ctx.fillStyle = '#fef3c7';
    ctx.fill();

    ctx.restore();
  };

  drawWingSide(1);
  drawWingSide(-1);

  // Luminous body
  const bodyGrad = ctx.createLinearGradient(cx, cy - size * 0.11, cx, cy + size * 0.22);
  bodyGrad.addColorStop(0, '#fef9c3');
  bodyGrad.addColorStop(0.35, '#fbbf24');
  bodyGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.04, size * 0.018, size * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Golden floating stardust around butterfly
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 160; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = size * (0.18 + rand() * 0.29);
    const px = cx + Math.cos(angle) * dist;
    const py = cy + Math.sin(angle) * dist * 0.85;
    const r = size * (0.002 + rand() * 0.005);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fillStyle = rand() > 0.45 ? 'rgba(253, 230, 138, 0.85)' : 'rgba(125, 211, 252, 0.85)';
    ctx.fill();
  }
}

function drawSolarEclipse(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const R = size * 0.22;

  // Outer ice-blue and amber atmospheric corona
  const outer = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, size * 0.48);
  outer.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
  outer.addColorStop(0.14, 'rgba(255, 145, 55, 0.82)');
  outer.addColorStop(0.36, 'rgba(180, 62, 120, 0.32)');
  outer.addColorStop(0.65, 'rgba(42, 118, 220, 0.16)');
  outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, size, size);

  // Diagonal luminous accretion ring (Saturn / Black hole feel)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32);

  for (let layer = 0; layer < 5; layer++) {
    ctx.beginPath();
    ctx.ellipse(0, 0, size * (0.37 + layer * 0.018), size * (0.095 + layer * 0.008), 0, 0, Math.PI * 2);
    const ringGrad = ctx.createLinearGradient(-size * 0.4, 0, size * 0.4, 0);
    ringGrad.addColorStop(0, 'rgba(56, 189, 248, 0.75)');
    ringGrad.addColorStop(0.35, 'rgba(251, 146, 60, 0.95)');
    ringGrad.addColorStop(0.55, 'rgba(254, 243, 199, 1)');
    ringGrad.addColorStop(0.8, 'rgba(244, 63, 94, 0.8)');
    ringGrad.addColorStop(1, 'rgba(99, 102, 241, 0.65)');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = size * (0.018 - layer * 0.0025);
    ctx.stroke();
  }
  ctx.restore();

  // Solar prominences / flares
  let seed = 109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 68; i++) {
    const a = (i / 68) * Math.PI * 2;
    const len = R * (1.15 + rand() * 0.65);
    const x1 = cx + Math.cos(a) * R * 0.96;
    const y1 = cy + Math.sin(a) * R * 0.96;
    const x2 = cx + Math.cos(a + (rand() - 0.5) * 0.16) * len;
    const y2 = cy + Math.sin(a + (rand() - 0.5) * 0.16) * len;
    const flareGrad = ctx.createLinearGradient(x1, y1, x2, y2);
    flareGrad.addColorStop(0, 'rgba(255, 247, 214, 0.9)');
    flareGrad.addColorStop(0.5, 'rgba(251, 146, 60, 0.55)');
    flareGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.strokeStyle = flareGrad;
    ctx.lineWidth = size * (0.004 + rand() * 0.008);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Dark eclipse sphere core
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.94, 0, Math.PI * 2);
  ctx.fillStyle = '#020204';
  ctx.fill();

  // Diamond ring burst at top-right rim
  const dx = cx + Math.cos(-0.65) * R * 0.95;
  const dy = cy + Math.sin(-0.65) * R * 0.95;
  const diamond = ctx.createRadialGradient(dx, dy, 0, dx, dy, size * 0.14);
  diamond.addColorStop(0, '#ffffff');
  diamond.addColorStop(0.25, '#fef08a');
  diamond.addColorStop(0.55, 'rgba(251, 146, 60, 0.5)');
  diamond.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = diamond;
  ctx.fillRect(0, 0, size, size);

  // Front half of ring over the dark sphere
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.32);
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.37, size * 0.095, 0, 0, Math.PI);
  const frontGrad = ctx.createLinearGradient(-size * 0.38, 0, size * 0.38, 0);
  frontGrad.addColorStop(0, '#38bdf8');
  frontGrad.addColorStop(0.4, '#fef08a');
  frontGrad.addColorStop(0.7, '#fb923c');
  frontGrad.addColorStop(1, '#ec4899');
  ctx.strokeStyle = frontGrad;
  ctx.lineWidth = size * 0.022;
  ctx.stroke();
  ctx.restore();
}

function drawMoonlitMountain(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = '#02040a';
  ctx.fillRect(0, 0, size, size);

  // Night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, size * 0.7);
  sky.addColorStop(0, '#070b1a');
  sky.addColorStop(0.45, '#171d42');
  sky.addColorStop(1, '#2d1b4e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size * 0.72);

  // Crimson-gold full moon
  const mx = size * 0.5;
  const my = size * 0.33;
  const moonGlow = ctx.createRadialGradient(mx, my, size * 0.05, mx, my, size * 0.34);
  moonGlow.addColorStop(0, '#fff7ed');
  moonGlow.addColorStop(0.32, '#fdba74');
  moonGlow.addColorStop(0.55, 'rgba(244, 63, 94, 0.45)');
  moonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(0, 0, size, size);

  ctx.beginPath();
  ctx.arc(mx, my, size * 0.135, 0, Math.PI * 2);
  const moonDisk = ctx.createLinearGradient(mx, my - size * 0.14, mx, my + size * 0.14);
  moonDisk.addColorStop(0, '#fffbeb');
  moonDisk.addColorStop(0.6, '#fb923c');
  moonDisk.addColorStop(1, '#f43f5e');
  ctx.fillStyle = moonDisk;
  ctx.fill();

  // Star arcs
  let seed = 777;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size * 0.56;
    const r = size * (0.0015 + rand() * 0.0035);
    ctx.fillStyle = rand() > 0.3 ? 'rgba(224, 242, 254, 0.9)' : 'rgba(253, 224, 71, 0.85)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main snow peak (Fuji-inspired silhouette)
  const horizon = size * 0.68;
  ctx.beginPath();
  ctx.moveTo(size * 0.06, horizon);
  ctx.quadraticCurveTo(size * 0.33, size * 0.62, size * 0.45, size * 0.38);
  ctx.lineTo(size * 0.55, size * 0.38);
  ctx.quadraticCurveTo(size * 0.67, size * 0.62, size * 0.94, horizon);
  ctx.closePath();
  const mGrad = ctx.createLinearGradient(0, size * 0.38, 0, horizon);
  mGrad.addColorStop(0, '#e0f2fe');
  mGrad.addColorStop(0.28, '#7dd3fc');
  mGrad.addColorStop(0.55, '#1e3a8a');
  mGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = mGrad;
  ctx.fill();

  // Snow cap ridges
  ctx.beginPath();
  ctx.moveTo(size * 0.45, size * 0.38);
  ctx.lineTo(size * 0.55, size * 0.38);
  ctx.lineTo(size * 0.62, size * 0.49);
  ctx.lineTo(size * 0.56, size * 0.46);
  ctx.lineTo(size * 0.51, size * 0.51);
  ctx.lineTo(size * 0.46, size * 0.46);
  ctx.lineTo(size * 0.38, size * 0.50);
  ctx.closePath();
  const snowGrad = ctx.createLinearGradient(0, size * 0.38, 0, size * 0.51);
  snowGrad.addColorStop(0, '#ffffff');
  snowGrad.addColorStop(0.7, '#bae6fd');
  snowGrad.addColorStop(1, '#60a5fa');
  ctx.fillStyle = snowGrad;
  ctx.fill();

  // Shimmering water reflection below horizon
  const waterGrad = ctx.createLinearGradient(0, horizon, 0, size);
  waterGrad.addColorStop(0, '#0f172a');
  waterGrad.addColorStop(1, '#020617');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizon, size, size - horizon);

  for (let row = 0; row < 38; row++) {
    const t = row / 38;
    const y = horizon + size * 0.012 + t * (size - horizon - size * 0.03);
    const width = size * (0.28 - t * 0.14 + Math.sin(row * 1.9) * 0.04);
    ctx.strokeStyle =
      row % 3 === 0
        ? `rgba(253, 186, 116, ${0.85 - t * 0.55})`
        : `rgba(125, 211, 252, ${0.7 - t * 0.45})`;
    ctx.lineWidth = size * (0.0055 - t * 0.002);
    ctx.beginPath();
    ctx.moveTo(mx - width * 0.5, y);
    ctx.lineTo(mx + width * 0.5, y);
    ctx.stroke();
  }
}

export function createSampleArtworkCanvas(id: SampleId, size = 720): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (id === 'butterfly') {
    drawMorphoButterfly(ctx, size);
  } else if (id === 'eclipse') {
    drawSolarEclipse(ctx, size);
  } else {
    drawMoonlitMountain(ctx, size);
  }

  return canvas;
}
