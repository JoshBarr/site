import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { meshesIn, type PackedMesh } from "../assets/packed";
import type { BuildingTile } from "./manifest";
import type { ModelPart } from "./models";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { DecodeTimes } from "../world/readTrace";
import { addFarIndex } from "./farIndex";
import { blockBounds, boundBlocks, peaksOf } from "./peaks";
import { plainFirst } from "./plainFirst";
import { markRoofPlanes } from "./roofPlanes";
import { trimLast } from "./trimLast";
import { TRIM_BIT, TRIM_END_BIT, TRIM_END_WORD } from "./seed";
import { wallEnds } from "./wallEnds";
import {
  decodeWindows,
  mapWalls,
  packWindows,
  type PackedLayout,
} from "./windowLayout";

// A building tile's file into what the scene draws. Run in a worker
// (./tileWorker.ts), which fetches the file too: unpacking the largest tile
// (45,000 triangles) and working out its vertices is 1.2 ms on an M1 (in
// Node, 2026-12-02), a typical one a twentieth of that, and it was the main
// thread's, as each landed. So nothing here may import three, or the worker
// would carry it.

/** BLD4 adds a building count and runs of final GPU profile words.
 * See scripts/buildings/prepare.ts. The mesh order stays compatible with WIN1. */
export const MAGIC = 0x34444c42;
const HEADER_BYTES = 36;
const VERTEX_BYTES = 12;
const LIGHT_BYTES = 16;

const padded = (bytes: number) => Math.ceil(bytes / 4) * 4;

/**
 * Four u16s per vertex. Height above local ground, building seed, height
 * above the building's ground and the packed façade (seed.ts).
 * Heights use ABOVE_GROUND. On mapped panels the third word holds
 * panel ID and corner coordinates instead of the second height. On a roof
 * of its own corners the two heights hold its normal (./roofPlanes.ts), and
 * on trim the second is how far across the board it is.
 */
export const EXTRA_SIZE = 4;

/**
 * A vertex's height above the ground, m, under it or under its building's
 * middle, as it's kept: 0..1 of this range. Walls run on below the ground on
 * a slope, and the tallest roofs are 555 m up the encoding's range; 1.2 cm a
 * step.
 */
export const ABOVE_GROUND = { min: -160, range: 800 };

/** A tile's buildings as decoded: world-space vertices, and indices. */
export interface BuildingData {
  /** x, y, z a vertex, m. */
  position: Float32Array;
  /** EXTRA_SIZE numbers a vertex. */
  extra: Uint16Array;
  index: Uint16Array | Uint32Array;
  /** How many of the indices come before the eaves (./trimLast.ts). */
  core?: number;
  /** How many there are of those for up close, where there are more. */
  near?: number;
  /** Where the ones for far off start (./farIndex.ts). */
  far?: number;
  /** How high they stand across the tile (./peaks.ts). */
  peaks?: Float32Array;
  /** World bounds of consecutive index blocks, for the main view. */
  blocks?: Float32Array;
  /** What each of those has on it (./plainFirst.ts). */
  marks?: Uint8Array;
}

/** Light sprites only need the drawn bit from the last word. */
export interface LightData {
  /** World x, y, z including terrain exaggeration. */
  position: Float32Array;
  /** Seed, wall area, encoded building height, drawn flag. */
  info: Uint16Array;
}

/** A tile's file decoded: either may be missing. */
// World floats are temporary on the indirect WebGPU path. Keep the four
// source words intact through worker transfer, window splits and upload.
export interface PackedBuildingData extends Omit<BuildingData, "position"> {
  position: Uint16Array;
  frame: [number, number, number, number];
}

/** Those of a tile's buildings that are modelled by hand (./models.ts). */
export interface ModelData {
  parts: ModelPart[];
  meshes: Record<string, PackedMesh>;
}

export interface Decoded<T = BuildingData | PackedBuildingData> {
  /** All there is in the answer to a CloseUpRequest. */
  models?: ModelData;
  windows?: PackedLayout;
  times?: DecodeTimes;
  buildingCount: number;
  data: T | null;
  lights: LightData | null;
}

interface EncodedRange {
  min: number;
  range: number;
}

/** What of a tile and its manifest decoding needs. */
export interface TileFrame {
  page?: BuildingTile["page"];
  pooled?: boolean;
  windows?: { url: string; hash: number };
  /** Where its models are, if it has any. */
  models?: string;
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
  encoding: { rel: EncodedRange; ground: EncodedRange };
}

