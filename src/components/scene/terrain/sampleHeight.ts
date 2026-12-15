/** Cubic B-spline weights for samples i-1..i+2, as the terrain shader's. */
function bspline(f: number, out: Float64Array) {
  const g = 1 - f;
  const f2 = f * f;
  const f3 = f2 * f;
  out[0] = (g * g * g) / 6;
  out[1] = (3 * f3 - 6 * f2 + 4) / 6;
  out[2] = (-3 * f3 + 3 * f2 + 3 * f + 1) / 6;
  out[3] = f3 / 6;
}

const wu = new Float64Array(4);
const wv = new Float64Array(4);

// Encoded height in a terrain layer, shared with the offline street audit.
export function sampleHeight(
  data: Uint8Array,
  samples: number,
  u: number,
  v: number,
  slot = 0
) {
  const last = samples - 1;
  const i = Math.floor(u);
  const j = Math.floor(v);
  bspline(u - i, wu);
  bspline(v - j, wv);
  const base = slot * samples * samples;
  let height = 0;

  for (let b = 0; b < 4; b++) {
    const row = base + Math.min(Math.max(j + b - 1, 0), last) * samples;

    for (let a = 0; a < 4; a++) {
      const at = (row + Math.min(Math.max(i + a - 1, 0), last)) * 2;
      height += ((data[at] << 8) | data[at + 1]) * wu[a] * wv[b];
    }
  }

  return height;
}
