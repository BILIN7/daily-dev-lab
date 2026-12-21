import React, { useState, useMemo, useRef } from 'react';
import {
  QrCode,
  Link2,
  Wifi,
  Contact,
  Mail,
  Download,
  Copy,
  Check,
  Palette,
  Sliders,
  Sparkles,
  Image as ImageIcon,
  Eye,
  EyeOff,
  AlertTriangle,
  ShieldCheck,
  Layers,
  Upload,
  Trash2,
  Cpu,
} from 'lucide-react';

// ============================================================================
// ISO/IEC 18004 Pure-TypeScript QR Code Encoder (Byte Mode, Versions 1-13)
// ============================================================================

type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
type ModuleRole = 'finder' | 'timing' | 'alignment' | 'format' | 'version' | 'dark' | 'data';

interface VersionSpec {
  version: number;
  ecPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
}

const EC_FORMAT_BITS: Record<ErrorCorrectionLevel, number> = {
  L: 0b01,
  M: 0b00,
  Q: 0b11,
  H: 0b10,
};

// ISO 18004 Table 9 block specifications for Versions 1-13
const QR_SPECS: Record<ErrorCorrectionLevel, VersionSpec[]> = {
  L: [
    { version: 1, ecPerBlock: 7, g1Blocks: 1, g1Data: 19, g2Blocks: 0, g2Data: 0 },
    { version: 2, ecPerBlock: 10, g1Blocks: 1, g1Data: 34, g2Blocks: 0, g2Data: 0 },
    { version: 3, ecPerBlock: 15, g1Blocks: 1, g1Data: 55, g2Blocks: 0, g2Data: 0 },
    { version: 4, ecPerBlock: 20, g1Blocks: 1, g1Data: 80, g2Blocks: 0, g2Data: 0 },
    { version: 5, ecPerBlock: 26, g1Blocks: 1, g1Data: 108, g2Blocks: 0, g2Data: 0 },
    { version: 6, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 0, g2Data: 0 },
    { version: 7, ecPerBlock: 20, g1Blocks: 2, g1Data: 78, g2Blocks: 0, g2Data: 0 },
    { version: 8, ecPerBlock: 24, g1Blocks: 2, g1Data: 97, g2Blocks: 0, g2Data: 0 },
    { version: 9, ecPerBlock: 30, g1Blocks: 2, g1Data: 116, g2Blocks: 0, g2Data: 0 },
    { version: 10, ecPerBlock: 18, g1Blocks: 2, g1Data: 68, g2Blocks: 2, g2Data: 69 },
    { version: 11, ecPerBlock: 20, g1Blocks: 4, g1Data: 81, g2Blocks: 0, g2Data: 0 },
    { version: 12, ecPerBlock: 24, g1Blocks: 2, g1Data: 92, g2Blocks: 2, g2Data: 93 },
    { version: 13, ecPerBlock: 26, g1Blocks: 4, g1Data: 107, g2Blocks: 0, g2Data: 0 },
  ],
  M: [
    { version: 1, ecPerBlock: 10, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0 },
    { version: 2, ecPerBlock: 16, g1Blocks: 1, g1Data: 28, g2Blocks: 0, g2Data: 0 },
    { version: 3, ecPerBlock: 26, g1Blocks: 1, g1Data: 44, g2Blocks: 0, g2Data: 0 },
    { version: 4, ecPerBlock: 18, g1Blocks: 2, g1Data: 32, g2Blocks: 0, g2Data: 0 },
    { version: 5, ecPerBlock: 24, g1Blocks: 2, g1Data: 43, g2Blocks: 0, g2Data: 0 },
    { version: 6, ecPerBlock: 16, g1Blocks: 4, g1Data: 27, g2Blocks: 0, g2Data: 0 },
    { version: 7, ecPerBlock: 18, g1Blocks: 4, g1Data: 31, g2Blocks: 0, g2Data: 0 },
    { version: 8, ecPerBlock: 22, g1Blocks: 2, g1Data: 38, g2Blocks: 2, g2Data: 39 },
    { version: 9, ecPerBlock: 22, g1Blocks: 3, g1Data: 36, g2Blocks: 2, g2Data: 37 },
    { version: 10, ecPerBlock: 26, g1Blocks: 4, g1Data: 43, g2Blocks: 1, g2Data: 44 },
    { version: 11, ecPerBlock: 30, g1Blocks: 1, g1Data: 50, g2Blocks: 4, g2Data: 51 },
    { version: 12, ecPerBlock: 22, g1Blocks: 6, g1Data: 36, g2Blocks: 2, g2Data: 37 },
    { version: 13, ecPerBlock: 22, g1Blocks: 8, g1Data: 37, g2Blocks: 1, g2Data: 38 },
  ],
  Q: [
    { version: 1, ecPerBlock: 13, g1Blocks: 1, g1Data: 13, g2Blocks: 0, g2Data: 0 },
    { version: 2, ecPerBlock: 22, g1Blocks: 1, g1Data: 22, g2Blocks: 0, g2Data: 0 },
    { version: 3, ecPerBlock: 18, g1Blocks: 2, g1Data: 17, g2Blocks: 0, g2Data: 0 },
    { version: 4, ecPerBlock: 26, g1Blocks: 2, g1Data: 24, g2Blocks: 0, g2Data: 0 },
    { version: 5, ecPerBlock: 18, g1Blocks: 2, g1Data: 15, g2Blocks: 2, g2Data: 16 },
    { version: 6, ecPerBlock: 24, g1Blocks: 4, g1Data: 19, g2Blocks: 0, g2Data: 0 },
    { version: 7, ecPerBlock: 18, g1Blocks: 2, g1Data: 14, g2Blocks: 4, g2Data: 15 },
    { version: 8, ecPerBlock: 22, g1Blocks: 4, g1Data: 18, g2Blocks: 2, g2Data: 19 },
    { version: 9, ecPerBlock: 20, g1Blocks: 4, g1Data: 16, g2Blocks: 4, g2Data: 17 },
    { version: 10, ecPerBlock: 24, g1Blocks: 6, g1Data: 19, g2Blocks: 2, g2Data: 20 },
    { version: 11, ecPerBlock: 28, g1Blocks: 4, g1Data: 22, g2Blocks: 4, g2Data: 23 },
    { version: 12, ecPerBlock: 26, g1Blocks: 4, g1Data: 20, g2Blocks: 6, g2Data: 21 },
    { version: 13, ecPerBlock: 24, g1Blocks: 8, g1Data: 20, g2Blocks: 4, g2Data: 21 },
  ],
  H: [
    { version: 1, ecPerBlock: 17, g1Blocks: 1, g1Data: 9, g2Blocks: 0, g2Data: 0 },
    { version: 2, ecPerBlock: 28, g1Blocks: 1, g1Data: 16, g2Blocks: 0, g2Data: 0 },
    { version: 3, ecPerBlock: 22, g1Blocks: 2, g1Data: 13, g2Blocks: 0, g2Data: 0 },
    { version: 4, ecPerBlock: 16, g1Blocks: 4, g1Data: 9, g2Blocks: 0, g2Data: 0 },
    { version: 5, ecPerBlock: 22, g1Blocks: 2, g1Data: 11, g2Blocks: 2, g2Data: 12 },
    { version: 6, ecPerBlock: 28, g1Blocks: 4, g1Data: 15, g2Blocks: 0, g2Data: 0 },
    { version: 7, ecPerBlock: 26, g1Blocks: 4, g1Data: 13, g2Blocks: 1, g2Data: 14 },
    { version: 8, ecPerBlock: 26, g1Blocks: 4, g1Data: 14, g2Blocks: 2, g2Data: 15 },
    { version: 9, ecPerBlock: 24, g1Blocks: 4, g1Data: 12, g2Blocks: 4, g2Data: 13 },
    { version: 10, ecPerBlock: 28, g1Blocks: 6, g1Data: 15, g2Blocks: 2, g2Data: 16 },
    { version: 11, ecPerBlock: 24, g1Blocks: 3, g1Data: 12, g2Blocks: 8, g2Data: 13 },
    { version: 12, ecPerBlock: 28, g1Blocks: 7, g1Data: 14, g2Blocks: 4, g2Data: 15 },
    { version: 13, ecPerBlock: 22, g1Blocks: 12, g1Data: 11, g2Blocks: 4, g2Data: 12 },
  ],
};

