// The roads as the scene draws them, over places rather than a whole square.
import { Plan, SQUARE, roads } from "../placement/drawn";

/** Surfaces this near each other, m, are one road's: what's on it's on the top one. */
const LAID = 0.5;

/** A bin's side for finding the places under a triangle, m. */
const BIN = 4;

/** Places as a plan's cells: each hears of every road that's over it. */
class Places extends Plan {
  private grid = new Map<number, number[]>();

  constructor(
    x: number,
    z: number,
    private at: [x: number, z: number][]
  ) {
    super(x, z);
    // It's asked for as many answers as a square this wide has.
    Object.assign(this, { cells: Math.ceil(Math.sqrt(at.length)) });

    at.forEach(([px, pz], cell) => {
      const key = this.bin(px - this.minX, pz - this.minZ);
      const held = this.grid.get(key);

      if (held) held.push(cell);
      else this.grid.set(key, [cell]);
    });
  }

  private bin(x: number, z: number) {
    return Math.floor(x / BIN) * SQUARE + Math.floor(z / BIN);
  }

  triangle(
    p: ArrayLike<number>,
    a: number,
    b: number,
    c: number,
    put: (cell: number, y: number) => void
  ) {
    const ax = p[a * 3] - this.minX;
    const az = p[a * 3 + 2] - this.minZ;
    const bx = p[b * 3] - this.minX - ax;
    const bz = p[b * 3 + 2] - this.minZ - az;
    const cx = p[c * 3] - this.minX - ax;
    const cz = p[c * 3 + 2] - this.minZ - az;
    const det = bx * cz - bz * cx;

    if (Math.abs(det) < 1e-6) return;
    const x0 = Math.max(0, ax + Math.min(0, bx, cx));
    const x1 = Math.min(SQUARE - 1, ax + Math.max(0, bx, cx));
    const z0 = Math.max(0, az + Math.min(0, bz, cz));
    const z1 = Math.min(SQUARE - 1, az + Math.max(0, bz, cz));
    const [ya, yb, yc] = [p[a * 3 + 1], p[b * 3 + 1], p[c * 3 + 1]];

    for (let x = x0 - (x0 % BIN); x <= x1; x += BIN)
      for (let z = z0 - (z0 % BIN); z <= z1; z += BIN)
        for (const cell of this.grid.get(this.bin(x, z)) ?? []) {
          const px = this.at[cell][0] - this.minX - ax;
          const pz = this.at[cell][1] - this.minZ - az;
          const u = (px * cz - pz * cx) / det;
          const v = (pz * bx - px * bz) / det;

          // On an edge two of them share, either will do.
          if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6)
            put(cell, ya + u * (yb - ya) + v * (yc - ya));
        }
  }
}

/** How high every road drawn over each of `places` is, lowest first. */
export async function levelsAt(places: [x: number, z: number][]) {
  const found: number[][] = places.map(() => []);
  const squares = new Map<string, number[]>();

  places.forEach(([x, z], i) => {
    const key = Math.floor(x / SQUARE) + "," + Math.floor(z / SQUARE);
    const held = squares.get(key);

    if (held) held.push(i);
    else squares.set(key, [i]);
  });

  for (const [key, held] of squares) {
    const [x, z] = key.split(",").map(Number);

    await roads(
      new Places(
        x,
        z,
        held.map((i) => places[i])
      ),
      (_, cell, y) => found[held[cell]].push(y)
    );
  }

  return found.map((heights) => {
    heights.sort((a, b) => a - b);

    return heights.filter((y, i) => !(heights[i + 1] - y < LAID));
  });
}
