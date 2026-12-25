import type { BufferGeometry } from "three/webgpu";
import type { MetricLOD } from "../assets/lod";

// East and south from a planting's origin, in metres. The last value
// stretches a plant vertically without changing its footprint.
export type PlantSite = [x: number, z: number, heightScale: number];

export interface Species {
  name: string;
  /** Unindexed triangles with vertex colours and normals, rooted at y=0. */
  geometry: () => BufferGeometry;
  /** The same with fewer triangles, for a level between the mesh and card. */
  mid?: () => BufferGeometry;
  /** Full model bounds in metres, including the buried part. */
  height: number;
  root: number;
  radius: number;
  /** Both draws share the model bounds, root, wind and site pose. */
  lod: MetricLOD<"mesh" | "mid" | "card" | "hidden">;
  /** Alpha cuts in the finest and coarsest atlas levels. */
  cut: [number, number];
  /** Both sides share an upward normal. Keep partial coverage at the tips. */
  thinBlades?: boolean;
  /** Several plants grown together, metres across. */
  clump?: boolean;
  /** Clumps thin out with distance. How far off those left begin to spread to
   * cover for the rest, m, and how much wider they get. */
  spread?: { from: number; most: number };
  /** Its card's seen close enough to make out a spray: see AtlasLayout. */
  crisp?: boolean;
  cardTone: number;
  /** The albedo that's white in its views, or 1. A dark plant's few steps of
   * grey don't survive compression otherwise. */
  lightest?: number;
  /** Tip displacement per m/s of wind, in metres. */
  sway: number;
}

interface Bed {
  outline: readonly (readonly [number, number])[];
  spacing: number;
  heightScale: number;
}

function inside(x: number, z: number, outline: Bed["outline"]) {
  let within = false;

  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [a, b] = outline[i],
      [c, d] = outline[j];

    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b))
      within = !within;
  }

  return within;
}

/** Jitter a lattice in each polygon. The same random sequence can continue
 * into rows or individual sites outside the beds. */
export function scatter(beds: readonly Bed[], next: () => number) {
  const sites: PlantSite[] = [];

  for (const { outline, spacing, heightScale } of beds) {
    if (!(spacing > 0)) throw new RangeError("Plant spacing must be positive");

    const xs = outline.map((p) => p[0]),
      zs = outline.map((p) => p[1]);

    const east = Math.max(...xs),
      south = Math.max(...zs);

    for (let a = Math.min(...xs); a < east; a += spacing)
      for (let b = Math.min(...zs); b < south; b += spacing) {
        const x = a + next() * spacing,
          z = b + next() * spacing;

        if (inside(x, z, outline)) sites.push([x, z, heightScale]);
      }
  }

  return sites;
}