const ALIGNMENT_POSITIONS: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
  13: [6, 34, 62],
};

// GF(256) with primitive polynomial 0x11d (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount: number): number[] {
  let gen = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array<number>(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], GF_EXP[i]);
    }
    gen = next;
  }
  return gen;
}

function rsComputeEcc(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const buf = new Array<number>(data.length + ecCount).fill(0);
  for (let i = 0; i < data.length; i++) buf[i] = data[i];

  for (let i = 0; i < data.length; i++) {
    const factor = buf[i];
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        buf[i + j] ^= gfMul(gen[j], factor);
      }
    }
  }
  return buf.slice(data.length);
}

function computeFormatBits(ec: ErrorCorrectionLevel, mask: number): number {
  const data = (EC_FORMAT_BITS[ec] << 3) | mask;
  let rem = data << 10;
  const poly = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) {
      rem ^= poly << (i - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) {
      rem ^= poly << (i - 12);
    }
  }
  return (version << 12) | rem;
}

function applyMaskCondition(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function scorePenalty(matrix: number[][]): number {
  const n = matrix.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in row or column
  for (let r = 0; r < n; r++) {
    let runColor = matrix[r][0];
    let runLen = 1;
    for (let c = 1; c < n; c++) {
      if (matrix[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < n; c++) {
    let runColor = matrix[0][c];
    let runLen = 1;
    for (let r = 1; r < n; r++) {
      if (matrix[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = matrix[r][c];
      if (matrix[r][c + 1] === v && matrix[r + 1][c] === v && matrix[r + 1][c + 1] === v) {
        penalty += 3;
      }
    }
  }

  // Rule 3: Finder-like 1:1:3:1:1 patterns
  const matchPattern = (arr: number[], start: number, pat: number[]) => {
    for (let k = 0; k < pat.length; k++) {
      if (arr[start + k] !== pat[k]) return false;
    }
    return true;
  };
  const patA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const patB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n - 11; c++) {
      if (matchPattern(matrix[r], c, patA) || matchPattern(matrix[r], c, patB)) {
        penalty += 40;
      }
    }
  }
  const colArr = new Array<number>(n);
  for (let c = 0; c < n; c++) {
    for (let r = 0; r < n; r++) colArr[r] = matrix[r][c];
    for (let r = 0; r <= n - 11; r++) {
      if (matchPattern(colArr, r, patA) || matchPattern(colArr, r, patB)) {
        penalty += 40;
      }
    }
  }

  // Rule 4: Dark/light ratio balance
  let darkCount = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c] === 1) darkCount++;
    }
  }
  const percent = (darkCount * 100) / (n * n);
  const prev5 = Math.floor(percent / 5) * 5;
  const next5 = Math.ceil(percent / 5) * 5;
  penalty += Math.min(Math.abs(prev5 - 50) / 5, Math.abs(next5 - 50) / 5) * 10;

  return penalty;
}

interface QrEncodeResult {
  matrix: number[][];
  roles: ModuleRole[][];
  version: number;
  size: number;
  mask: number;
  penalty: number;
  byteCount: number;
  capacityBytes: number;
  totalCodewords: number;
  ecCodewords: number;
  truncated: boolean;
}

