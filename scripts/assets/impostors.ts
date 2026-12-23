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
  FRAME_SIZES,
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
function* rings(recipe: Rings, paint: Uint8Array, frame?: number) {
  const sizes = FRAME_SIZES.filter(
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
        blocks.push(gzipSync(pixels));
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
        : FRAME_SIZES.map((size) => recipe.path(size));

    for (const path of outputs) {
      if (paths.has(path)) throw new Error("Duplicate atlas " + path);
      paths.add(path);
    }
  }

  return byId;
}

/** The file to publish: the bytes as baked, or a sheet of them as KTX2. */
export function compress(data: Buffer, { id, ...report }: AtlasReport) {
  if (!report.compressed) return data;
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
