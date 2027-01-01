import sharp from "sharp";
import { BufferGeometry, Float32BufferAttribute } from "three/webgpu";
import type { TileIndex } from "../../../src/components/scene/terrain/manifest";
import type { Point } from "../../../src/components/scene/assets/modelPack";
import { sampleHeight } from "../../../src/components/scene/terrain/sampleHeight";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import type { Ground } from "./waitangi/plan";

// A painted sheet laid on the drawn ground, for paving too particular for the
// terrain's own shader. In metres east and south of the waterfront's origin.

/** The sheet's edges, a whole number of 4 m squares apart. */
export interface Bounds {
  west: number;
  east: number;
  north: number;
  south: number;
}

interface GroundInput {
  /** The fine tiles it's on, by their corners. One that isn't as fine has
   * its own size. */
  tiles: { x: number; z: number; heights: Uint8Array; size?: number }[];
  size: number;
  cells: number;
  apron: number;
  encoding: { scale: number; offset: number };
}

/** Same spline and apron as TileCache.heightAt, even at a tile boundary. */
export function tiledGround({
  tiles,
  cells,
  size,
  apron,
  encoding,
}: GroundInput): Ground {
  const samples = cells + 1 + 2 * apron;

  return (x, z) => {
    const tile =
      tiles.find((own) => {
        const side = own.size ?? size;

        return x >= own.x && x < own.x + side && z >= own.z && z < own.z + side;
      }) ?? tiles.at(-1)!;

    const u = ((x - tile.x) / (tile.size ?? size)) * cells + apron;
    const v = ((z - tile.z) / (tile.size ?? size)) * cells + apron;
    const h = sampleHeight(tile.heights, samples, u, v);

    return (h / encoding.scale - encoding.offset) * VERTICAL_SCALE;
  };
}

/**
 * The finest tile there is, as it was just baked, over one of the finest level:
 * past the city there are only coarser ones.
 */
export async function finestTile(index: TileIndex, i: number, j: number) {
  let level = index.maxLevel;
  const up = () => index.maxLevel - level;

  while (level > 0 && !index.get(level, i >> up(), j >> up())) level--;
  const [column, row] = [i >> up(), j >> up()];

  const { data, info } = await sharp(
    [".cache/terrain/surface/terrain-baked", level, column, row].join("/") +
      ".webp"
  )
    .raw()
    .toBuffer({ resolveWithObject: true });

  const heights = Uint8Array.from(
    { length: index.samples ** 2 * 2 },
    (_, k) => data[Math.floor(k / 2) * info.channels + (k % 2)]
  );

  return {
    heights,
    origin: index.tileOrigin(level, column, row),
    size: index.tileSize(level),
  };
}

/** The ground all over a sheet, off the tiles as they were just baked. */
export async function groundUnder(
  index: TileIndex,
  [x, , z]: Point,
  { west, east, north, south }: Bounds
): Promise<Ground> {
  const { tileCells: cells, apron, encoding, rootSize } = index.manifest;
  const level = index.maxLevel;
  const size = index.tileSize(level);
  const cell = (v: number) => Math.floor((v + rootSize / 2) / size);
  const wanted: [number, number][] = [];

  for (let j = cell(z + north); j <= cell(z + south); j++)
    for (let i = cell(x + west); i <= cell(x + east); i++) wanted.push([i, j]);

  const tiles = await Promise.all(
    wanted.map(async ([i, j]) => {
      const { heights, origin, size } = await finestTile(index, i, j);

      return { heights, x: origin[0] - x, z: origin[1] - z, size };
    })
  );

  return tiledGround({ tiles, size, cells, apron, encoding });
}

/**
 * The sheet, on the terrain's finest 2 m grid. `painted` has a pixel for each
 * of its squares, and there's no sheet where they're all clear.
 */
export function drape(
  ground: Ground,
  { west, east, north, south }: Bounds,
  painted?: Uint8ClampedArray
) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];

  const columns = (east - west) / 2 + 1;
  const rows = (south - north) / 2 + 1;
  const heights = new Float32Array(columns * rows).fill(NaN);
  const vertices = new Int32Array(heights.length).fill(-1);

  // Skip transparent 4 m squares, allowing a sample on every side
  // for texture filtering. The coverage map has one pixel per 2 m.
  function covered(x: number, z: number) {
    if (!painted) return true;

    for (let j = Math.max(0, z - 1); j <= Math.min(rows - 2, z + 2); j++)
      for (let i = Math.max(0, x - 1); i <= Math.min(columns - 2, x + 2); i++)
        if (painted[(j * (columns - 1) + i) * 4 + 3]) return true;

    return false;
  }

  // Sample each used point once. Leave unpainted terrain untouched.
  function height(i: number) {
    if (Number.isNaN(heights[i]))
      heights[i] =
        ground(west + (i % columns) * 2, north + Math.floor(i / columns) * 2) +
        0.065;

    return heights[i];
  }

  function vertex(i: number) {
    if (vertices[i] === -1) {
      const x = i % columns,
        z = Math.floor(i / columns);

      vertices[i] = positions.length / 3;
      positions.push(west + x * 2, height(i), north + z * 2);
      uv.push(x / (columns - 1), 1 - z / (rows - 1));
    }

    return vertices[i];
  }

  // Try a 4 m triangle on each half of a square. Keep all four
  // original faces if any skipped height differs by more than 25 mm.
  // Neighbours share midpoint flags so even a sharp bank has no seams.
  const keep = new Uint8Array(heights.length);

  const split = (a: number, b: number) =>
    Math.abs(height((a + b) / 2) - (height(a) + height(b)) / 2) > 0.025;

  function refine(a: number, b: number, c: number) {
    if (split(a, b) || split(b, c) || split(c, a))
      keep[(a + b) / 2] = keep[(b + c) / 2] = keep[(c + a) / 2] = 1;
  }

  function triangle(a: number, b: number, c: number) {
    indices.push(vertex(a), vertex(b), vertex(c));
  }

  function emit(a: number, b: number, c: number) {
    const ab = (a + b) / 2,
      bc = (b + c) / 2,
      ca = (c + a) / 2;

    const count = keep[ab] + keep[bc] + keep[ca];

    if (!count) return triangle(a, b, c);

    // Rotate to put a single split on AB, or a pair on AB and BC.
    if (!keep[ab] || (count === 2 && !keep[bc])) {
      emit(b, c, a);

      return;
    }

    if (count === 3) {
      triangle(a, ab, ca);
      triangle(ab, b, bc);
      triangle(ca, bc, c);
      triangle(ab, bc, ca);
    } else {
      triangle(a, ab, c);

      if (count === 1) triangle(ab, b, c);
      else {
        triangle(ab, b, bc);
        triangle(ab, bc, c);
      }
    }
  }

  for (const visit of [refine, emit])
    for (let z = 0; z < rows - 1; z += 2)
      for (let x = 0; x < columns - 1; x += 2) {
        if (!covered(x, z)) continue;

        const a = z * columns + x,
          b = a + 2 * columns;

        visit(a, b, a + 2);
        visit(b + 2, a + 2, b);
      }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return geo;
}
