#!/usr/bin/env node
/**
 * RedDot Hunter — Zero-Dependency Builder
 * 1. Bundles core/*.js into core/reddot-hunter.bundle.js
 * 2. Syncs the bundle into extension/, desktop/macos/, and desktop/electron/
 * 3. Generates crisp PNG icons (16, 48, 128) for the Browser Extension using pure Node zlib!
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const CORE_FILES = [
  'core/voice-packs.js',
  'core/audio.js',
  'core/particles.js',
  'core/characters.js',
  'core/detector.js',
  'core/engine.js'
];

// 1. Build single-file bundle
const banner = `/*! RedDot Hunter Core Bundle — Generated ${new Date().toISOString()} */\n`;
const bundleBody = CORE_FILES.map((rel) => {
  const full = path.join(rootDir, rel);
  return `\n/* === ${rel} === */\n` + fs.readFileSync(full, 'utf8');
}).join('\n');

const bundleText = banner + bundleBody + '\n';
const targets = [
  'core/reddot-hunter.bundle.js',
  'extension/reddot-hunter.bundle.js',
  'desktop/macos/reddot-hunter.bundle.js',
  'desktop/electron/reddot-hunter.bundle.js'
];

for (const rel of targets) {
  const dest = path.join(rootDir, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, bundleText, 'utf8');
}
console.log(`✅ Built & synced core bundle (${(bundleText.length / 1024).toFixed(1)} KB) to ${targets.length} targets.`);

// 2. Pure-Node PNG Encoder for crisp Hakimi + Shattered Red Dot extension icons
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0;
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))]);
}

function renderHakimiIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size * 0.48;
  const cy = size * 0.54;
  const headR = size * 0.34;
  const dotX = size * 0.78;
  const dotY = size * 0.24;
  const dotR = size * 0.16;

  function setPx(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    const alpha = a / 255;
    const inv = 1 - alpha;
    buf[i] = Math.round(r * alpha + buf[i] * inv);
    buf[i + 1] = Math.round(g * alpha + buf[i + 1] * inv);
    buf[i + 2] = Math.round(b * alpha + buf[i + 2] * inv);
    buf[i + 3] = Math.min(255, Math.round(a + buf[i + 3] * inv));
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Rounded dark slate app tile background
      const nx = Math.abs(x - size / 2) / (size / 2);
      const ny = Math.abs(y - size / 2) / (size / 2);
      const corner = Math.hypot(Math.max(0, nx - 0.62), Math.max(0, ny - 0.62));
      if (corner <= 0.38) {
        setPx(x, y, 24, 26, 33, 255);
      }

      // Round orange Hakimi head ("圆头耄耋")
      const dh = Math.hypot(x - cx, y - cy);
      if (dh <= headR) {
        setPx(x, y, 242, 153, 63, 255);
        // Cream muzzle
        const dm = Math.hypot((x - cx) * 0.9, (y - (cy + headR * 0.28)) * 1.25);
        if (dm <= headR * 0.52) setPx(x, y, 255, 243, 220, 255);
        // Fierce yellow eyes
        const el = Math.hypot(x - (cx - headR * 0.34), y - (cy - headR * 0.08));
        const er = Math.hypot(x - (cx + headR * 0.34), y - (cy - headR * 0.08));
        if (el <= headR * 0.2 || er <= headR * 0.2) {
          setPx(x, y, 254, 240, 138, 255);
        }
        // Slit pupils
        if (
          (Math.abs(x - (cx - headR * 0.34)) <= Math.max(1, size * 0.025) && Math.abs(y - (cy - headR * 0.08)) <= headR * 0.14) ||
          (Math.abs(x - (cx + headR * 0.34)) <= Math.max(1, size * 0.025) && Math.abs(y - (cy - headR * 0.08)) <= headR * 0.14)
        ) {
          setPx(x, y, 26, 18, 12, 255);
        }
        // Hissing mouth
        const dmouth = Math.hypot((x - cx) * 0.9, (y - (cy + headR * 0.42)) * 1.2);
        if (dmouth <= headR * 0.24) setPx(x, y, 165, 28, 36, 255);
      }

      // Red notification dot in top-right with crisp white slash through it!
      const dd = Math.hypot(x - dotX, y - dotY);
      if (dd <= dotR) {
        setPx(x, y, 242, 72, 72, 255);
        if (Math.abs((x - dotX) + (y - dotY)) <= Math.max(1.2, size * 0.03)) {
          setPx(x, y, 255, 255, 255, 255);
        }
      }
    }
  }
  return encodePNG(size, size, buf);
}

const iconDir = path.join(rootDir, 'extension/icons');
fs.mkdirSync(iconDir, { recursive: true });
for (const sz of [16, 48, 128]) {
  fs.writeFileSync(path.join(iconDir, `icon${sz}.png`), renderHakimiIcon(sz));
}
console.log('✅ Generated extension PNG icons (16x16, 48x48, 128x128).');
