import type {
  BuildingsManifest,
  LandmarkMap,
} from "../../src/components/scene/buildings/manifest";
import {
  FLOOD_MAX,
  REACH_MAX,
  CROWN_MAX,
} from "../../src/components/scene/buildings/landmarkEncoding";

export interface Landmark {
  id: string;
  footprint: [number, number][];
  lighting: Lighting;
}

interface Lighting {
  /** Uplight on the walls, times the wall's albedo at their foot. */
  flood: number;
  /** Metres up the wall the uplights carry, falling off as exp(-h/reach). */
  reach: number;
  /** Share of windows lit, whatever the hour. */
  windows: number;
  /** Light on the roof, times its albedo. */
  crown: number;
}

/** Map resolution, metres per texel. */
const TEXEL = 2;

/**
 * Footprints are grown by this much, metres, so walls (on the edge, and
 * not quite where OSM has them) fall inside.
 */
const GROW = 4;

/** Squared distance from (x, y) to the segment a–b. */
function segmentDistanceSquared(
  x: number,
  y: number,
  [ax, ay]: number[],
  [bx, by]: number[]
) {
  const dx = bx - ax;
  const dy = by - ay;

  const t = Math.min(
    Math.max(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0),
    1
  );

  return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
}

/** Where a tile's buildings reach, m. */
interface Extent {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** Reuse the raster bounds for the per-frame material selection. */
function bounds(ring: number[][]): Extent {
  const xs = ring.map(([x]) => x);
  const zs = ring.map(([, z]) => z);

  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

// Only the edges within GROW of this row can affect a texel, either
// by crossing the ray or by extending the footprint past the wall.
function rowEdges(ring: number[][], z: number) {
  const edges: number[] = [];

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i][1];
    const b = ring[j][1];

    if (z >= Math.min(a, b) - GROW && z <= Math.max(a, b) + GROW)
      edges.push(i, j);
  }

  return edges;
}

function covers(ring: number[][], edges: number[], x: number, y: number) {
  let inside = false;

  for (let k = 0; k < edges.length; k += 2) {
    const a = ring[edges[k]];
    const b = ring[edges[k + 1]];
    const [xi, yi] = a;
    const [xj, yj] = b;

    if (segmentDistanceSquared(x, y, a, b) < GROW * GROW) return true;

    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }

  return inside;
}

const byte = (value: number, most: number) =>
  Math.round(Math.min(Math.max(value / most, 0), 1) * 255);

// Rasterise once, before the manifest is published. Retain tile membership
// across levels, including buildings that cross the nominal tile boundary.
export function bakeLandmarks(
  { origin: [e0, n0], levels }: BuildingsManifest,
  landmarks: Landmark[]
): LandmarkMap | undefined {
  if (!landmarks.length) return;

  const rings = landmarks.map(({ id, footprint, lighting }) => {
    const ring = footprint.map(([e, n]) => [e - e0, n0 - n]);

    return { id, lighting, ring, ...bounds(ring) };
  });

  const all = bounds(rings.flatMap(({ ring }) => ring));
  // A texel of nothing around the edge, which the lookup clamps to.
  const pad = GROW + TEXEL * 2;
  const x0 = all.minX - pad;
  const z0 = all.minZ - pad;
  const width = Math.ceil((all.maxX + pad - x0) / TEXEL);
  const height = Math.ceil((all.maxZ + pad - z0) / TEXEL);
  const data = new Uint8Array(width * height * 4);

  for (const { lighting, ring, minX, maxX, minZ, maxZ } of rings) {
    const i0 = Math.floor((minX - GROW - x0) / TEXEL);
    const i1 = Math.ceil((maxX + GROW - x0) / TEXEL);
    const j0 = Math.floor((minZ - GROW - z0) / TEXEL);
    const j1 = Math.ceil((maxZ + GROW - z0) / TEXEL);

    const texel = [
      byte(lighting.flood, FLOOD_MAX),
      byte(lighting.reach, REACH_MAX),
      byte(lighting.windows, 1),
      byte(lighting.crown, CROWN_MAX),
    ];

    for (let j = j0; j < j1; j++) {
      const z = z0 + (j + 0.5) * TEXEL;
      const edges = rowEdges(ring, z);

      for (let i = i0; i < i1; i++) {
        const x = x0 + (i + 0.5) * TEXEL;

        if (covers(ring, edges, x, z)) data.set(texel, (j * width + i) * 4);
      }
    }
  }

  const margin = GROW + TEXEL;
  const tiles: Record<string, string[]> = {};

  for (const { level, tiles: entries } of levels) {
    for (const [x, y, left, top, right, bottom] of entries) {
      const ids = rings.flatMap(({ id, minX, maxX, minZ, maxZ }) =>
        minX - margin <= right &&
        maxX + margin >= left &&
        minZ - margin <= bottom &&
        maxZ + margin >= top
          ? [id]
          : []
      );

      if (ids.length) tiles[level + "/" + x + "/" + y] = ids;
    }
  }

  // The transparent background costs no space. Four bytes per coloured
  // texel are retained exactly, including zero alpha on lit walls.
  const pixels = new Uint32Array(data.buffer);
  const runs: number[] = [];

  for (let start = 0; start < pixels.length;) {
    const colour = pixels[start];
    let end = start + 1;

    while (end < pixels.length && pixels[end] === colour) end++;

    if (colour) runs.push(start, end, colour);
    start = end;
  }

  return { x0, z0, width, height, texel: TEXEL, tiles, runs };
}
