// Small QR code encoder. Byte mode (UTF-8), error correction level M, versions 1 to 10.
// No DOM, no dependency. matrix(text) gives the modules, path(text) gives one SVG path.
(function (root) {
  "use strict";

  // Tables for level M. Index 0 = version 1.
  const TOTAL_CODEWORDS = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
  const EC_PER_BLOCK = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  const NUM_BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const ALIGNMENT = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const MAX_VERSION = 10;

  // Galois field GF(256) with the QR polynomial 0x11D.
  const EXP = [];
  const LOG = [];
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11D;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
  }

  // Reed-Solomon generator: product of (x - 2^i), i = 0..degree-1. Leading 1 is left out.
  function rsDivisor(degree) {
    const result = [];
    for (let i = 0; i < degree - 1; i++) result.push(0);
    result.push(1);
    let factor = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < degree; j++) {
        result[j] = gfMul(result[j], factor);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      factor = gfMul(factor, 2);
    }
    return result;
  }

  // Error correction codewords: remainder of data(x) * x^degree divided by the generator.
  function rsRemainder(data, divisor) {
    const result = divisor.map(function () { return 0; });
    data.forEach(function (b) {
      const factor = b ^ result.shift();
      result.push(0);
      for (let i = 0; i < divisor.length; i++) result[i] ^= gfMul(divisor[i], factor);
    });
    return result;
  }

  // UTF-8 bytes of a string. A lone surrogate becomes U+FFFD.
  function utf8(text) {
    const out = [];
    for (let i = 0; i < text.length; i++) {
      let c = text.charCodeAt(i);
      if (c >= 0xD800 && c < 0xE000) {
        const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
        if (c < 0xDC00 && next >= 0xDC00 && next < 0xE000) {
          c = 0x10000 + ((c - 0xD800) << 10) + (next - 0xDC00);
          i++;
        } else {
          c = 0xFFFD;
        }
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xE0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xF0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out;
  }

  function dataCodewords(version) {
    return TOTAL_CODEWORDS[version - 1] - EC_PER_BLOCK[version - 1] * NUM_BLOCKS[version - 1];
  }

  // Byte mode count field: 8 bits up to version 9, 16 bits from version 10.
  function countBits(version) {
    return version < 10 ? 8 : 16;
  }

  // Smallest version that holds the bytes.
  function pickVersion(byteCount) {
    for (let v = 1; v <= MAX_VERSION; v++) {
      if (4 + countBits(v) + byteCount * 8 <= dataCodewords(v) * 8) return v;
    }
    throw new Error("SynesisQR: text too long (" + byteCount + " UTF-8 bytes). Version 10-M holds at most 213 bytes.");
  }

  // Data codewords: mode, count, bytes, terminator, pad to a byte, pad codewords.
  function encodeData(bytes, version) {
    const bits = [];
    function put(value, length) {
      for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    }
    const capacity = dataCodewords(version) * 8;
    put(4, 4);
    put(bytes.length, countBits(version));
    bytes.forEach(function (b) { put(b, 8); });
    put(0, Math.min(4, capacity - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    const out = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = b << 1 | bits[i + j];
      out.push(b);
    }
    // Pad bytes alternate 0xEC and 0x11 until the data fills the capacity.
    let pad = 0xEC;
    while (out.length < capacity / 8) {
      out.push(pad);
      pad ^= 0xEC ^ 0x11;
    }
    return out;
  }

  // Split data into blocks, add error correction, interleave.
  // Short blocks come first; long blocks have one more data codeword.
  function addErrorCorrection(data, version) {
    const total = TOTAL_CODEWORDS[version - 1];
    const ecLen = EC_PER_BLOCK[version - 1];
    const numBlocks = NUM_BLOCKS[version - 1];
    const numShort = numBlocks - total % numBlocks;
    const shortLen = Math.floor(total / numBlocks) - ecLen;
    const divisor = rsDivisor(ecLen);
    const blocks = [];
    const ecBlocks = [];
    let k = 0;
    for (let i = 0; i < numBlocks; i++) {
      const len = shortLen + (i < numShort ? 0 : 1);
      const block = data.slice(k, k + len);
      k += len;
      blocks.push(block);
      ecBlocks.push(rsRemainder(block, divisor));
    }
    const out = [];
    for (let i = 0; i <= shortLen; i++) {
      blocks.forEach(function (b) { if (i < b.length) out.push(b[i]); });
    }
    for (let i = 0; i < ecLen; i++) {
      ecBlocks.forEach(function (b) { out.push(b[i]); });
    }
    return out;
  }

  function grid(size) {
    const rows = [];
    for (let y = 0; y < size; y++) {
      const row = [];
      for (let x = 0; x < size; x++) row.push(false);
      rows.push(row);
    }
    return rows;
  }

  // Format information (level M = 00, then mask), BCH code, drawn twice. Also the dark module.
  // If "fixed" is given, the cells are marked as function modules.
  function drawFormat(dark, mask, fixed) {
    const size = dark.length;
    let rem = mask;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = (mask << 10 | rem) ^ 0x5412;
    function put(x, y, i) {
      dark[y][x] = i < 0 ? true : ((bits >>> i) & 1) === 1;
      if (fixed) fixed[y][x] = true;
    }
    for (let i = 0; i <= 5; i++) put(8, i, i);
    put(8, 7, 6);
    put(8, 8, 7);
    put(7, 8, 8);
    for (let i = 9; i < 15; i++) put(14 - i, 8, i);
    for (let i = 0; i < 8; i++) put(size - 1 - i, 8, i);
    for (let i = 8; i < 15; i++) put(8, size - 15 + i, i);
    put(8, size - 8, -1);
  }

  // Function patterns and data bits, before any mask.
  function buildBase(version, codewords) {
    const size = version * 4 + 17;
    const dark = grid(size);
    const fixed = grid(size);
    function set(x, y, on) {
      dark[y][x] = on;
      fixed[y][x] = true;
    }
    // Timing patterns.
    for (let i = 0; i < size; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    // Finder patterns with their light separator.
    function finder(cx, cy) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          const ring = Math.max(Math.abs(dx), Math.abs(dy));
          if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, ring !== 2 && ring !== 4);
        }
      }
    }
    finder(3, 3);
    finder(size - 4, 3);
    finder(3, size - 4);
    // Alignment patterns, except the three that would cover a finder.
    const pos = ALIGNMENT[version - 1];
    const last = pos.length - 1;
    pos.forEach(function (cy, i) {
      pos.forEach(function (cx, j) {
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      });
    });
    // Reserve the format areas. The real bits are drawn for each mask.
    drawFormat(dark, 0, fixed);
    // Version information (BCH code), two copies, from version 7.
    if (version >= 7) {
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const bits = version << 12 | rem;
      for (let i = 0; i < 18; i++) {
        const on = ((bits >>> i) & 1) === 1;
        const a = size - 11 + i % 3;
        const b = Math.floor(i / 3);
        set(a, b, on);
        set(b, a, on);
      }
    }
    // Data bits: zigzag in column pairs, from the bottom right, skipping the timing column.
    // Free cells after the last codeword are the remainder bits: they stay 0.
    const totalBits = codewords.length * 8;
    let i = 0;
    // Column pairs from the right; the pair that would use the timing column (x = 6) moves one column left.
    for (let pair = size - 1; pair >= 1; pair -= 2) {
      const right = pair <= 6 ? pair - 1 : pair;
      const upward = ((right + 1) & 2) === 0;
      for (let vert = 0; vert < size; vert++) {
        const y = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          if (fixed[y][x]) continue;
          dark[y][x] = i < totalBits && ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
          i++;
        }
      }
    }
    return { dark: dark, fixed: fixed };
  }

  // The 8 standard masks. x = column, y = row.
  function maskHit(mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
      case 5: return x * y % 2 + x * y % 3 === 0;
      case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
      default: return ((x + y) % 2 + x * y % 3) % 2 === 0;
    }
  }

  function applyMask(base, mask) {
    const dark = base.dark.map(function (row, y) {
      return row.map(function (on, x) {
        return base.fixed[y][x] ? on : on !== maskHit(mask, x, y);
      });
    });
    drawFormat(dark, mask);
    return dark;
  }

  // Penalty score of a masked symbol (rules N1 to N4). Lower is better.
  function penalty(dark) {
    const size = dark.length;
    let score = 0;
    // N1: runs of 5 or more same-color modules. N3: 1:1:3:1:1 pattern with 4 light modules on one side.
    for (let pass = 0; pass < 2; pass++) {
      for (let a = 0; a < size; a++) {
        let run = 0;
        let prev = null;
        let window = 0;
        for (let b = 0; b < size; b++) {
          const on = pass === 0 ? dark[a][b] : dark[b][a];
          if (on === prev) {
            run++;
          } else {
            if (run >= 5) score += run - 2;
            run = 1;
            prev = on;
          }
          window = (window << 1 | (on ? 1 : 0)) & 0x7FF;
          if (b >= 10 && (window === 0x5D0 || window === 0x05D)) score += 40;
        }
        if (run >= 5) score += run - 2;
      }
    }
    // N2: 2x2 blocks of one color.
    for (let y = 0; y < size - 1; y++) {
      for (let x = 0; x < size - 1; x++) {
        const c = dark[y][x];
        if (c === dark[y][x + 1] && c === dark[y + 1][x] && c === dark[y + 1][x + 1]) score += 3;
      }
    }
    // N4: 10 points for each full 5 % step away from 50 % dark modules.
    let count = 0;
    dark.forEach(function (row) { row.forEach(function (on) { if (on) count++; }); });
    const total = size * size;
    score += Math.floor(Math.abs(count * 20 - total * 10) / total) * 10;
    return score;
  }

  // Rows of booleans (true = dark), without quiet zone.
  function matrix(text) {
    const bytes = utf8(String(text));
    const version = pickVersion(bytes.length);
    const base = buildBase(version, addErrorCorrection(encodeData(bytes, version), version));
    let best = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const dark = applyMask(base, mask);
      const score = penalty(dark);
      if (score < bestScore) {
        best = dark;
        bestScore = score;
      }
    }
    return best;
  }

  // One SVG path, one 1x1 square per dark module. Use with viewBox="-4 -4 size+8 size+8".
  function path(text) {
    const dark = matrix(text);
    let d = "";
    dark.forEach(function (row, y) {
      row.forEach(function (on, x) { if (on) d += "M" + x + " " + y + "h1v1h-1z"; });
    });
    return { size: dark.length, d: d };
  }

  const api = { matrix: matrix, path: path };
  root.SynesisQR = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
