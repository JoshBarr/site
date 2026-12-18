import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { VERTICAL_SCALE } from "../terrain/scale";
import type { DecodeTimes } from "../world/readTrace";
import { emitsLight } from "./seed";

// A building tile's file into what the scene draws. Run in a worker
// (./tileWorker.ts), which fetches the file too: unpacking the largest tile
// (45,000 triangles) and working out its vertices is 1.2 ms on an M1 (in
// Node, 2026-12-02), a typical one a twentieth of that, and it was the main
// thread's, as each landed. So nothing here may import three, or the worker
// would carry it.

/** "BLD3": see scripts/buildings/build_tiles.mjs for the format. */
const MAGIC = 0x33444c42;
const HEADER_BYTES = 32;
const VERTEX_BYTES = 12;
const LIGHT_BYTES = 16;

const padded = (bytes: number) => Math.ceil(bytes / 4) * 4;

/**
 * A vertex's extra numbers, 0..65535 each: its height above the ground
 * under it and above its building's ground (see ABOVE_GROUND), its seed,
 * and one unused, as a vertex buffer's stride is whole multiples of 4 bytes.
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
}

/** A point of light keeps the file's last four u16s unchanged. */
export interface LightData {
  /** World x, y, z including terrain exaggeration. */
  position: Float32Array;
  /** Seed, wall area, encoded building height, drawn flag. */
  info: Uint16Array;
}

/** A tile's file decoded: either may be missing. */
export interface Decoded {
  times?: DecodeTimes;
  buildingCount: number;
  data: BuildingData | null;
  lights: LightData | null;
}

interface EncodedRange {
  min: number;
  range: number;
}

/** What of a tile and its manifest decoding needs. */
export interface TileFrame {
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
): Promise<Decoded> {
  await MeshoptDecoder.ready;

  const { encoding } = tile;

  const [
    magic,
    vertexCount,
    indexCount,
    indexSize,
    vertexBytes,
    indexBytes,
    lightCount,
    lightBytes,
  ] = new Uint32Array(buffer, 0, 8);

  if (magic !== MAGIC) throw new Error("not a building tile");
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

    // Count first so the worker transfers only what the GPU will use.
    let count = 0;

    for (let i = 0; i < raw.length; i += 8) {
      if (emitsLight(raw[i + 4], raw[i + 5])) count++;
    }

    if (count) {
      const position = new Float32Array(count * 3);
      const info = new Uint16Array(count * 4);
      lights = { position, info };
      let at = 0;
      let meta = 0;

      for (let i = 0; i < raw.length; i += 8) {
        const seed = raw[i + 4];
        const wall = raw[i + 5];

        if (!emitsLight(seed, wall)) continue;

        position[at++] = tile.minX + (raw[i] / 65535) * (tile.maxX - tile.minX);
        position[at++] =
          decode(raw[i + 2], encoding.ground) * VERTICAL_SCALE +
          decode(raw[i + 3], encoding.rel);
        position[at++] =
          tile.minZ + (raw[i + 1] / 65535) * (tile.maxZ - tile.minZ);
        info[meta++] = seed;
        info[meta++] = wall;
        info[meta++] = raw[i + 6];
        info[meta++] = raw[i + 7];
      }
    }
  }

  if (!indexCount) return { buildingCount: 0, data: null, lights };

  const vertices = new Uint16Array(vertexCount * (VERTEX_BYTES / 2));
  MeshoptDecoder.decodeVertexBuffer(
    new Uint8Array(vertices.buffer),
    vertexCount,
    VERTEX_BYTES,
    new Uint8Array(buffer, HEADER_BYTES, vertexBytes)
  );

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
  const extra = new Uint16Array(vertexCount * EXTRA_SIZE);

  const kept = (metres: number) =>
    Math.min(
      Math.max(Math.round((metres - ABOVE_GROUND.min) * above), 0),
      65535
    );

  // The tile merges all its models into one mesh. Estimate their number
  // here in the worker from the ground height and seed shared by a model's
  // vertices. Two neighbours can occasionally have the same pair.
  const buildings = new Set<number>();
  let previous = -1;

  for (let v = 0; v < vertexCount; v++) {
    const q = v * 6;
    const key = vertices[q + 4] * 65536 + vertices[q + 5];

    if (key !== previous) {
      buildings.add(key);
      previous = key;
    }

    const height = vertices[q + 2] * rel + encoding.rel.min;
    const drop = vertices[q + 3] * rel + encoding.rel.min;
    position[v * 3] = tile.minX + vertices[q] * across;
    position[v * 3 + 1] =
      (vertices[q + 4] * ground + encoding.ground.min) * scale + height;
    position[v * 3 + 2] = tile.minZ + vertices[q + 1] * down;

    // Above the drawn ground here, and above the building's own ground: its
    // storeys are level from that, where the ground under it slopes.
    extra[v * EXTRA_SIZE] = kept(height - drop * scale);
    extra[v * EXTRA_SIZE + 1] = vertices[q + 5];
    extra[v * EXTRA_SIZE + 2] = kept(height);
  }

  return {
    buildingCount: buildings.size,
    data: { position, extra, index: indices },
    lights,
  };
}

/** A tile to fetch and decode, asked of the worker. */
export interface TileRequest {
  id: number;
  trace?: boolean;
  /** Absolute: a worker has no page to resolve it against. */
  url: string;
  tile: TileFrame;
}

/** The worker's answer. */
export type TileAnswer =
  | ({ id: number } & Decoded)
  | { id: number; error: string };

/** Fetches a tile's file and decodes it. */
export async function fetchTile(url: string, tile: TileFrame, trace = false) {
  const start = trace ? performance.now() : 0;
  const response = await fetch(url);

  if (!response.ok) throw new Error(`${response.status}`);

  const buffer = await response.arrayBuffer();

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
      (indices ? vertices * VERTEX_BYTES : 0) +
      lights * LIGHT_BYTES,
  };

  return result;
}

/**
 * The worker's whole job: a request to its answer, and the buffers in it to
 * hand over, not copy.
 */
export async function answer({ id, url, tile, trace }: TileRequest): Promise<{
  message: TileAnswer;
  transfer: ArrayBuffer[];
}> {
  try {
    const decoded = await fetchTile(url, tile, trace);
    const { data, lights } = decoded;

    const arrays = [
      data?.position,
      data?.extra,
      data?.index,
      lights?.position,
      lights?.info,
    ];

    return {
      message: { id, ...decoded },
      transfer: arrays.flatMap((array) =>
        array?.buffer instanceof ArrayBuffer ? [array.buffer] : []
      ),
    };
  } catch (e) {
    return { message: { id, error: String(e) }, transfer: [] };
  }
}
