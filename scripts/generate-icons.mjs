import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Pure-Node RGBA PNG encoder (zero native deps)
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Render the Lumina ("尘光") luminous eclipse-ring & stardust icon
function renderLuminaRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  const half = size * 0.5;

  // Deterministic dust dots
  const stars = [];
  let seed = 202612;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 64; i++) {
    const a = rand() * Math.PI * 2;
    const rad = 0.24 + rand() * 0.20;
    stars.push({
      x: 0.5 + Math.cos(a) * rad,
      y: 0.5 + Math.sin(a) * rad,
      r: 0.008 + rand() * 0.015,
      gold: rand() > 0.45,
    });
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;
      const dx = nx - 0.5;
      const dy = ny - 0.5;

      // Rounded squircle icon mask
      const ax = Math.abs(dx) * 2;
      const ay = Math.abs(dy) * 2;
      const cornerR = 0.24;
      const qx = Math.max(ax - (1 - cornerR), 0);
      const qy = Math.max(ay - (1 - cornerR), 0);
      const sdf = Math.hypot(qx, qy) - cornerR;
      const mask = Math.max(0, Math.min(1, (-sdf * size * 0.65) + 0.5));

      const dist = Math.hypot(dx, dy);

      // Deep obsidian radial base
      let r = 6 + Math.max(0, 1 - dist * 2.1) * 14;
      let g = 8 + Math.max(0, 1 - dist * 2.1) * 18;
      let b = 15 + Math.max(0, 1 - dist * 2.0) * 32;

      // Luminous main corona ring
      const ringDist = Math.abs(dist - 0.23);
      const ringGlow = Math.exp(-ringDist * ringDist * 950);
      const angle = Math.atan2(dy, dx);
      const gradT = (Math.cos(angle + 0.6) + 1) * 0.5; // 0 = cyan/violet, 1 = amber/gold

      r += ringGlow * (65 + gradT * 190);
      g += ringGlow * (165 + gradT * 60);
      b += ringGlow * (255 - gradT * 135);

      // Tilted stardust orbit ellipse
      const ca = Math.cos(-0.45);
      const sa = Math.sin(-0.45);
      const rx = dx * ca - dy * sa;
      const ry = dx * sa + dy * ca;
      const ellDist = Math.abs(Math.hypot(rx / 0.35, ry / 0.12) - 1.0);
      const ellGlow = Math.exp(-ellDist * ellDist * 140) * 0.9;
      r += ellGlow * (110 + gradT * 145);
      g += ellGlow * (210 + gradT * 30);
      b += ellGlow * (255 - gradT * 90);

      // Dark eclipse core contrast
      if (dist < 0.20) {
        const coreMask = Math.min(1, (0.20 - dist) * 28);
        r *= 1 - coreMask * 0.88;
        g *= 1 - coreMask * 0.88;
        b *= 1 - coreMask * 0.88;
      }

      // Diamond flare at top-right of ring
      const fdx = nx - (0.5 + Math.cos(-0.65) * 0.23);
      const fdy = ny - (0.5 + Math.sin(-0.65) * 0.23);
      const flare = Math.exp(-(fdx * fdx + fdy * fdy) * 380);
      r += flare * 255;
      g += flare * 238;
      b += flare * 195;

      // Subtle golden/cyan stardust sparkles
      for (const s of stars) {
        const sdx = nx - s.x;
        const sdy = ny - s.y;
        const d2 = sdx * sdx + sdy * sdy;
        if (d2 < s.r * s.r * 2.5) {
          const sg = Math.exp(-d2 / (s.r * s.r * 0.45));
          if (s.gold) {
            r += sg * 240;
            g += sg * 200;
            b += sg * 110;
          } else {
            r += sg * 110;
            g += sg * 220;
            b += sg * 255;
          }
        }
      }

      const idx = (y * size + x) * 4;
      buf[idx] = Math.min(255, Math.max(0, Math.round(r)));
      buf[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
      buf[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      buf[idx + 3] = Math.round(mask * 255);
    }
  }
  return buf;
}

function createIcoFromPngs(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6 + count * 16);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  let offset = header.length;
  const payloads = [];

  entries.forEach(({ size, png }, idx) => {
    const pos = 6 + idx * 16;
    header[pos] = size >= 256 ? 0 : size;
    header[pos + 1] = size >= 256 ? 0 : size;
    header[pos + 2] = 0; // palette
    header[pos + 3] = 0; // reserved
    header.writeUInt16LE(1, pos + 4); // planes
    header.writeUInt16LE(32, pos + 6); // bpp
    header.writeUInt32LE(png.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += png.length;
    payloads.push(png);
  });

  return Buffer.concat([header, ...payloads]);
}

const root = process.cwd();
const tauriIconsDir = path.join(root, 'src-tauri', 'icons');
fs.mkdirSync(tauriIconsDir, { recursive: true });

const png32 = encodePng(32, 32, renderLuminaRgba(32));
const png48 = encodePng(48, 48, renderLuminaRgba(48));
const png128 = encodePng(128, 128, renderLuminaRgba(128));
const png256 = encodePng(256, 256, renderLuminaRgba(256));
const png512 = encodePng(512, 512, renderLuminaRgba(512));

fs.writeFileSync(path.join(tauriIconsDir, '32x32.png'), png32);
fs.writeFileSync(path.join(tauriIconsDir, '128x128.png'), png128);
fs.writeFileSync(path.join(tauriIconsDir, '128x128@2x.png'), png256);
fs.writeFileSync(path.join(tauriIconsDir, 'icon.png'), png512);
fs.writeFileSync(
  path.join(tauriIconsDir, 'icon.ico'),
  createIcoFromPngs([
    { size: 32, png: png32 },
    { size: 48, png: png48 },
    { size: 128, png: png128 },
    { size: 256, png: png256 },
  ])
);

// Also write favicon in public/
const publicDir = path.join(root, 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'favicon.png'), png128);

// Update Android mipmap launcher icons if android/ exists
const androidResDir = path.join(root, 'android', 'app', 'src', 'main', 'res');
if (fs.existsSync(androidResDir)) {
  const androidDensities = [
    ['mipmap-mdpi', 48],
    ['mipmap-hdpi', 72],
    ['mipmap-xhdpi', 96],
    ['mipmap-xxhdpi', 144],
    ['mipmap-xxxhdpi', 192],
  ];
  for (const [folder, px] of androidDensities) {
    const dir = path.join(androidResDir, folder);
    if (!fs.existsSync(dir)) continue;
    const iconBuf = encodePng(px, px, renderLuminaRgba(px));
    for (const file of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      const target = path.join(dir, file);
      if (fs.existsSync(target)) {
        fs.writeFileSync(target, iconBuf);
      }
    }
  }
  console.log('Updated Android mipmap launcher icons.');
}

console.log('Generated Tauri icons + favicon successfully.');
