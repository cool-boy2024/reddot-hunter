/**
 * RedDot Hunter Desktop — Cross-Platform Screen Vision Red-Dot Detector
 * Scans an RGBA/BGRA bitmap buffer using HSV thresholding and connected-component clustering,
 * filters out macOS traffic-light buttons, AND computes a 64-bucket vertical strip signature
 * so multi-round scroll hunting reliably detects scroll top/bottom boundaries.
 */
function isNotificationRed(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  if (max < 0.62 || d < 0.34) return false;
  const s = d / max;
  if (s < 0.52) return false;

  let h = 0;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return h <= 16 || h >= 332;
}

function hasYellowNeighbor(buf, width, height, cx, cy, isBGRA) {
  for (let dx = 16; dx <= 24; dx += 2) {
    const px = Math.round(cx + dx);
    const py = Math.round(cy);
    if (px < 0 || px >= width || py < 0 || py >= height) continue;
    const i = (py * width + px) * 4;
    const r = isBGRA ? buf[i + 2] : buf[i];
    const g = buf[i + 1];
    const b = isBGRA ? buf[i] : buf[i + 2];
    if (r > 215 && g > 158 && g < 225 && b < 85) return true;
  }
  return false;
}

function computeStripSignature(buf, width, height, centerX, isBGRA) {
  const buckets = 64;
  const sig = new Float32Array(buckets);
  const cx = Math.max(20, Math.min(width - 21, Math.round(centerX)));
  const yStart = Math.floor(height * 0.14);
  const yEnd = Math.floor(height * 0.9);
  const span = Math.max(1, yEnd - yStart);

  for (let b = 0; b < buckets; b++) {
    const py = yStart + Math.floor((b * span) / buckets);
    let sum = 0;
    let count = 0;
    for (let dx = -18; dx <= 18; dx += 6) {
      const px = Math.max(0, Math.min(width - 1, cx + dx));
      const i = (py * width + px) * 4;
      const r = isBGRA ? buf[i + 2] : buf[i];
      const g = buf[i + 1];
      const bl = isBGRA ? buf[i] : buf[i + 2];
      sum += (0.299 * r + 0.587 * g + 0.114 * bl) / 255;
      count++;
    }
    sig[b] = sum / Math.max(1, count);
  }
  return sig;
}

function signatureDistance(a, b) {
  if (!a || !b || a.length !== b.length || a.length === 0) return 1.0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return sum / a.length;
}

function detectRedDotsFromBitmap(buf, width, height, { scaleX = 1, scaleY = 1, isBGRA = true, anchorX = null, includeSignature = false } = {}) {
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = isBGRA ? buf[i + 2] : buf[i];
      const g = buf[i + 1];
      const b = isBGRA ? buf[i] : buf[i + 2];
      if (isNotificationRed(r, g, b)) {
        mask[y * width + x] = 1;
      }
    }
  }

  const visited = new Uint8Array(width * height);
  const dots = [];
  const queue = new Int32Array(2048);

  for (let y = 26; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (!mask[idx] || visited[idx]) continue;

      visited[idx] = 1;
      let head = 0;
      let tail = 0;
      queue[tail++] = idx;
      let minX = x, maxX = x, minY = y, maxY = y, count = 0;

      while (head < tail) {
        const cur = queue[head++];
        count++;
        const cx = cur % width;
        const cy = (cur / width) | 0;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (tail > 1800) continue;
        const nbs = [
          [cx - 1, cy],
          [cx + 1, cy],
          [cx, cy - 1],
          [cx, cy + 1]
        ];
        for (const [nx, ny] of nbs) {
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            const ni = ny * width + nx;
            if (mask[ni] && !visited[ni] && tail < queue.length) {
              visited[ni] = 1;
              queue[tail++] = ni;
            }
          }
        }
      }

      const bw = (maxX - minX + 1) * scaleX;
      const bh = (maxY - minY + 1) * scaleY;
      if (bw < 7 || bh < 7 || bw > 44 || bh > 30) continue;
      const aspect = bw / Math.max(1, bh);
      if (aspect < 0.65 || aspect > 2.6) continue;
      const fillRatio = (count * scaleX * scaleY) / Math.max(1, bw * bh);
      if (fillRatio < 0.32) continue;

      const centerX = ((minX + maxX) * 0.5) * scaleX;
      const centerY = ((minY + maxY) * 0.5) * scaleY;

      if (hasYellowNeighbor(buf, width, height, (minX + maxX) * 0.5, (minY + maxY) * 0.5, isBGRA)) {
        continue;
      }

      dots.push({
        x: centerX,
        y: centerY,
        clickX: Math.max(24, centerX - 72),
        clickY: centerY,
        width: bw,
        height: bh
      });
    }
  }

  dots.sort((a, b) => (Math.abs(a.y - b.y) > 18 ? a.y - b.y : a.x - b.x));
  if (!includeSignature) return dots;

  const sampleX = (anchorX ?? dots[0]?.clickX ?? width * scaleX * 0.25) / Math.max(0.25, scaleX);
  const stripSignature = computeStripSignature(buf, width, height, sampleX, isBGRA);
  return { dots, stripSignature };
}

module.exports = { detectRedDotsFromBitmap, signatureDistance };
