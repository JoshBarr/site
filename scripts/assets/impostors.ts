import { join } from "node:path";
import { gzipSync } from "node:zlib";
import type { BufferGeometry } from "three/webgpu";
import type { LOD } from "../../src/components/scene/assets/lod";
import {
  DEPTH_SHRINK,
  FRAMES,
  mipLevels,
} from "../../src/components/scene/trees/impostor";
import {
  bakePlant,
  depthBytes,
  plantBytes,
  plantLevels,
  PLANT_FRAME_SIZE,
} from "../../src/components/scene/vegetation/cards";
import { plantFrames } from "../../src/components/scene/vegetation/plantSheets";
import type { Species } from "../../src/components/scene/vegetation/planting";
import type { Lights } from "../../src/components/scene/vessels/models";
import {
  HEADER_BYTES,
  views,
  type FrameSize,
  type ShipFrame,
} from "../../src/components/scene/vessels/shipBake";
import { bakeView, loadPaint, shipSource } from "../vessels/raster";
import { encodeKtx2, sha256 } from "./ktx2";

type Sheet = {
  kind: "octahedral";
  id: string;
  species: readonly Species[];
  frame?: number;
  compressed?: boolean;
  path: string;
};

type Rings = {
  kind: "rings";
  frames: readonly FrameSize[];
  id: string;
  lod: LOD<string>;
  build(): { geometry: BufferGeometry; lights: Lights };
  path(size: FrameSize): string;
};

export type AtlasRecipe = Sheet | Rings;

export interface AtlasReport {
  id: string;
  kind: AtlasRecipe["kind"];
  path: string;
  frameSize: number;
  views: number;
  bytes: number;
  sha256: string;
  /** The file's to be made from these bytes by `compress`. */
  compressed?: boolean;
  layers: (ReturnType<typeof describeMesh> & { coverage: number })[];
}

// Capture the actual mesh used for the bake, in its original local axes.
// All current rasterisers expect unindexed triangles and per-vertex data.
function describeMesh(name: string, lod: LOD<string>, mesh: BufferGeometry) {
  const level = lod.levels.find((cut) => cut.kind === "impostor");

  if (!level) throw new Error(name + " has no impostor level");

  const vertices = mesh.attributes.position?.count;

  if (!vertices || vertices % 3 || mesh.index)
    throw new Error(name + " needs unindexed triangles");

  for (const key of ["position", "normal", "color"]) {
    if (mesh.attributes[key]?.itemSize !== 3)
      throw new Error(name + " needs a three-component " + key);
  }

  for (const [key, attribute] of Object.entries(mesh.attributes)) {
    if (attribute.count !== vertices || !attribute.array.every(Number.isFinite))
      throw new Error(name + " has invalid " + key);
  }

  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();

  if (!mesh.boundingSphere!.radius) throw new Error(name + " has zero extent");

  return {
    name,
    level: level.id,
    levels: lod.levels,
    triangles: vertices / 3,
    min: mesh.boundingBox!.min.toArray(),
    max: mesh.boundingBox!.max.toArray(),
  };
}

// The plant sampler reads coverage from alpha. Ship frames pack it into B
// of the second image, beside depth and emission. Inspect uncompressed data.
function coverage(bytes: Uint8Array, first: number) {
  let sum = 0;

  for (let i = first; i < bytes.length; i += 4) sum += bytes[i];

  return sum / (255 * Math.ceil((bytes.length - first) / 4));
}

function sheet(recipe: Sheet, frame = recipe.frame ?? PLANT_FRAME_SIZE) {
  if (!plantFrames.includes(frame))
    throw Error("Unsupported plant frame " + frame);

  if (!recipe.species.length) throw new Error("Empty atlas " + recipe.id);
  const bytes = plantBytes(frame);
  const pictures = bytes * recipe.species.length;

  const data = Buffer.alloc(
    pictures + (recipe.compressed ? depthBytes(frame) : 0)
  );

  const strip = recipe.compressed && data.subarray(pictures);

  if (strip && recipe.species.length > DEPTH_SHRINK)
    throw new Error("No room for every depth in " + recipe.id);

  const layers = recipe.species.map((species, index) => {
    const mesh = species.geometry();

    try {
      const info = describeMesh(species.name, species.lod, mesh);
      const { root, height, radius } = species;
      const points = mesh.attributes.position;

      for (let i = 0; i < points.count; i++) {
        const y = points.getY(i) + root;

        if (
          y < 0 ||
          y > height ||
          Math.hypot(points.getX(i), points.getZ(i)) > radius
        )
          throw new Error(species.name + " extends outside its card bounds");
      }

      const pixels = bakePlant(
        mesh,
        species,
        frame,
        strip ? { strip, row: index } : undefined
      );

      const offset = index * bytes;
      data.set(pixels, offset);

      return {
        ...info,
        offset,
        root,
        height,
        radius,
        coverage: coverage(pixels, 3),
      };
    } finally {
      mesh.dispose();
    }
  });

  return {
    path: recipe.path,
    frameSize: frame,
    views: FRAMES ** 2,
    layers,
    compressed: recipe.compressed,
    data,
  };
}

