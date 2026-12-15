import fs from 'node:fs/promises';
import zlib from 'node:zlib';

/**
 * Pure-Node PNG decoder fallback for environments where native sharp binary
 * is blocked by OS application control policy.
 */
function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngFallback(buffer) {
  const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!buffer.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error('Invalid PNG signature');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 2;
  let palette = null;
  let trns = null;
  const idatChunks = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'tRNS') {
      trns = data;
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 3 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format (bitDepth=${bitDepth}, colorType=${colorType})`);
  }

  const channels = colorType === 6 ? 4 : colorType === 3 ? 1 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * channels;
  const rgba = new Uint8Array(width * height * 4);

  let prevRow = new Uint8Array(stride);
  let rawIdx = 0;

  for (let y = 0; y < height; y++) {
    const filter = raw[rawIdx++];
    const row = new Uint8Array(stride);

    for (let i = 0; i < stride; i++) {
      const x = raw[rawIdx++];
      const a = i >= channels ? row[i - channels] : 0;
      const b = prevRow[i];
      const c = i >= channels ? prevRow[i - channels] : 0;

      if (filter === 0) row[i] = x;
      else if (filter === 1) row[i] = (x + a) & 0xff;
      else if (filter === 2) row[i] = (x + b) & 0xff;
      else if (filter === 3) row[i] = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) row[i] = (x + paethPredictor(a, b, c)) & 0xff;
      else throw new Error(`Unknown PNG filter type: ${filter}`);
    }

    for (let x = 0; x < width; x++) {
      const dst = (y * width + x) * 4;
      if (colorType === 3) {
        const palIdx = row[x];
        rgba[dst] = palette ? palette[palIdx * 3] : palIdx;
        rgba[dst + 1] = palette ? palette[palIdx * 3 + 1] : palIdx;
        rgba[dst + 2] = palette ? palette[palIdx * 3 + 2] : palIdx;
        rgba[dst + 3] = trns && palIdx < trns.length ? trns[palIdx] : 255;
      } else {
        const src = x * channels;
        rgba[dst] = row[src];
        rgba[dst + 1] = row[src + 1];
        rgba[dst + 2] = row[src + 2];
        rgba[dst + 3] = channels === 4 ? row[src + 3] : 255;
      }
    }

    prevRow = row;
  }

  return { width, height, data: rgba };
}

function sampleCroppedGrid(rgba, imgW, imgH, gridSize = 40) {
  // Crop tightly from top of hair to chin
  const cropLeft = Math.floor(imgW * 0.19);
  const cropTop = Math.floor(imgH * 0.02);
  const cropSize = Math.floor(Math.min(imgW * 0.62, imgH * 0.60));

  const grid = [];
  for (let gy = 0; gy < gridSize; gy++) {
    const row = [];
    const y0 = Math.floor(cropTop + (gy / gridSize) * cropSize);
    const y1 = Math.max(y0 + 1, Math.floor(cropTop + ((gy + 1) / gridSize) * cropSize));

    for (let gx = 0; gx < gridSize; gx++) {
      const x0 = Math.floor(cropLeft + (gx / gridSize) * cropSize);
      const x1 = Math.max(x0 + 1, Math.floor(cropLeft + ((gx + 1) / gridSize) * cropSize));

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;
      let count = 0;

      // Sample with step for speed on large images
      const stepY = Math.max(1, Math.floor((y1 - y0) / 4));
      const stepX = Math.max(1, Math.floor((x1 - x0) / 4));

      for (let py = y0; py < y1; py += stepY) {
        for (let px = x0; px < x1; px += stepX) {
          const idx = (py * imgW + px) * 4;
          rSum += rgba[idx];
          gSum += rgba[idx + 1];
          bSum += rgba[idx + 2];
          aSum += rgba[idx + 3];
          count++;
        }
      }

      row.push({
        r: rSum / count,
        g: gSum / count,
        b: bSum / count,
        a: aSum / count
      });
    }
    grid.push(row);
  }
  return grid;
}

function removeBackgroundMask(grid) {
  const h = grid.length;
  const w = grid[0].length;
  const isBg = Array.from({ length: h }, () => Array(w).fill(false));

  // Estimate background color from top corners
  const corners = [
    grid[0][0],
    grid[0][1],
    grid[1][0],
    grid[0][w - 1],
    grid[0][w - 2],
    grid[1][w - 1]
  ];
  const bgR = corners.reduce((s, c) => s + c.r, 0) / corners.length;
  const bgG = corners.reduce((s, c) => s + c.g, 0) / corners.length;
  const bgB = corners.reduce((s, c) => s + c.b, 0) / corners.length;

  function looksLikeBackground(cell, x, y) {
    if (cell.a < 40) return true;
    const rgDiff = cell.r - cell.g;
    const dist = Math.hypot(cell.r - bgR, cell.g - bgG, cell.b - bgB);
    const lum = 0.299 * cell.r + 0.587 * cell.g + 0.114 * cell.b;
    // Protect dark hair (low lum) and warm skin/beard
    if (lum < 62) return false;
    if (rgDiff > 14 && cell.r > cell.b + 18) return false;
    const nx = (x - w / 2) / (w / 2);
    const ny = (y - h / 2) / (h / 2);
    const radial = Math.hypot(nx, ny);
    // Olive-green background has g >= r - 6 and moderate distance from corner sample
    if (cell.g >= cell.r - 6 && dist < 68 && radial > 0.55) return true;
    return dist < (radial > 0.7 ? 56 : 36);
  }

  // Flood fill from top, left, and right borders (not bottom neck/chin center)
  const queue = [];
  for (let x = 0; x < w; x++) {
    queue.push([x, 0]);
  }
  for (let y = 0; y < h; y++) {
    queue.push([0, y], [w - 1, y]);
  }

  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x < 0 || x >= w || y < 0 || y >= h || isBg[y][x]) continue;
    if (!looksLikeBackground(grid[y][x], x, y)) continue;
    isBg[y][x] = true;
    queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }

  // Softly trim bottom-left and bottom-right corners below jawline
  for (let y = Math.floor(h * 0.78); y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = Math.abs(x - w * 0.5) / (w * 0.5);
      const dy = (y - h * 0.78) / (h * 0.22);
      if (dx > 0.62 - dy * 0.12 && looksLikeBackground(grid[y][x], x, y)) {
        isBg[y][x] = true;
      }
    }
  }

  return isBg;
}

/**
 * Generates a 40x40 grid of level indices (null = transparent background, 0..6 = 7 red shades).
 * Uses sharp when available (e.g. Linux CI), falling back to pure-Node PNG decoding if
 * Windows Application Control blocks native .node binaries.
 */
export async function processPortrait(avatarPath, gridSize = 40) {
  let rgba;
  let imgW;
  let imgH;

  try {
    const sharpMod = await import('sharp');
    const sharp = sharpMod.default;
    const { data, info } = await sharp(avatarPath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    rgba = data;
    imgW = info.width;
    imgH = info.height;
  } catch {
    const fileBuf = await fs.readFile(avatarPath);
    const decoded = decodePngFallback(fileBuf);
    rgba = decoded.data;
    imgW = decoded.width;
    imgH = decoded.height;
  }

  const sampled = sampleCroppedGrid(rgba, imgW, imgH, gridSize);
  const bgMask = removeBackgroundMask(sampled);

  // Compute luminance for foreground pixels
  const lums = [];
  const lumGrid = sampled.map((row, y) =>
    row.map((cell, x) => {
      if (bgMask[y][x]) return null;
      const lum = (0.299 * cell.r + 0.587 * cell.g + 0.114 * cell.b) / 255;
      lums.push(lum);
      return lum;
    })
  );

  // Percentile-based normalization to preserve hair, eyes, moustache, beard & highlights
  const sorted = [...lums].sort((a, b) => a - b);
  const pLow = sorted[Math.floor(sorted.length * 0.03)] ?? 0.04;
  const pHigh = sorted[Math.floor(sorted.length * 0.95)] ?? 0.90;
  const span = Math.max(0.15, pHigh - pLow);

  // Local contrast boost (3x3 unsharp mask on luminance)
  const enhanced = lumGrid.map((row, y) =>
    row.map((lum, x) => {
      if (lum === null) return null;
      let sum = 0;
      let cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ny = y + dy;
          const nx = x + dx;
          if (ny >= 0 && ny < gridSize && nx >= 0 && nx < gridSize && lumGrid[ny][nx] !== null) {
            sum += lumGrid[ny][nx];
            cnt++;
          }
        }
      }
      const avg = cnt > 0 ? sum / cnt : lum;
      const sharpened = lum + 0.65 * (lum - avg);
      const norm = Math.max(0, Math.min(1, (sharpened - pLow) / span));
      // S-curve contrast for crisp eyes, moustache, beard, and highlights
      const curved = norm < 0.5 ? 2 * norm * norm : 1 - Math.pow(-2 * norm + 2, 2) / 2;
      return Math.min(6, Math.max(0, Math.floor(curved * 6.999)));
    })
  );

  return enhanced;
}