function encodeQrCode(text: string, ecLevel: ErrorCorrectionLevel): QrEncodeResult {
  const utf8Bytes = Array.from(new TextEncoder().encode(text || ' '));
  const specs = QR_SPECS[ecLevel];

  let chosenSpec = specs[specs.length - 1];
  let truncated = false;

  // Select smallest version that fits Byte mode header (4 bits mode + 8 or 16 bits count)
  for (const spec of specs) {
    const totalDataCodewords = spec.g1Blocks * spec.g1Data + spec.g2Blocks * spec.g2Data;
    const countBits = spec.version <= 9 ? 8 : 16;
    const availablePayloadBytes = Math.floor((totalDataCodewords * 8 - 4 - countBits) / 8);
    if (utf8Bytes.length <= availablePayloadBytes) {
      chosenSpec = spec;
      break;
    }
  }

  const totalDataCodewords =
    chosenSpec.g1Blocks * chosenSpec.g1Data + chosenSpec.g2Blocks * chosenSpec.g2Data;
  const countBits = chosenSpec.version <= 9 ? 8 : 16;
  const maxBytes = Math.floor((totalDataCodewords * 8 - 4 - countBits) / 8);
  const payloadBytes = utf8Bytes.slice(0, maxBytes);
  if (utf8Bytes.length > maxBytes) truncated = true;

  // 1. Build bit stream
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode indicator
  pushBits(payloadBytes.length, countBits);
  for (const b of payloadBytes) pushBits(b, 8);

  // Terminator (up to 4 zero bits)
  const totalDataBits = totalDataCodewords * 8;
  const termLen = Math.min(4, totalDataBits - bits.length);
  pushBits(0, termLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) bits.push(0);

  // Pad bytes 0xEC, 0x11 alternating
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < totalDataBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  // Convert bits to codewords
  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
    dataCodewords.push(byte);
  }

  // 2. Split into blocks & compute Reed-Solomon ECC
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;

  for (let i = 0; i < chosenSpec.g1Blocks; i++) {
    const block = dataCodewords.slice(offset, offset + chosenSpec.g1Data);
    offset += chosenSpec.g1Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEcc(block, chosenSpec.ecPerBlock));
  }
  for (let i = 0; i < chosenSpec.g2Blocks; i++) {
    const block = dataCodewords.slice(offset, offset + chosenSpec.g2Data);
    offset += chosenSpec.g2Data;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEcc(block, chosenSpec.ecPerBlock));
  }

  // 3. Interleave data & EC codewords
  const interleaved: number[] = [];
  const maxDataLen = Math.max(chosenSpec.g1Data, chosenSpec.g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) interleaved.push(blk[i]);
    }
  }
  for (let i = 0; i < chosenSpec.ecPerBlock; i++) {
    for (const ecBlk of ecBlocks) {
      interleaved.push(ecBlk[i]);
    }
  }

  const finalBits: number[] = [];
  for (const cw of interleaved) {
    for (let i = 7; i >= 0; i--) finalBits.push((cw >> i) & 1);
  }

  // 4. Construct base matrix with function patterns
  const size = 17 + 4 * chosenSpec.version;
  const baseMatrix = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const isFunction = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const roles: ModuleRole[][] = Array.from({ length: size }, () =>
    new Array<ModuleRole>(size).fill('data')
  );

  const setFunc = (r: number, c: number, val: number, role: ModuleRole) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    baseMatrix[r][c] = val;
    isFunction[r][c] = true;
    roles[r][c] = role;
  };

  // Finder patterns + 1-module separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        if (dr === -1 || dr === 7 || dc === -1 || dc === 7) {
          setFunc(r, c, 0, 'finder');
        } else {
          const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, isBorder || isCenter ? 1 : 0, 'finder');
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const alignCoords = ALIGNMENT_POSITIONS[chosenSpec.version] || [];
  for (const ar of alignCoords) {
    for (const ac of alignCoords) {
      if (isFunction[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark =
            Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFunc(ar + dr, ac + dc, isDark ? 1 : 0, 'alignment');
        }
      }
    }
  }

  // Timing patterns (row 6 and col 6)
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    if (!isFunction[6][i]) setFunc(6, i, bit, 'timing');
    if (!isFunction[i][6]) setFunc(i, 6, bit, 'timing');
  }

  // Dark module
  setFunc(size - 8, 8, 1, 'dark');

  // Reserve format info cells
  for (let i = 0; i <= 8; i++) {
    if (!isFunction[8][i]) setFunc(8, i, 0, 'format');
    if (!isFunction[i][8]) setFunc(i, 8, 0, 'format');
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunction[8][i]) setFunc(8, i, 0, 'format');
    if (i > size - 8 && !isFunction[i][8]) setFunc(i, 8, 0, 'format');
  }

  // Version info (version >= 7)
  if (chosenSpec.version >= 7) {
    const vBits = computeVersionBits(chosenSpec.version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >> i) & 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setFunc(r, c, bit, 'version');
      setFunc(c, r, bit, 'version');
    }
  }

  // 5. Place data bits in zigzag order
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const row = upward ? size - 1 - step : step;
      for (let dc = 0; dc <= 1; dc++) {
        const c = col - dc;
        if (!isFunction[row][c]) {
          baseMatrix[row][c] = bitIdx < finalBits.length ? finalBits[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  // 6. Evaluate all 8 masks and pick the lowest penalty score
  let bestMask = 0;
  let bestPenalty = Infinity;
  let bestMatrix = baseMatrix;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseMatrix.map((row, r) =>
      row.map((val, c) =>
        isFunction[r][c] ? val : applyMaskCondition(mask, r, c) ? val ^ 1 : val
      )
    );

    const fmt = computeFormatBits(ecLevel, mask);
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> (14 - i)) & 1;
      // Top-left horizontal + corner + top-left vertical
      if (i < 6) candidate[8][i] = bit;
      else if (i === 6) candidate[8][7] = bit;
      else if (i === 7) candidate[8][8] = bit;
      else if (i === 8) candidate[7][8] = bit;
      else candidate[14 - i][8] = bit;

      // Bottom-left vertical & top-right horizontal
      if (i < 7) candidate[size - 1 - i][8] = bit;
      else candidate[8][size - 15 + i] = bit;
    }

    const penalty = scorePenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestMatrix = candidate;
    }
  }

  return {
    matrix: bestMatrix,
    roles,
    version: chosenSpec.version,
    size,
    mask: bestMask,
    penalty: bestPenalty,
    byteCount: payloadBytes.length,
    capacityBytes: maxBytes,
    totalCodewords: totalDataCodewords,
    ecCodewords: chosenSpec.ecPerBlock * (chosenSpec.g1Blocks + chosenSpec.g2Blocks),
    truncated,
  };
}

