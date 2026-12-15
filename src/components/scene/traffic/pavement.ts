// World metres, also used by the offline bridge clearance checks.
export const STREET_TOP = 0.19;
export const DECK_DEPTH = 0.85;

// Street markings extend this many lane units past each outside line.
export const STREET_MARGIN = 0.09;

// Two cross sections, each ordered kerb, centre, kerb. Use integer
// decimetres so the bake audit and the renderer agree on collinearity.
const straight = [0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5];

// Distant strips can span kerb to kerb. Preserve pinches and any
// crossfall change or crown over 5 cm. Heights in the bake are cm.
export function canSpanKerbs(rows: number[], i: number, faces: number[]) {
  if (faces !== straight) return false;

  const left = rows[i - 5],
    centre = rows[i - 4],
    right = rows[i - 3];

  const nextLeft = rows[i + 4],
    nextCentre = rows[i + 5],
    nextRight = rows[i + 6];

  return (
    Math.abs(left + right - 2 * centre) <= 10 &&
    Math.abs(nextLeft + nextRight - 2 * nextCentre) <= 10 &&
    Math.abs(left - right - nextLeft + nextRight) <= 10
  );
}

export function pavement(rows: number[], i: number) {
  const x = rows[i] - rows[i - 9],
    z = rows[i + 1] - rows[i - 8];

  const u = rows[i - 7],
    v = rows[i - 6],
    U = rows[i + 2],
    V = rows[i + 3];

  const a = x * v - z * u,
    b = x * V - z * U,
    twist = u * V - v * U;

  if (a < 0 && b < 0 && a + twist < 0 && b - twist < 0) return straight;

  // On a radius smaller than the half-width, the inner kerbs can
  // reverse order. Keep the centreline as the spine and triangulate
  // each half separately, dropping zero-area faces at a pinched kerb.
  const xs = [-u, 0, u, x - U, x, x + U],
    zs = [-v, 0, v, z - V, z, z + V];

  const faces: number[] = [];

  function area(p: number, q: number, r: number) {
    return (
      (xs[q] - xs[p]) * (zs[r] - zs[p]) - (zs[q] - zs[p]) * (xs[r] - xs[p])
    );
  }

  function face(p: number, q: number, r: number) {
    const d = area(p, q, r);

    if (d < 0) faces.push(p, q, r);

    if (d > 0) faces.push(p, r, q);
  }

  function half(p: number, q: number, r: number, s: number) {
    if (area(p, q, r) * area(p, q, s) <= 0) {
      face(p, q, r);
      face(p, q, s);
    } else if (area(p, r, q) * area(p, r, s) <= 0) {
      face(p, q, r);
      face(p, r, s);
    } else if (area(q, s, p) * area(q, s, r) <= 0) {
      face(p, q, s);
      face(q, r, s);
    } else {
      // The two kerb points are in reverse order.
      face(p, q, s);
      face(p, s, r);
    }
  }

  half(4, 1, 0, 3);
  half(1, 4, 5, 2);

  return faces;
}
