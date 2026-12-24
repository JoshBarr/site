import { BufferGeometry, Float32BufferAttribute } from "three/webgpu";
import { EXTENT, groundAt } from "./layout";

/** Mesh spacing, m: fine enough to follow the DEM's 2 m grid. */
const SPACING = 1;

/** Held this far over the terrain, m, so it never sinks into it. */
const LIFT = 0.05;

/**
 * The surface mesh, in metres from the anchor (x east, z south), its heights
 * the DEM's times `scale`, as the terrain draws them.
 */
export function createSurfaceGeometry(scale: number) {
  const [west, south, east, north] = EXTENT;
  const columns = Math.round((east - west) / SPACING) + 1;
  const rows = Math.round((north - south) / SPACING) + 1;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];

  for (let j = 0; j < rows; j++) {
    const n = south + j * SPACING;

    for (let i = 0; i < columns; i++) {
      const e = west + i * SPACING;
      position.push(e, groundAt(e, n) * scale + LIFT, -n);
      uv.push((e - west) / (east - west), (n - south) / (north - south));
    }
  }

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < columns - 1; i++) {
      const a = j * columns + i;
      const b = a + 1;
      const c = a + columns;
      const d = c + 1;
      // Counter-clockwise seen from above: z runs south.
      index.push(a, b, c, b, d, c);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  return geometry;
}
