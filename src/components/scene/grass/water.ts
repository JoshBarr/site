import type { BufferGeometry } from "three/webgpu";

/** Triangles are looked for by the square they're in, m a side. */
const CELL = 32;

const cellKey = (i: number, j: number) => i * 65536 + j;

/** Where there's a lake or a river over the ground, by the triangles they're
 * drawn with: the terrain has its bed, which the maps call grass. */
export class WaterCover {
  /** By square: x and z of a triangle's corners, six to each. */
  private readonly cells = new Map<number, number[]>();

  add(geometry: BufferGeometry) {
    const { position } = geometry.attributes;
    const { index } = geometry;
    const count = index?.count ?? position.count;

    for (let t = 0; t < count; t += 3) {
      const corners = [0, 1, 2].flatMap((k) => {
        const i = index ? index.getX(t + k) : t + k;

        return [position.getX(i), position.getZ(i)];
      });

      const [ax, az, bx, bz, cx, cz] = corners;
      const east = Math.floor(Math.max(ax, bx, cx) / CELL);
      const south = Math.floor(Math.max(az, bz, cz) / CELL);

      for (let i = Math.floor(Math.min(ax, bx, cx) / CELL); i <= east; i++)
        for (let j = Math.floor(Math.min(az, bz, cz) / CELL); j <= south; j++) {
          const cell = this.cells.get(cellKey(i, j));

          if (cell) cell.push(...corners);
          else this.cells.set(cellKey(i, j), corners.slice());
        }
    }
  }

  covers(x: number, z: number) {
    const cell = this.cells.get(
      cellKey(Math.floor(x / CELL), Math.floor(z / CELL))
    );

    if (!cell) return false;

    /** Which side of the line from one corner to the next it's on. */
    const side = (a: number, b: number) =>
      (cell[b] - cell[a]) * (z - cell[a + 1]) -
      (cell[b + 1] - cell[a + 1]) * (x - cell[a]);

    for (let t = 0; t < cell.length; t += 6) {
      const [p, q, r] = [side(t, t + 2), side(t + 2, t + 4), side(t + 4, t)];

      if ((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0))
        return true;
    }

    return false;
  }
}