/**
 * Decodes a tile file: its buildings, if it has any, with each vertex in
 * world space (see BuildingData), and lights as world-space points (see
 * createLights), if it has those. The file's vertices are x and z across
 * the tile, the height of the roof or wall over the ground and how far the
 * ground drops under the building, its ground and its seed, six u16s
 * (scripts/buildings/build_tiles.mjs); the terrain's drawn exaggerated, and
 * the buildings stand on it at their real height.
 */
export async function decodeTile(
  buffer: ArrayBuffer,
  tile: TileFrame
): Promise<
  Decoded<BuildingData> & { local?: Uint16Array; heights?: Uint16Array }
> {
  await MeshoptDecoder.ready;

  const { encoding } = tile;

  const [
    magic,
    vertexCount,
    indexCount,
    format,
    vertexBytes,
    indexBytes,
    lightCount,
    lightBytes,
    buildingCount,
  ] = new Uint32Array(buffer, 0, 9);

  if (magic !== MAGIC)
    throw new Error("Expected a prepared BLD4 building tile");
  const indexSize = format & 255;
  const indexStart = HEADER_BYTES + padded(vertexBytes);
  const lightStart = indexStart + padded(indexBytes);

  let lights: LightData | null = null;

  if (lightCount) {
    const raw = new Uint16Array(lightCount * (LIGHT_BYTES / 2));
    MeshoptDecoder.decodeVertexBuffer(
      new Uint8Array(raw.buffer),
      lightCount,
      LIGHT_BYTES,
      new Uint8Array(buffer, lightStart, lightBytes)
    );

    const decode = (q: number, { min, range }: EncodedRange) =>
      (q / 65535) * range + min;

    const position = new Float32Array(lightCount * 3);
    const info = new Uint16Array(lightCount * 4);
    lights = { position, info };
    let at = 0;
    let meta = 0;

    for (let i = 0; i < raw.length; i += 8) {
      const seed = raw[i + 4];
      const wall = raw[i + 5];

      position[at++] = tile.minX + (raw[i] / 65535) * (tile.maxX - tile.minX);
      position[at++] =
        decode(raw[i + 2], encoding.ground) * VERTICAL_SCALE +
        decode(raw[i + 3], encoding.rel);
      position[at++] =
        tile.minZ + (raw[i + 1] / 65535) * (tile.maxZ - tile.minZ);
      info[meta++] = seed;
      info[meta++] = wall;
      info[meta++] = raw[i + 6];
      info[meta++] = raw[i + 7] & 1;
    }
  }

  if (!indexCount) return { buildingCount: 0, data: null, lights };

  const vertices = new Uint16Array(vertexCount * (VERTEX_BYTES / 2));
  const compact = (format & 256) !== 0;
  const encoded = compact ? vertexBytes - vertexCount : vertexBytes;
  MeshoptDecoder.decodeVertexBuffer(
    new Uint8Array(vertices.buffer),
    vertexCount,
    VERTEX_BYTES,
    new Uint8Array(buffer, HEADER_BYTES, encoded)
  );

  // Bit 8 marks a compact stream. Restore the survey units before
  // computing bounds, positions or shader attributes.
  if (compact) {
    // Sparse signed two-bit corrections keep thin features from collapsing.
    const corrections = new Uint8Array(
      buffer,
      HEADER_BYTES + encoded,
      vertexCount
    );

    for (let i = 0; i < vertices.length; i += 6) {
      let bits = corrections[i / 6];

      for (let j = i; j < i + 3; j++) {
        const correction = (bits << 30) >> 30;
        vertices[j] = Math.min(65535, vertices[j] * 4 + correction);
        bits >>= 2;
      }

      const flags = vertices[i + 4];

      if (!(flags & 8192) && flags >>> 14 < 2)
        vertices[i + 3] = Math.min(65535, vertices[i + 3] * 16);
    }
  }

  const indices =
    indexSize === 4 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);

  MeshoptDecoder.decodeIndexBuffer(
    new Uint8Array(indices.buffer),
    indexCount,
    indexSize,
    new Uint8Array(buffer, indexStart, indexBytes)
  );

  const scale = VERTICAL_SCALE;
  const across = (tile.maxX - tile.minX) / 65535;
  const down = (tile.maxZ - tile.minZ) / 65535;
  const rel = encoding.rel.range / 65535;
  const ground = encoding.ground.range / 65535;
  const above = 65535 / ABOVE_GROUND.range;
  const position = new Float32Array(vertexCount * 3);
  const local = tile.pooled ? new Uint16Array(vertexCount * 4) : undefined;
  const extra = new Uint16Array(vertexCount * EXTRA_SIZE);

  const kept = (metres: number) =>
    Math.min(
      Math.max(Math.round((metres - ABOVE_GROUND.min) * above), 0),
      65535
    );

  const runs = new Uint16Array(buffer, lightStart + padded(lightBytes));

  let run = 0,
    end = 0,
    profile = 0;

  for (let v = 0; v < vertexCount; v++) {
    const q = v * 6;
    const height = vertices[q + 2] * rel + encoding.rel.min;
    position[v * 3] = tile.minX + vertices[q] * across;
    position[v * 3 + 1] =
      ((vertices[q + 4] & 8191) * ground + encoding.ground.min) * scale +
      height;
    position[v * 3 + 2] = tile.minZ + vertices[q + 1] * down;

    if (local) {
      local[4 * v] = vertices[q];
      local[4 * v + 1] = vertices[q + 2];
      local[4 * v + 2] = vertices[q + 1];
      local[4 * v + 3] = vertices[q + 4] & 8191;
    }

    if (v === end) {
      if (!runs[run] || run + 1 >= runs.length)
        throw Error("Missing façade run");
      end += runs[run++];
      profile = runs[run++];
    }

    extra[v * EXTRA_SIZE + 3] = profile;
    const mode = vertices[q + 4] >>> 14;

    if (vertices[q + 4] & 8192) {
      // Measured repeats in 1/32 bay and floor units. Reuse both heights
      // and keep a constant random seed across the whole tower.
      const uv = vertices[q + 3] | ((vertices[q + 5] >>> 10) << 16);
      extra[v * EXTRA_SIZE] = uv & 2047;
      extra[v * EXTRA_SIZE + 1] = vertices[q + 5] & 1023;
      extra[v * EXTRA_SIZE + 2] = uv >>> 11;
      continue;
    }

    const under = vertices[q + 3];
    const trim = mode === 1 && (under & TRIM_BIT) !== 0;

    const drop =
      mode >= 2
        ? 0
        : (trim ? under & (TRIM_END_BIT - 1) : under) * rel + encoding.rel.min;

    // Above the drawn ground here, and above the building's own ground: its
    // storeys are level from that, where the ground under it slopes.
    extra[v * EXTRA_SIZE] = kept(height - drop * scale);
    extra[v * EXTRA_SIZE + 1] = vertices[q + 5];
    extra[v * EXTRA_SIZE + 2] =
      mode >= 2
        ? under
        : // How far up a fascia, or in under a soffit.
          trim
          ? Number((under & TRIM_END_BIT) !== 0) * TRIM_END_WORD
          : kept(height);
  }

  if (end !== vertexCount || run !== runs.length)
    throw Error("Invalid façade coverage");

  // What the roofs' planes are written over, for ./farIndex.ts.
  const heights = local && extra.slice();
  markRoofPlanes(position, extra, indices, EXTRA_SIZE);

  const core = trimLast(position, extra, indices, EXTRA_SIZE);
  const blocks = blockBounds(indices.length);

  if (blocks) boundBlocks(position, indices, blocks);

  return {
    buildingCount,
    local,
    heights,
    data: {
      position,
      extra,
      index: indices,
      core,
      blocks,
      peaks: peaksOf(position, extra, indices, tile),
    },
    lights,
  };
}