// One header and independently compressed, range-readable views. Preserve
// the original reader's source hash and byte layout, including the lights.
// Preserve the exact two RGBA planes. Store only each row's occupied span.
// The bow, hull and mast leave most of a square view empty.
function packShipFrame(pixels: Uint8Array, size: number) {
  const plane = size * size;
  const bounds = new Uint16Array(2 * size);
  const words = new Uint32Array(pixels.buffer, pixels.byteOffset, 2 * plane);
  let count = 0;

  for (let y = 0; y < size; y++) {
    const row = y * size;

    let left = 0,
      right = size;

    while (left < right && !(words[row + left] || words[plane + row + left]))
      left++;

    while (
      right > left &&
      !(words[row + right - 1] || words[plane + row + right - 1])
    )
      right--;

    if (left === right) continue;
    bounds[2 * y] = left;
    bounds[2 * y + 1] = right;
    count += right - left;
  }

  const packed = new Uint32Array(size + 2 * count);
  packed.set(new Uint32Array(bounds.buffer));
  let at = size;

  for (let layer = 0; layer < 2; layer++) {
    for (let y = 0; y < size; y++) {
      const row = layer * plane + y * size;

      const left = bounds[y * 2],
        right = bounds[y * 2 + 1];

      if (left === right) continue;
      packed.set(words.subarray(row + left, row + right), at);
      at += right - left;
    }
  }

  return gzipSync(new Uint8Array(packed.buffer), { level: 9 });
}

function* rings(recipe: Rings, paint: Uint8Array, frame?: number) {
  const sizes = recipe.frames.filter(
    (size) => frame === undefined || frame === size
  );

  if (!sizes.length) throw Error("Unsupported ship frame " + frame);
  const { geometry, lights } = recipe.build();

  try {
    const info = describeMesh(recipe.id, recipe.lod, geometry);

    if (geometry.attributes.glow?.itemSize !== 3)
      throw new Error(recipe.id + " needs vertex emission");

    const source = shipSource(geometry, paint);

    for (const size of sizes) {
      const { directions } = views[size];
      const blocks: Buffer[] = [];
      let covered = 0;

      for (const direction of directions) {
        const { span, centre, pixels } = bakeView(
          geometry,
          direction,
          size,
          paint
        );

        if (!blocks.length) {
          const frame: ShipFrame = { span, centre, lights, source };
          blocks.push(Buffer.from(JSON.stringify(frame)));
        }

        covered += coverage(pixels, size * size * 4 + 2);
        blocks.push(packShipFrame(pixels, size));
      }

      const ends = new Uint32Array(blocks.length);
      let offset = ends.byteLength;
      blocks.forEach((block, i) => {
        offset += block.length;
        ends[i] = offset;
      });

      if (ends[0] > HEADER_BYTES)
        throw new Error("Ship metadata exceeds the range read by the browser");

      yield {
        path: recipe.path(size),
        frameSize: size,
        views: directions.length,
        layers: [{ ...info, source, coverage: covered / directions.length }],
        data: Buffer.concat([Buffer.from(ends.buffer), ...blocks]),
      };
    }
  } finally {
    geometry.dispose();
  }
}

/** Validate even unselected jobs before the CLI can overwrite a shared path. */
export function indexRecipes(recipes: readonly AtlasRecipe[]) {
  const byId = new Map<string, AtlasRecipe>();
  const paths = new Set<string>();

  for (const recipe of recipes) {
    if (!recipe.id || byId.has(recipe.id))
      throw new Error("Expected a unique atlas ID, got " + recipe.id);
    byId.set(recipe.id, recipe);

    const outputs =
      recipe.kind === "octahedral"
        ? [recipe.path]
        : recipe.frames.map((size) => recipe.path(size));

    for (const path of outputs) {
      if (paths.has(path)) throw new Error("Duplicate atlas " + path);
      paths.add(path);
    }
  }

  return byId;
}

/** Keep ring blocks independently readable. Small RGBA sheets compress losslessly. */
export function compress(data: Buffer, { id, ...report }: AtlasReport) {
  if (report.kind === "rings") return data;

  if (!report.compressed) return gzipSync(data, { level: 9 });
  const width = report.frameSize * FRAMES;
  const levels = mipLevels(data, width, plantLevels(report.frameSize));

  return encodeKtx2(
    levels,
    width,
    data.length / 4 / width,
    join(".cache", "trees", id)
  );
}

/** Stream one file at a time. Always finish a shared sheet as a unit. */
export async function* bakeImpostors(
  recipes: readonly AtlasRecipe[],
  frame?: number
) {
  let paint: Uint8Array | undefined;

  for (const recipe of recipes) {
    const files =
      recipe.kind === "octahedral"
        ? [sheet(recipe, frame)]
        : rings(recipe, (paint ??= await loadPaint()), frame);

    for (const { data, ...layout } of files) {
      for (const layer of layout.layers)
        if (!layer.coverage)
          throw new Error("Empty impostor for " + layer.name);

      const report: AtlasReport = {
        id: recipe.id,
        kind: recipe.kind,
        ...layout,
        bytes: data.byteLength,
        sha256: sha256(data),
      };

      yield { data, report };
    }
  }
}
