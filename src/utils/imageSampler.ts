import type { SampledParticles } from '../types';

/**
 * Samples an image or canvas into up to `targetCount` 3D particles with
 * luminance + local edge-contrast depth mapping.
 */
export function sampleVisualToParticles(
  source: HTMLImageElement | HTMLCanvasElement,
  targetCount: number,
  sourceName: string
): SampledParticles {
  const rawW =
    source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const rawH =
    source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;

  const aspect = rawW / Math.max(1, rawH);

  // Helper to rasterize source at a given total pixel budget and collect valid pixels
  const rasterizeAndFilter = (pixelBudget: number) => {
    const gridW = Math.max(64, Math.round(Math.sqrt(pixelBudget * aspect)));
    const gridH = Math.max(64, Math.round(pixelBudget / gridW));

    const canvas = document.createElement('canvas');
    canvas.width = gridW;
    canvas.height = gridH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('无法初始化 2D 采样画布');
    }

    ctx.drawImage(source, 0, 0, gridW, gridH);
    const { data } = ctx.getImageData(0, 0, gridW, gridH);
    const totalPixels = gridW * gridH;

    const lumaBuf = new Float32Array(totalPixels);
    let darkCount = 0;

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const a = data[idx + 3] / 255;
      const r = (data[idx] / 255) * a;
      const g = (data[idx + 1] / 255) * a;
      const b = (data[idx + 2] / 255) * a;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      lumaBuf[i] = luma;
      if (luma < 0.04 || a < 0.08) darkCount++;
    }

    const hasDarkBackdrop = darkCount / totalPixels > 0.18;
    const minLumaThreshold = hasDarkBackdrop ? 0.032 : 0.0;

    const keptIndices: number[] = [];
    for (let i = 0; i < totalPixels; i++) {
      const alpha = data[i * 4 + 3];
      if (alpha < 20) continue;
      if (lumaBuf[i] >= minLumaThreshold) {
        keptIndices.push(i);
      }
    }

    return { gridW, gridH, data, totalPixels, lumaBuf, keptIndices };
  };

  // Pass 1: sample near target density
  const initialBudget = Math.min(260_000, Math.max(36_000, Math.round(targetCount * 1.15)));
  let pass = rasterizeAndFilter(initialBudget);

  // Pass 2: if dark backdrop trimmed away >20% of pixels, scale grid up so subject still hits targetCount
  if (pass.keptIndices.length > 500 && pass.keptIndices.length < targetCount * 0.92) {
    const keepRatio = pass.keptIndices.length / pass.totalPixels;
    const boostedBudget = Math.min(580_000, Math.round((targetCount / Math.max(0.15, keepRatio)) * 1.08));
    if (boostedBudget > initialBudget * 1.15) {
      pass = rasterizeAndFilter(boostedBudget);
    }
  }

  const { gridW, gridH, data, totalPixels, lumaBuf, keptIndices } = pass;

  // Fallback if image was completely dark
  const candidates = keptIndices.length > 500 ? keptIndices : Array.from({ length: totalPixels }, (_, i) => i);

  // Uniform deterministic stride/subsampling to match targetCount cleanly
  const finalCount = Math.min(candidates.length, targetCount);
  const positions = new Float32Array(finalCount * 3);
  const colors = new Float32Array(finalCount * 3);
  const randoms = new Float32Array(finalCount * 4);
  const lumas = new Float32Array(finalCount);

  // World scale: fit nicely inside [-2.6, 2.6] on longest side
  const maxWorldSpan = 5.2;
  const worldW = aspect >= 1 ? maxWorldSpan : maxWorldSpan * aspect;
  const worldH = aspect >= 1 ? maxWorldSpan / aspect : maxWorldSpan;

  // Deterministic PRNG for repeatable cinematic recordings
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const step = candidates.length / finalCount;

  for (let k = 0; k < finalCount; k++) {
    const pixelIndex = candidates[Math.min(candidates.length - 1, Math.floor(k * step))];
    const px = pixelIndex % gridW;
    const py = Math.floor(pixelIndex / gridW);

    const u = px / Math.max(1, gridW - 1);
    const v = py / Math.max(1, gridH - 1);

    // Subtle sub-pixel jitter removes grid moire aliasing
    const jx = (rand() - 0.5) * (worldW / gridW) * 0.72;
    const jy = (rand() - 0.5) * (worldH / gridH) * 0.72;

    const wx = (u - 0.5) * worldW + jx;
    const wy = (0.5 - v) * worldH + jy;

    const luma = lumaBuf[pixelIndex];

    // Local edge sharpness enhances 3D facial features and contours
    const leftLuma = px > 0 ? lumaBuf[pixelIndex - 1] : luma;
    const rightLuma = px < gridW - 1 ? lumaBuf[pixelIndex + 1] : luma;
    const upLuma = py > 0 ? lumaBuf[pixelIndex - gridW] : luma;
    const downLuma = py < gridH - 1 ? lumaBuf[pixelIndex + gridW] : luma;
    const edge =
      Math.abs(rightLuma - leftLuma) * 0.5 + Math.abs(downLuma - upLuma) * 0.5;

    // Gentle dome + luminance relief + edge micro-extrusion
    const distCenter = Math.hypot(u - 0.5, v - 0.5);
    const reliefZ = (luma - 0.35) * 1.15 + edge * 0.45 - distCenter * 0.18;

    const p3 = k * 3;
    positions[p3] = wx;
    positions[p3 + 1] = wy;
    positions[p3 + 2] = reliefZ;

    const idx = pixelIndex * 4;
    colors[p3] = data[idx] / 255;
    colors[p3 + 1] = data[idx + 1] / 255;
    colors[p3 + 2] = data[idx + 2] / 255;

    const r4 = k * 4;
    randoms[r4] = rand(); // angle/delay seed
    randoms[r4 + 1] = rand(); // radius seed
    randoms[r4 + 2] = rand(); // z scatter seed
    randoms[r4 + 3] = rand(); // shimmer phase

    lumas[k] = Math.min(1, luma + edge * 0.25);
  }

  return {
    positions,
    colors,
    randoms,
    lumas,
    count: finalCount,
    width: worldW,
    height: worldH,
    sourceName,
  };
}

export function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片读取失败，请更换 JPG / PNG / WebP 格式'));
    };
    img.src = url;
  });
}
