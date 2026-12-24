// Tiling noise shared by the generators in the cloud and terrain workers.

/** 0..1 from integer coordinates. Mixes fully, so nearby seeds are unrelated. */
function hash(x: number, y: number, z: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h ^= Math.imul(z, 2147483647) ^ Math.imul(seed, 144665);
  // murmur3's finaliser
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);

  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// The workers visit a period in z order. Keep just the two gradient
// planes or three feature planes around the current slice. Padding wraps
// the lattice once per plane, outside the sample loops. Double precision
// keeps every hash and every displaced feature point exact.
function lattice(period: number, seed: number, cellular: boolean) {
  const pad = cellular ? 1 : 0;
  const width = period + 1 + pad;
  const row = width * 3;
  const plane = width * row;
  const layers = 2 + pad;
  const points = new Float64Array(plane * layers);
  let first = -Infinity;

  function move(z: number) {
    const start = z - pad;
    const keep = start > first ? Math.max(0, layers - (start - first)) : 0;

    if (keep) points.copyWithin(0, plane * (layers - keep));
    first = start;

    for (let k = keep; k < layers; k++) {
      const cz = start + k;
      const hz = mod(cz, period);
      let i = k * plane;

      for (let y = -pad; y <= period; y++) {
        const hy = mod(y, period);

        for (let x = -pad; x <= period; x++) {
          const hx = mod(x, period);

          if (cellular) {
            points[i++] = x + hash(hx, hy, hz, seed);
            points[i++] = y + hash(hx, hy, hz, seed + 7);
            points[i++] = cz + hash(hx, hy, hz, seed + 13);
          } else {
            points[i++] = hash(hx, hy, hz, seed) * 2 - 1;
            points[i++] = hash(hx, hy, hz, seed + 1) * 2 - 1;
            points[i++] = hash(hx, hy, hz, seed + 2) * 2 - 1;
          }
        }
      }
    }
  }

  return {
    points,
    row,
    plane,
    slice(z: number) {
      if (z - pad !== first) move(z);
    },
  };
}

/** Gradient noise on [0, period) in each axis, roughly -1..1. */
export function perlin(period: number, seed: number) {
  const { points, row, plane, slice } = lattice(period, seed, false);

  const dot = (i: number, x: number, y: number, z: number) =>
    points[i] * x + points[i + 1] * y + points[i + 2] * z;

  function at(
    i: number,
    x: number,
    y: number,
    z: number,
    u: number,
    v: number
  ) {
    return lerp(
      lerp(dot(i, x, y, z), dot(i + 3, x - 1, y, z), u),
      lerp(dot(i + row, x, y - 1, z), dot(i + row + 3, x - 1, y - 1, z), u),
      v
    );
  }

  return (x: number, y: number, z: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const zi = Math.floor(z);
    slice(zi);
    const i = yi * row + xi * 3;
    const dx = x - xi;
    const dy = y - yi;
    const dz = z - zi;
    const u = fade(dx);
    const v = fade(dy);

    return lerp(
      at(i, dx, dy, dz, u, v),
      at(i + plane, dx, dy, dz - 1, u, v),
      fade(dz)
    );
  };
}

/** Inverted cellular noise on [0, period) in each axis, 1 at feature points. */
export function worley(period: number, seed: number) {
  const { points, row, plane, slice } = lattice(period, seed, true);

  return (x: number, y: number, z: number) => {
    slice(Math.floor(z));
    const base = Math.floor(y) * row + Math.floor(x) * 3;
    let nearest = 1;

    for (let k = base; k < base + 3 * plane; k += plane) {
      for (let j = k; j < k + 3 * row; j += row) {
        for (let i = j; i < j + 9; i += 3) {
          const px = points[i] - x;
          const py = points[i + 1] - y;
          const pz = points[i + 2] - z;
          nearest = Math.min(nearest, px * px + py * py + pz * pz);
        }
      }
    }

    return 1 - Math.sqrt(nearest);
  };
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const remap = (v: number, a: number, b: number, c: number, d: number) =>
  c + ((v - a) / (b - a)) * (d - c);

/**
 * Stretch each channel to the full 0..255 range. FBM clusters around the
 * middle, which would make coverage thresholds barely bite.
 */
export function normalise(data: Uint8Array, channels: number[], stride = 4) {
  for (const c of channels) {
    let lo = 255;
    let hi = 0;

    for (let i = c; i < data.length; i += stride) {
      lo = Math.min(lo, data[i]);
      hi = Math.max(hi, data[i]);
    }

    const scale = 255 / Math.max(hi - lo, 1);

    for (let i = c; i < data.length; i += stride) {
      data[i] = (data[i] - lo) * scale;
    }
  }

  return data;
}