// ============================================================================
// Color & Contrast Utilities
// ============================================================================

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getContrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// ============================================================================
// Styling Types & Presets
// ============================================================================

type PayloadTab = 'url' | 'wifi' | 'vcard' | 'email';
type ModuleShape = 'square' | 'rounded' | 'dots' | 'diamond';
type EyeShape = 'square' | 'rounded' | 'circle';
type LogoPreset = 'none' | 'code' | 'wifi' | 'shield' | 'sparkles' | 'custom';

interface StylePreset {
  id: string;
  name: string;
  fg: string;
  fgEnd: string;
  useGradient: boolean;
  bg: string;
  eyeColor: string;
  moduleShape: ModuleShape;
  eyeShape: EyeShape;
}

const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'classic',
    name: 'Classic Ink',
    fg: '#0f172a',
    fgEnd: '#0f172a',
    useGradient: false,
    bg: '#ffffff',
    eyeColor: '#0f172a',
    moduleShape: 'square',
    eyeShape: 'square',
  },
  {
    id: 'emerald',
    name: 'Emerald Lab',
    fg: '#047857',
    fgEnd: '#0891b2',
    useGradient: true,
    bg: '#f8fafc',
    eyeColor: '#065f46',
    moduleShape: 'rounded',
    eyeShape: 'rounded',
  },
  {
    id: 'indigo',
    name: 'Indigo Pulse',
    fg: '#4338ca',
    fgEnd: '#9333ea',
    useGradient: true,
    bg: '#ffffff',
    eyeColor: '#312e81',
    moduleShape: 'dots',
    eyeShape: 'circle',
  },
  {
    id: 'sunset',
    name: 'Sunset Coral',
    fg: '#be123c',
    fgEnd: '#d97706',
    useGradient: true,
    bg: '#fffbeb',
    eyeColor: '#9f1239',
    moduleShape: 'diamond',
    eyeShape: 'rounded',
  },
  {
    id: 'obsidian',
    name: 'Dark Neon',
    fg: '#34d399',
    fgEnd: '#22d3ee',
    useGradient: true,
    bg: '#090d16',
    eyeColor: '#6ee7b7',
    moduleShape: 'rounded',
    eyeShape: 'circle',
  },
];

