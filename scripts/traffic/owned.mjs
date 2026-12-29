// Every mapped road is drawn once: by the highways where one of their
// carriageways runs along it, and by the streets everywhere else.

/** On a carriageway's own line, m, and going its way or the other: a cosine. */
const NEAR = 2;
const ALONG = 0.95;

/** Shorter than this, m, a road's one or the other. */
const SHORT = 150;

/** Looked at this often, m. */
const STEP = 4;

/** Squares for finding a carriageway, m. */
const CELL = 32;

const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * The parts of a mapped line that no highway in `file` draws, as lines. A
 * `whole` one is kept or left out in one piece, by most of it.
 */
export function ownedBy(file, origin) {
  const cells = new Map();
  const key = (x, z) => Math.floor(x / CELL) + "," + Math.floor(z / CELL);

  for (const { points } of Object.values(file.carriageways)) {
    for (let i = 3; i < points.length; i += 3) {
      const [a, b] = [i - 3, i].map((k) => [
        points[k] - origin[0],
        origin[1] - points[k + 1],
      ]);

      const seen = new Set();

      for (const x of [a[0] - NEAR, a[0] + NEAR, b[0] - NEAR, b[0] + NEAR])
        for (const z of [a[1] - NEAR, a[1] + NEAR, b[1] - NEAR, b[1] + NEAR])
          seen.add(key(x, z));

      for (const cell of seen) {
        if (!cells.has(cell)) cells.set(cell, []);
        cells.get(cell).push([a, b]);
      }
    }
  }

  function drawn(x, z, ux, uz) {
    return (cells.get(key(x, z)) ?? []).some(([a, b]) => {
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const length = Math.hypot(dx, dz);

      if (!length || Math.abs(dx * ux + dz * uz) < ALONG * length) return false;

      const t = Math.max(
        0,
        Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / length ** 2)
      );

      return Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < NEAR;
    });
  }

  /** How much of a to b is drawn already, 0 to 1. */
  function share(a, b) {
    const length = distance(a, b);
    const steps = Math.max(1, Math.round(length / STEP));
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    let hits = 0;

    for (let k = 0; k < steps; k++) {
      const t = ((k + 0.5) / steps) * length;
      hits += Number(drawn(a[0] + ux * t, a[1] + uz * t, ux, uz));
    }

    return hits / steps;
  }

  return (line, whole) => {
    const pieces = line.slice(1).map((b, i) => share(line[i], b));

    const total = line
      .slice(1)
      .reduce((sum, b, i) => sum + distance(line[i], b), 0);

    if (whole || total < SHORT) {
      const taken = pieces.reduce(
        (sum, part, i) => sum + part * distance(line[i], line[i + 1]),
        0
      );

      return taken > total / 2 ? [] : [line];
    }

    const parts = [];
    let part = [];

    for (const [i, taken] of pieces.entries()) {
      if (taken > 0.5) {
        if (part.length) parts.push(part);
        part = [];
        continue;
      }

      if (!part.length) part.push(line[i]);
      part.push(line[i + 1]);
    }

    if (part.length) parts.push(part);

    return parts;
  };
}