/** A tile to fetch and decode, asked of the worker. */
export interface TileRequest {
  id: number;
  trace?: boolean;
  /**
   * Absolute: a worker has no page to resolve it against. None for a tile
   * that has only models.
   */
  url?: string;
  tile: TileFrame;
}

/** What there is of a tile's models up close, also asked of the worker. */
export interface CloseUpRequest {
  id: number;
  closeUp: string;
}

/** The worker's answer. */
export type TileAnswer =
  | ({ id: number } & Decoded)
  | { id: number; error: string };

/** A pack of models, or of what there is of them up close. */
export async function fetchModels(url: string): Promise<ModelData> {
  const { meshes, metadata } = meshesIn<ModelPart[]>(await download(url));

  return { meshes, parts: metadata };
}

/** Fetches a tile's files and decodes them. */
export async function fetchTile(
  url: string | undefined,
  tile: TileFrame,
  trace = false,
  pages?: Map<string, Promise<ArrayBuffer>>
): Promise<Decoded> {
  const [built, models] = await Promise.all([
    url
      ? fetchCity(url, tile, trace, pages)
      : { buildingCount: 0, data: null, lights: null },
    // It has gaps for them: it's no use without.
    tile.models ? fetchModels(tile.models) : undefined,
  ]);

  return models ? { ...built, models } : built;
}