function isFinderCell(r: number, c: number, size: number): boolean {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= size - 7;
  const inBottomLeft = r >= size - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function escapeWifiField(val: string): string {
  return val.replace(/([\\;,:"])/g, '\\$1');
}

function buildModulePath(r: number, c: number, shape: ModuleShape): string {
  if (shape === 'dots') {
    const cx = c + 0.5;
    const cy = r + 0.5;
    const rad = 0.42;
    return `M ${cx - rad} ${cy} a ${rad} ${rad} 0 1 0 ${rad * 2} 0 a ${rad} ${rad} 0 1 0 -${rad * 2} 0`;
  }
  if (shape === 'diamond') {
    const cx = c + 0.5;
    const cy = r + 0.5;
    const d = 0.48;
    return `M ${cx} ${cy - d} L ${cx + d} ${cy} L ${cx} ${cy + d} L ${cx - d} ${cy} Z`;
  }
  if (shape === 'rounded') {
    const x = c + 0.06;
    const y = r + 0.06;
    const w = 0.88;
    const rad = 0.24;
    return `M ${x + rad} ${y} H ${x + w - rad} Q ${x + w} ${y} ${x + w} ${y + rad} V ${y + w - rad} Q ${x + w} ${y + w} ${x + w - rad} ${y + w} H ${x + rad} Q ${x} ${y + w} ${x} ${y + w - rad} V ${y + rad} Q ${x} ${y} ${x + rad} ${y} Z`;
  }
  // crisp square (with tiny 0.01 overlap to prevent hairline subpixel gaps)
  return `M ${c} ${r} h 1.01 v 1.01 h -1.01 Z`;
}

// ============================================================================
// Main Studio Component
// ============================================================================

export const Day24Tool: React.FC = () => {
  // Payload builders
  const [activeTab, setActiveTab] = useState<PayloadTab>('url');
  const [urlText, setUrlText] = useState<string>('https://github.com/daily-dev-lab');

  // Wi-Fi state
  const [wifiSsid, setWifiSsid] = useState<string>('DevLab_5G');
  const [wifiPassword, setWifiPassword] = useState<string>('super-secret-passkey');
  const [wifiShowPass, setWifiShowPass] = useState<boolean>(false);
  const [wifiEncryption, setWifiEncryption] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [wifiHidden, setWifiHidden] = useState<boolean>(false);

  // vCard state
  const [vcardName, setVcardName] = useState<string>('Ada Lovelace');
  const [vcardOrg, setVcardOrg] = useState<string>('Analytical Engine Labs');
  const [vcardTitle, setVcardTitle] = useState<string>('Principal Systems Architect');
  const [vcardPhone, setVcardPhone] = useState<string>('+1-555-0142');
  const [vcardEmail, setVcardEmail] = useState<string>('ada@analytical.dev');
  const [vcardUrl, setVcardUrl] = useState<string>('https://analytical.dev');

  // Email state
  const [emailTo, setEmailTo] = useState<string>('hello@dailydevlab.dev');
  const [emailSubject, setEmailSubject] = useState<string>('Project Collaboration');
  const [emailBody, setEmailBody] = useState<string>('Hi there! Reaching out via QR code.');

  // Styling & QR options
  const [ecLevel, setEcLevel] = useState<ErrorCorrectionLevel>('Q');
  const [quietZone, setQuietZone] = useState<number>(3);
  const [moduleShape, setModuleShape] = useState<ModuleShape>('rounded');
  const [eyeShape, setEyeShape] = useState<EyeShape>('rounded');
  const [fgColor, setFgColor] = useState<string>('#047857');
  const [fgEndColor, setFgEndColor] = useState<string>('#0891b2');
  const [useGradient, setUseGradient] = useState<boolean>(true);
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [eyeColor, setEyeColor] = useState<string>('#065f46');

  // Center Logo options
  const [logoPreset, setLogoPreset] = useState<LogoPreset>('code');
  const [customLogoUrl, setCustomLogoUrl] = useState<string>('');
  const [logoScale, setLogoScale] = useState<number>(0.22);

  // UI & Inspector state
  const [showAnatomy, setShowAnatomy] = useState<boolean>(false);
  const [copiedSvg, setCopiedSvg] = useState<boolean>(false);
  const [copiedPayload, setCopiedPayload] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Compute formatted payload string
  const payload = useMemo(() => {
    if (activeTab === 'url') {
      return urlText;
    }
    if (activeTab === 'wifi') {
      const ssid = escapeWifiField(wifiSsid);
      const pass = wifiEncryption === 'nopass' ? '' : escapeWifiField(wifiPassword);
      return `WIFI:T:${wifiEncryption};S:${ssid};P:${pass};H:${wifiHidden ? 'true' : 'false'};;`;
    }
    if (activeTab === 'vcard') {
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${vcardName}`,
        vcardOrg ? `ORG:${vcardOrg}` : '',
        vcardTitle ? `TITLE:${vcardTitle}` : '',
        vcardPhone ? `TEL:${vcardPhone}` : '',
        vcardEmail ? `EMAIL:${vcardEmail}` : '',
        vcardUrl ? `URL:${vcardUrl}` : '',
        'END:VCARD',
      ]
        .filter(Boolean)
        .join('\n');
    }
    const params = new URLSearchParams();
    if (emailSubject) params.set('subject', emailSubject);
    if (emailBody) params.set('body', emailBody);
    const qs = params.toString();
    return `mailto:${emailTo}${qs ? `?${qs}` : ''}`;
  }, [
    activeTab,
    urlText,
    wifiSsid,
    wifiPassword,
    wifiEncryption,
    wifiHidden,
    vcardName,
    vcardOrg,
    vcardTitle,
    vcardPhone,
    vcardEmail,
    vcardUrl,
    emailTo,
    emailSubject,
    emailBody,
  ]);

  const handleSelectLogoPreset = (preset: LogoPreset) => {
    setLogoPreset(preset);
    if (preset !== 'none' && (ecLevel === 'L' || ecLevel === 'M')) {
      setEcLevel('Q');
    }
  };

  // Encode QR matrix
  const qr = useMemo(() => encodeQrCode(payload || ' ', ecLevel), [payload, ecLevel]);

  // Contrast ratio check for reliable scanner readability
  const contrastRatio = useMemo(
    () => getContrastRatio(fgColor, bgColor),
    [fgColor, bgColor]
  );

  // Total viewBox coordinate dimension
  const totalDim = qr.size + quietZone * 2;
  const hasLogo = logoPreset !== 'none' && (logoPreset !== 'custom' || Boolean(customLogoUrl));

  // Logo knockout box in module units (centered in QR matrix)
  const logoModulesSize = useMemo(() => {
    if (!hasLogo) return 0;
    const raw = Math.round(qr.size * logoScale);
    // Keep parity matching qr.size (odd) so box aligns symmetrically on module grid
    return raw % 2 === qr.size % 2 ? raw : raw + 1;
  }, [hasLogo, qr.size, logoScale]);

  const logoBounds = useMemo(() => {
    if (!hasLogo || logoModulesSize === 0) return null;
    const start = Math.floor((qr.size - logoModulesSize) / 2);
    const end = start + logoModulesSize - 1;
    return { start, end, size: logoModulesSize };
  }, [hasLogo, qr.size, logoModulesSize]);

  // Combined SVG path for data/non-finder modules
  const dataPathD = useMemo(() => {
    if (showAnatomy) return '';
    let d = '';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.matrix[r][c] !== 1) continue;
        if (isFinderCell(r, c, qr.size)) continue;
        if (logoBounds && r >= logoBounds.start && r <= logoBounds.end && c >= logoBounds.start && c <= logoBounds.end) {
          continue;
        }
        d += buildModulePath(r + quietZone, c + quietZone, moduleShape) + ' ';
      }
    }
    return d.trim();
  }, [qr, quietZone, moduleShape, logoBounds, showAnatomy]);

  const applyPreset = (preset: StylePreset) => {
    setFgColor(preset.fg);
    setFgEndColor(preset.fgEnd);
    setUseGradient(preset.useGradient);
    setBgColor(preset.bg);
    setEyeColor(preset.eyeColor);
    setModuleShape(preset.moduleShape);
    setEyeShape(preset.eyeShape);
  };

  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomLogoUrl(reader.result);
        handleSelectLogoPreset('custom');
      }
    };
    reader.readAsDataURL(file);
  };

  const serializeSvg = (): string => {
    if (!svgRef.current) return '';
    const clone = svgRef.current.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '1024');
    clone.setAttribute('height', '1024');
    return new XMLSerializer().serializeToString(clone);
  };

  const handleCopySvg = () => {
    const markup = serializeSvg();
    if (!markup) return;
    navigator.clipboard.writeText(markup);
    setCopiedSvg(true);
    setTimeout(() => setCopiedSvg(false), 2000);
  };

  const handleCopyPayload = () => {
    navigator.clipboard.writeText(payload);
    setCopiedPayload(true);
    setTimeout(() => setCopiedPayload(false), 2000);
  };

  const handleDownloadSvg = () => {
    const markup = serializeSvg();
    if (!markup) return;
    const blob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qr-studio-v${qr.version}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    const markup = serializeSvg();
    if (!markup) return;
    const img = new Image();
    const svgBlob = new Blob([markup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 1024, 1024);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `qr-studio-v${qr.version}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const renderFinderEye = (top: number, left: number, key: string) => {
    const x = left + quietZone;
    const y = top + quietZone;

    if (eyeShape === 'circle') {
      const cx = x + 3.5;
      const cy = y + 3.5;
      return (
        <g key={key}>
          <circle cx={cx} cy={cy} r={3} fill="none" stroke={eyeColor} strokeWidth={1} />
          <circle cx={cx} cy={cy} r={1.55} fill={eyeColor} />
        </g>
      );
    }

    const outerRadius = eyeShape === 'rounded' ? 1.4 : 0;
    const innerRadius = eyeShape === 'rounded' ? 0.65 : 0;

    return (
      <g key={key}>
        <rect
          x={x + 0.5}
          y={y + 0.5}
          width={6}
          height={6}
          rx={outerRadius}
          fill="none"
          stroke={eyeColor}
          strokeWidth={1}
        />
        <rect
          x={x + 2}
          y={y + 2}
          width={3}
          height={3}
          rx={innerRadius}
          fill={eyeColor}
        />
      </g>
    );
  };

  const renderCenterLogo = () => {
    if (!logoBounds) return null;
    const x = logoBounds.start + quietZone;
    const y = logoBounds.start + quietZone;
    const s = logoBounds.size;
    const cx = x + s / 2;
    const cy = y + s / 2;
    const pad = 0.25;

    return (
      <g>
        {/* Clean quiet cutout behind center logo */}
        <rect
          x={x + pad}
          y={y + pad}
          width={s - pad * 2}
          height={s - pad * 2}
          rx={s * 0.22}
          fill={bgColor}
          stroke={useGradient ? 'url(#qrModuleGrad)' : fgColor}
          strokeWidth={0.22}
          strokeOpacity={0.35}
        />
        {logoPreset === 'custom' && customLogoUrl ? (
          <image
            href={customLogoUrl}
            x={x + pad * 2}
            y={y + pad * 2}
            width={s - pad * 4}
            height={s - pad * 4}
            preserveAspectRatio="xMidYMid meet"
          />
        ) : (
          <g
            transform={`translate(${cx - s * 0.28}, ${cy - s * 0.28}) scale(${(s * 0.56) / 24})`}
            stroke={eyeColor}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          >
            {logoPreset === 'code' && (
              <>
                <polyline points="16 18 22 12 16 6" />
                <polyline points="8 6 2 12 8 18" />
              </>
            )}
            {logoPreset === 'wifi' && (
              <>
                <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                <path d="M1.42 9a16 16 0 0 1 21.16 0" />
                <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
                <line x1="12" y1="20" x2="12.01" y2="20" />
              </>
            )}
            {logoPreset === 'shield' && (
              <>
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </>
            )}
            {logoPreset === 'sparkles' && (
              <>
                <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
              </>
            )}
          </g>
        )}
      </g>
    );
  };

  const anatomyColorMap: Record<ModuleRole, string> = {
    finder: '#f43f5e',
    timing: '#f59e0b',
    alignment: '#8b5cf6',
    format: '#06b6d4',
    version: '#ec4899',
    dark: '#ef4444',
    data: '#10b981',
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Panel: Payload & Styling Controls */}
        <div className="lg:col-span-7 space-y-5">
          {/* Payload Mode Selector */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-emerald-400" />
                Payload Builder
              </h3>
              <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800">
                {(
                  [
                    { id: 'url', label: 'URL / Text', icon: Link2 },
                    { id: 'wifi', label: 'Wi-Fi', icon: Wifi },
                    { id: 'vcard', label: 'vCard', icon: Contact },
                    { id: 'email', label: 'Email', icon: Mail },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        active
                          ? 'bg-emerald-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeTab === 'url' && (
              <div className="space-y-2.5">
                <textarea
                  rows={3}
                  value={urlText}
                  onChange={(e) => setUrlText(e.target.value)}
                  placeholder="https://example.com or any UTF-8 text..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs sm:text-sm text-slate-100 font-mono outline-none focus:border-emerald-500 resize-y"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'GitHub Repo', val: 'https://github.com/daily-dev-lab' },
                    { label: 'JSON API', val: 'https://api.example.com/v2/health?format=json' },
                    { label: 'Deep Link', val: 'app://workspace/open?project=day-24' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      onClick={() => setUrlText(p.val)}
                      className="px-2.5 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'wifi' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Network Name (SSID)</label>
                  <input
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Security Type</label>
                  <select
                    value={wifiEncryption}
                    onChange={(e) => setWifiEncryption(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 outline-none focus:border-emerald-500"
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP (Legacy)</option>
                    <option value="nopass">Open Network (No Password)</option>
                  </select>
                </div>
                {wifiEncryption !== 'nopass' && (
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Password</label>
                    <div className="relative">
                      <input
                        type={wifiShowPass ? 'text' : 'password'}
                        value={wifiPassword}
                        onChange={(e) => setWifiPassword(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-3 pr-9 py-2 text-xs text-slate-100 outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setWifiShowPass((v) => !v)}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-200"
                        title={wifiShowPass ? 'Hide password' : 'Show password'}
                      >
                        {wifiShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}
                <div className="flex items-end pb-1.5">
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wifiHidden}
                      onChange={(e) => setWifiHidden(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-950 text-emerald-500"
                    />
                    Hidden SSID network
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'vcard' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: 'Full Name', value: vcardName, setter: setVcardName },
                  { label: 'Organization', value: vcardOrg, setter: setVcardOrg },
                  { label: 'Role / Title', value: vcardTitle, setter: setVcardTitle },
                  { label: 'Phone', value: vcardPhone, setter: setVcardPhone },
                  { label: 'Email', value: vcardEmail, setter: setVcardEmail },
                  { label: 'Website', value: vcardUrl, setter: setVcardUrl },
                ].map((field) => (
                  <div key={field.label}>
                    <label className="block text-[11px] text-slate-400 mb-1">{field.label}</label>
                    <input
                      type="text"
                      value={field.value}
                      onChange={(e) => field.setter(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'email' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Recipient</label>
                    <input
                      type="email"
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Subject</label>
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Message Body</label>
                  <textarea
                    rows={2}
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            {qr.truncated && (
              <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Payload exceeded Version 13 capacity ({qr.capacityBytes} bytes at ECC {ecLevel}) and was truncated. Lower ECC or shorten input.
              </div>
            )}
          </div>

          {/* Styling Studio */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-cyan-400" />
                Visual Styling & Geometry
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {STYLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => applyPreset(preset)}
                    className="px-2 py-1 rounded-md bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 flex items-center gap-1.5 transition-colors"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/20"
                      style={{
                        background: preset.useGradient
                          ? `linear-gradient(135deg, ${preset.fg}, ${preset.fgEnd})`
                          : preset.fg,
                      }}
                    />
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Shapes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Data Module Shape</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['square', 'rounded', 'dots', 'diamond'] as const).map((shape) => (
                    <button
                      key={shape}
                      onClick={() => setModuleShape(shape)}
                      className={`py-1.5 rounded-lg text-[11px] capitalize border transition-colors ${
                        moduleShape === shape
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {shape}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Finder Eye Style</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['square', 'rounded', 'circle'] as const).map((shape) => (
                    <button
                      key={shape}
                      onClick={() => setEyeShape(shape)}
                      className={`py-1.5 rounded-lg text-[11px] capitalize border transition-colors ${
                        eyeShape === shape
                          ? 'bg-cyan-500/15 border-cyan-500 text-cyan-300 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {shape}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Colors */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <label className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                />
                <div>
                  <div className="text-[10px] text-slate-400">Primary</div>
                  <div className="text-[11px] font-mono text-slate-200">{fgColor}</div>
                </div>
              </label>

              <label className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={fgEndColor}
                  onChange={(e) => {
                    setFgEndColor(e.target.value);
                    setUseGradient(true);
                  }}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                />
                <div>
                  <div className="text-[10px] text-slate-400 flex items-center gap-1">
                    Gradient
                    <input
                      type="checkbox"
                      checked={useGradient}
                      onChange={(e) => setUseGradient(e.target.checked)}
                      className="ml-1 accent-emerald-500"
                    />
                  </div>
                  <div className="text-[11px] font-mono text-slate-200">{fgEndColor}</div>
                </div>
              </label>

              <label className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={eyeColor}
                  onChange={(e) => setEyeColor(e.target.value)}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                />
                <div>
                  <div className="text-[10px] text-slate-400">Finder Eyes</div>
                  <div className="text-[11px] font-mono text-slate-200">{eyeColor}</div>
                </div>
              </label>

              <label className="bg-slate-950 border border-slate-800 rounded-lg p-2 flex items-center gap-2 cursor-pointer">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                />
                <div>
                  <div className="text-[10px] text-slate-400">Background</div>
                  <div className="text-[11px] font-mono text-slate-200">{bgColor}</div>
                </div>
              </label>
            </div>

            {contrastRatio < 3.0 && (
              <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded-lg px-3 py-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Low contrast ({contrastRatio.toFixed(2)}:1). Most QR scanners require at least 3.0:1 contrast between modules and background.
              </div>
            )}
          </div>

          {/* Center Logo & Technical Encoding */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Center Logo */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-purple-400" />
                  Center Logo Embed
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'none', label: 'None' },
                      { id: 'code', label: 'Code' },
                      { id: 'wifi', label: 'Wi-Fi' },
                      { id: 'shield', label: 'Shield' },
                      { id: 'sparkles', label: 'Sparkles' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleSelectLogoPreset(item.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors ${
                        logoPreset === item.id
                          ? 'bg-purple-500/20 border-purple-500 text-purple-200 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className={`px-2.5 py-1 rounded-md text-[11px] border flex items-center gap-1 transition-colors ${
                      logoPreset === 'custom'
                        ? 'bg-purple-500/20 border-purple-500 text-purple-200 font-semibold'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Upload className="w-3 h-3" /> Upload
                  </button>
                  {logoPreset === 'custom' && customLogoUrl && (
                    <button
                      onClick={() => {
                        setCustomLogoUrl('');
                        setLogoPreset('none');
                      }}
                      className="p-1 rounded-md bg-slate-950 border border-slate-800 text-rose-400 hover:bg-slate-800"
                      title="Remove custom logo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadLogo}
                    className="hidden"
                  />
                </div>
                {hasLogo && (
                  <div className="pt-1">
                    <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                      <span>Logo Footprint</span>
                      <span className="font-mono text-slate-200">{Math.round(logoScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.14}
                      max={0.28}
                      step={0.02}
                      value={logoScale}
                      onChange={(e) => setLogoScale(parseFloat(e.target.value))}
                      className="w-full accent-purple-500"
                    />
                  </div>
                )}
              </div>

              {/* Error Correction & Quiet Zone */}
              <div className="space-y-2.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  Reed-Solomon ECC & Margin
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { level: 'L', pct: '7%' },
                      { level: 'M', pct: '15%' },
                      { level: 'Q', pct: '25%' },
                      { level: 'H', pct: '30%' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.level}
                      onClick={() => setEcLevel(item.level)}
                      className={`py-1.5 rounded-lg text-[11px] border transition-colors ${
                        ecLevel === item.level
                          ? 'bg-amber-500/15 border-amber-500 text-amber-300 font-semibold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.level} ({item.pct})
                    </button>
                  ))}
                </div>
                <div className="pt-1">
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>Quiet Zone Margin</span>
                    <span className="font-mono text-slate-200">{quietZone} modules</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={quietZone}
                    onChange={(e) => setQuietZone(parseInt(e.target.value, 10))}
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Live QR Preview, Telemetry & Exports */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Live Vector Output
                </span>
              </div>
              <button
                onClick={() => setShowAnatomy((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border flex items-center gap-1.5 transition-colors ${
                  showAnatomy
                    ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                {showAnatomy ? 'Hide Anatomy' : 'Inspect Anatomy'}
              </button>
            </div>

            {/* SVG Render Canvas */}
            <div className="flex justify-center">
              <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 shadow-2xl w-full max-w-[340px] aspect-square flex items-center justify-center">
                <svg
                  ref={svgRef}
                  viewBox={`0 0 ${totalDim} ${totalDim}`}
                  className="w-full h-full rounded-xl"
                  shapeRendering={moduleShape === 'square' && !showAnatomy ? 'crispEdges' : 'geometricPrecision'}
                >
                  <defs>
                    <linearGradient id="qrModuleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={fgColor} />
                      <stop offset="100%" stopColor={fgEndColor} />
                    </linearGradient>
                  </defs>

                  {/* Quiet Zone + Background */}
                  <rect
                    x={0}
                    y={0}
                    width={totalDim}
                    height={totalDim}
                    fill={showAnatomy ? '#0f172a' : bgColor}
                  />

                  {showAnatomy ? (
                    <g>
                      {qr.matrix.map((row, r) =>
                        row.map((val, c) => {
                          if (val !== 1) return null;
                          const role = qr.roles[r][c];
                          return (
                            <rect
                              key={`${r}-${c}`}
                              x={c + quietZone + 0.05}
                              y={r + quietZone + 0.05}
                              width={0.9}
                              height={0.9}
                              rx={0.18}
                              fill={anatomyColorMap[role]}
                            />
                          );
                        })
                      )}
                    </g>
                  ) : (
                    <g>
                      {/* Data & Structure Modules */}
                      <path
                        d={dataPathD}
                        fill={useGradient ? 'url(#qrModuleGrad)' : fgColor}
                      />
                      {/* Three Finder Eyes */}
                      {renderFinderEye(0, 0, 'eye-tl')}
                      {renderFinderEye(0, qr.size - 7, 'eye-tr')}
                      {renderFinderEye(qr.size - 7, 0, 'eye-bl')}
                      {/* Center Logo Overlay */}
                      {renderCenterLogo()}
                    </g>
                  )}
                </svg>
              </div>
            </div>

            {showAnatomy && (
              <div className="grid grid-cols-3 gap-1.5 bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-[10px]">
                {(
                  [
                    { role: 'finder', label: 'Finder Patterns' },
                    { role: 'timing', label: 'Timing Strips' },
                    { role: 'alignment', label: 'Alignment' },
                    { role: 'format', label: 'Format BCH' },
                    { role: 'version', label: 'Version Info' },
                    { role: 'data', label: 'Data + ECC' },
                  ] as const
                ).map((item) => (
                  <div key={item.role} className="flex items-center gap-1.5 text-slate-300">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: anatomyColorMap[item.role] }}
                    />
                    {item.label}
                  </div>
                ))}
              </div>
            )}

            {/* Telemetry Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Matrix & Version</div>
                <div className="font-mono font-semibold text-slate-200 mt-0.5">
                  V{qr.version} • {qr.size}×{qr.size}
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Payload Density</div>
                <div className="font-mono font-semibold text-emerald-400 mt-0.5">
                  {qr.byteCount} / {qr.capacityBytes} B
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Mask & Penalty</div>
                <div className="font-mono font-semibold text-cyan-400 mt-0.5">
                  Mask #{qr.mask} ({qr.penalty})
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5">
                <div className="text-[10px] text-slate-500 uppercase">Contrast Ratio</div>
                <div
                  className={`font-mono font-semibold mt-0.5 flex items-center gap-1 ${
                    contrastRatio >= 4.5
                      ? 'text-emerald-400'
                      : contrastRatio >= 3
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {contrastRatio.toFixed(1)}:1
                </div>
              </div>
            </div>

            {/* Export Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleDownloadPng}
                className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Download PNG
              </button>
              <button
                onClick={handleDownloadSvg}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Download SVG
              </button>
              <button
                onClick={handleCopySvg}
                className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                {copiedSvg ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSvg ? 'SVG Copied!' : 'Copy SVG'}
              </button>
              <button
                onClick={handleCopyPayload}
                className="px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPayload ? 'Payload Copied!' : 'Copy Payload'}
              </button>
            </div>
          </div>

          {/* Encoded Payload Preview */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                Encoded UTF-8 Stream ({qr.totalCodewords} data + {qr.ecCodewords} ECC bytes)
              </span>
            </div>
            <pre className="p-2.5 bg-slate-950 border border-slate-800 rounded-lg font-mono text-[11px] text-emerald-300 overflow-x-auto max-h-28 whitespace-pre-wrap break-all">
              {payload}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