async function fetchCity(
  url: string,
  tile: TileFrame,
  trace = false,
  pages?: Map<string, Promise<ArrayBuffer>>
): Promise<Decoded> {
  const layout = tile.windows;

  const windows =
    layout &&
    fetch(layout.url)
      .then((response) => {
        if (!response.ok) throw Error(String(response.status));

        return response.arrayBuffer();
      })
      .then((buffer) => decodeWindows(buffer, layout.hash))
      .catch((error) => {
        console.warn("Window layout", layout.url, error);

        return undefined;
      });

  const { local, heights, ...built } = await fetchBuildings(
    url,
    tile,
    trace,
    pages
  );

  const result: Decoded = built;

  if (windows && built.data) {
    const decoded = await windows;

    if (decoded) {
      const { position, extra, index } = built.data;

      const layout = {
        ...decoded,
        ends: wallEnds(decoded, position, extra, index),
      };

      result.windows = { ...layout, packed: packWindows(layout, position) };
    }
  }

  if (local && heights && built.data) {
    const packed = await addFarIndex(
      built.data,
      local,
      heights,
      result.windows
    );

    const { minX, minZ, maxX, maxZ } = tile;

    result.data = {
      ...built.data,
      position: packed,
      frame: [minX, minZ, maxX - minX, maxZ - minZ],
    };
  }

  // Last, as the rest reads its walls where the file has them.
  const { data } = result;

  // Those that walls with a layout are given of their own come after these.
  const corners = data ? data.position.length / ("frame" in data ? 4 : 3) : 0;

  if (result.windows && data)
    result.windows.walls = mapWalls(data, result.windows);

  if (data && "frame" in data) plainFirst(data, tile.encoding, corners);

  return result;
}

async function download(url: string) {
  const response = await fetch(url);

  if (!response.ok) throw Error(url + " " + response.status);

  return response.arrayBuffer();
}

// Only skyline pages are shared. Keep one copy on the assigned worker,
// and decode each tile against its own bounds as the views request it.
async function fetchBuildings(
  url: string,
  tile: TileFrame,
  trace: boolean,
  pages?: Map<string, Promise<ArrayBuffer>>
) {
  const start = trace ? performance.now() : 0;
  let buffer: ArrayBuffer;

  if (tile.page) {
    const { offset, length, bytes } = tile.page;
    let pending = pages?.get(url);

    if (!pending) {
      pending = download(url)
        .then((data) => {
          if (data.byteLength !== bytes)
            throw Error("Invalid skyline page " + url);

          return data;
        })
        .catch((error) => {
          pages?.delete(url);
          throw error;
        });
      pages?.set(url, pending);
    }

    buffer = (await pending).slice(offset, offset + length);
  } else buffer = await download(url);

  if (!trace) return decodeTile(buffer, tile);
  const fetched = performance.now();
  const result = await decodeTile(buffer, tile);
  // Raw quantised inputs are temporary. The decoded indices, attributes
  // and filtered lights leave the worker and belong to the arrival.
  const [, vertices, indices, , , , lights] = new Uint32Array(buffer, 0, 8);
  result.times = {
    transfer: fetched - start,
    decode: performance.now() - fetched,
    scratch:
      buffer.byteLength +
      (indices ? vertices * (VERTEX_BYTES + (tile.pooled ? 12 : 0)) : 0) +
      lights * LIGHT_BYTES,
  };

  return result;
}

/** They're all views on their file. */
const buffersOf = (meshes: ModelData["meshes"]) => [
  ...new Set(Object.values(meshes).map(({ index }) => index.buffer)),
];

/**
 * The worker's whole job: a request to its answer, and the buffers in it to
 * hand over, not copy.
 */
export async function answer(
  request: TileRequest | CloseUpRequest,
  pages?: Map<string, Promise<ArrayBuffer>>
): Promise<{
  message: TileAnswer;
  transfer: ArrayBuffer[];
}> {
  const { id } = request;

  try {
    if ("closeUp" in request) {
      const models = await fetchModels(request.closeUp);

      return {
        message: { id, buildingCount: 0, data: null, lights: null, models },
        transfer: buffersOf(models.meshes),
      };
    }

    const { url, tile, trace } = request;
    const decoded = await fetchTile(url, tile, trace, pages);
    const { data, lights } = decoded;

    const arrays = [
      data?.position,
      data?.extra,
      data?.index,
      data?.peaks,
      data?.blocks,
      data?.marks,
      lights?.position,
      lights?.info,
      decoded.windows?.walls,
      decoded.windows?.boxes,
      decoded.windows?.starts,
      decoded.windows?.ends,
      decoded.windows?.packed.offsets,
      decoded.windows?.packed.texels,
    ];

    return {
      message: { id, ...decoded },
      transfer: [
        ...arrays.flatMap((array) =>
          array?.buffer instanceof ArrayBuffer ? [array.buffer] : []
        ),
        ...buffersOf(decoded.models?.meshes ?? {}),
      ],
    };
  } catch (e) {
    return { message: { id, error: String(e) }, transfer: [] };
  }
}
