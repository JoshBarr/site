import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import {
  decodeTile as decodePrepared,
  MAGIC,
  type BuildingData,
  type TileFrame,
} from "../../src/components/scene/buildings/decode";
import {
  emitsLight,
  TOWER_ROWS,
  TRIM_BIT,
  TRIM_ROWS,
} from "../../src/components/scene/buildings/seed";
import { decodeWindows } from "../../src/components/scene/buildings/windowLayout";
import { facade } from "../cities/wellington/facade";

const pad = (bytes: number) => Math.ceil(bytes / 4) * 4;

// BLD3 is the survey intermediate. Keep its vertex and index streams
// byte-identical so every opening in the optional WIN1 still lines up.
// BLD4 has one more header word, only visible lights, and pairs of u16
// (vertex count, final material word) after the padded lights stream.
export async function prepareBuildingTile(
  buffer: ArrayBuffer,
  encoding: TileFrame["encoding"]
) {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const header = new Uint32Array(buffer, 0, 8);

  const [magic, count, indices, , vertexBytes, indexBytes, lights, lightBytes] =
    header;

  if (magic !== 0x33444c42) throw Error("Expected BLD3 survey input");
  const lightStart = 32 + pad(vertexBytes) + pad(indexBytes);
  const raw = new Uint16Array(lights * 8);

  if (lights)
    MeshoptDecoder.decodeVertexBuffer(
      new Uint8Array(raw.buffer),
      lights,
      16,
      new Uint8Array(buffer, lightStart, lightBytes)
    );

  // A simplified roof still needs the full height on its light record,
  // including when the building happens to be dark.
  const tops = new Map<number, number>();
  let kept = 0;

  for (let i = 0; i < raw.length; i += 8) {
    if (raw[i + 7] & 1) {
      const key = raw[i + 2] * 65536 + raw[i + 4];
      const prior = tops.get(key);
      const survey = raw[i + 7] >> 1;
      const same = prior === undefined || prior >> 16 === survey;
      tops.set(
        key,
        Math.max((prior ?? 0) & 65535, raw[i + 6]) | (same ? survey << 16 : 0)
      );
    }

    if (!emitsLight(raw[i + 4], raw[i + 5])) continue;
    raw[i + 7] &= 1;
    raw.copyWithin(kept++ * 8, i, i + 8);
  }

  const lit = kept
    ? MeshoptEncoder.encodeVertexBuffer(
        new Uint8Array(raw.buffer, 0, kept * 16),
        kept,
        16
      )
    : new Uint8Array(0);

  const vertices = new Uint16Array(count * 6);

  if (count)
    MeshoptDecoder.decodeVertexBuffer(
      new Uint8Array(vertices.buffer),
      count,
      12,
      new Uint8Array(buffer, 32, vertexBytes)
    );

  const keyAt = (q: number) =>
    (vertices[q + 4] & 8191) * 65536 + vertices[q + 5];

  for (let q = 0; q < vertices.length; q += 6) {
    if (vertices[q + 4] & 8192) continue;
    const key = keyAt(q);
    const top = tops.get(key);

    if (top === undefined || vertices[q + 2] > (top & 65535))
      tops.set(key, vertices[q + 2] | ((top ?? 0) & ~65535));
  }

  const runs: number[] = [];
  const step = encoding.rel.range / 65535;
  // One building's words are all the same.
  const words = new Map<number, number>();

  for (let q = 0; q < vertices.length; q += 6) {
    const mode = vertices[q + 4] >>> 14;
    let word = TOWER_ROWS + mode;

    if (!(vertices[q + 4] & 8192)) {
      const key = keyAt(q);
      const known = words.get(key);

      if (known === undefined) {
        const record = tops.get(key)!;
        word = facade(
          vertices[q + 5],
          (record & 65535) * step + encoding.rel.min,
          record >> 16
        );
        words.set(key, word);
      } else word = known;

      if (mode === 1)
        word = (word & ~255) | (vertices[q + 3] & TRIM_BIT ? TRIM_ROWS : 0);
      else if (mode) word = (word & ~255) | (252 + mode);
    }

    const last = runs.length - 2;

    if (runs[last + 1] === word && runs[last] < 65535) runs[last]++;
    else runs.push(1, word);
  }

  const end = lightStart + 4 + pad(lit.length);
  const out = new ArrayBuffer(end + runs.length * 2);
  new Uint32Array(out, 0, 9).set([
    MAGIC,
    count,
    indices,
    header[3],
    vertexBytes,
    indexBytes,
    kept,
    lit.length,
    indices ? tops.size : 0,
  ]);
  new Uint8Array(out, 36).set(new Uint8Array(buffer, 32, lightStart - 32));
  new Uint8Array(out, lightStart + 4).set(lit);
  new Uint16Array(out, end).set(runs);

  return out;
}

/** Keep the same BLD4 decoder for skyline meshes and night-only points.
 * The façade runs follow the padded light stream, even on compact tiles. */
export function splitSkyline(tile: ArrayBuffer) {
  const h = new Uint32Array(tile, 0, 9);

  if (h[0] !== MAGIC) throw Error("Expected BLD4");

  if (!h[6]) return { shell: tile };

  if (!h[2]) return { lights: tile };
  const start = 36 + pad(h[4]) + pad(h[5]);
  const bytes = pad(h[7]);
  const shell = new ArrayBuffer(tile.byteLength - bytes);
  new Uint8Array(shell).set(new Uint8Array(tile, 0, start));
  new Uint8Array(shell, start).set(new Uint8Array(tile, start + bytes));
  new Uint32Array(shell, 0, 9).fill(0, 6, 8);
  const lights = new ArrayBuffer(36 + bytes);
  new Uint32Array(lights, 0, 9).set([MAGIC, 0, 0, 2, 0, 0, h[6], h[7], 0]);
  new Uint8Array(lights, 36).set(new Uint8Array(tile, start, bytes));

  return { shell, lights };
}

// Survey audits read the tracked intermediates before publication.
export async function decodeSurvey(buffer: ArrayBuffer, tile: TileFrame) {
  return decodePrepared(await prepareBuildingTile(buffer, tile.encoding), tile);
}

/** A tile's lights less those `gone` says were on what's been taken out. */
function lightsWithout(
  prepared: ArrayBuffer,
  start: number,
  frame: TileFrame,
  gone: (seed: number, x: number, z: number) => boolean
) {
  const [, , , , , , count, bytes] = new Uint32Array(prepared, 0, 9);
  const rows = new Uint16Array(count * 8);

  if (count)
    MeshoptDecoder.decodeVertexBuffer(
      new Uint8Array(rows.buffer),
      count,
      16,
      new Uint8Array(prepared, start, bytes)
    );

  const { minX, minZ, maxX, maxZ } = frame;
  let kept = 0;

  for (let i = 0; i < rows.length; i += 8) {
    const x = minX + (rows[i] / 65535) * (maxX - minX);
    const z = minZ + (rows[i + 1] / 65535) * (maxZ - minZ);

    if (gone(rows[i + 4], x, z)) continue;
    rows.copyWithin(kept++ * 8, i, i + 8);
  }

  if (kept === count) return;

  const stream = kept
    ? MeshoptEncoder.encodeVertexBuffer(
        new Uint8Array(rows.buffer, 0, kept * 16),
        kept,
        16
      )
    : new Uint8Array(0);

  return { kept, stream };
}

// Variant for street surveys that replace structures in the regional mesh.
// Only the triangles change, and the lights `clear` says went with them. The
// vertex order and layout stay intact.
export async function streetVariant(
  prepared: ArrayBuffer,
  frame: TileFrame,
  clear: (
    data: BuildingData
  ) => ((seed: number, x: number, z: number) => boolean) | void
) {
  const { data } = await decodePrepared(prepared, frame);

  if (!data) return;
  const before = data.index.length;
  const gone = clear(data);
  const { index } = data;

  if (index.length === before) return;
  const header = new Uint32Array(prepared, 0, 9);
  const start = header.byteLength + pad(header[4]);
  const next = start + pad(header[5]);

  const stream = index.length
    ? MeshoptEncoder.encodeIndexBuffer(
        new Uint8Array(index.buffer),
        index.length,
        index.BYTES_PER_ELEMENT
      )
    : new Uint8Array();

  const lit = gone && lightsWithout(prepared, next, frame, gone);
  const lights = lit?.stream ?? new Uint8Array(prepared, next, pad(header[7]));
  const materials = new Uint8Array(prepared, next + pad(header[7]));
  const after = start + pad(stream.length);
  const last = after + pad(lights.length);
  const result = new ArrayBuffer(last + materials.length);
  new Uint8Array(result, 0, start).set(new Uint8Array(prepared, 0, start));
  new Uint8Array(result, start).set(stream);
  new Uint8Array(result, after).set(lights);
  new Uint8Array(result, last).set(materials);
  const out = new Uint32Array(result, 0, 9);
  out[2] = index.length;
  out[5] = stream.length;

  if (lit) {
    out[6] = lit.kept;
    out[7] = lit.stream.length;
  }

  return result;
}

// Only quantise after all spatial edits. The wall references, light records,
// measured UVs and facade runs still refer to the same vertices.
//
// `exact` keeps every vertex where it is, at a byte each: for one that has
// been compact before, with fine work added since.
export async function compactShell(tile: ArrayBuffer, exact = false) {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const header = new Uint32Array(tile, 0, 9);
  const count = header[1];

  if (!count) return tile;
  const vertices = new Uint16Array(count * 6);
  const bytes = new Uint8Array(vertices.buffer);
  MeshoptDecoder.decodeVertexBuffer(
    bytes,
    count,
    12,
    new Uint8Array(tile, 36, header[4])
  );

  // Preserve thin details and vertical joins. When distinct points land in
  // one quantised cell keep the original low bits for the whole column,
  // including copies on adjacent faces and at other material boundaries.
  const corrections = new Uint8Array(count);
  const seen = new Map<number, number>();
  const kept = new Set<number>();
  const column = (i: number) => vertices[i] * 32768 + vertices[i + 1];

  for (let i = 0; i < vertices.length; i += 6) {
    const bits =
      (vertices[i] & 3) |
      ((vertices[i + 1] & 3) << 2) |
      ((vertices[i + 2] & 3) << 4);

    corrections[i / 6] = bits;

    // 14-bit local coordinates and 4 cm vertical steps. Drop is used only
    // for shading the foot of a wall, never for the position of its roof.
    for (let j = i; j < i + 3; j++) vertices[j] = (vertices[j] + 2) >> 2;
    const key = column(i) * 32768 + vertices[i + 2];
    const prior = seen.get(key);

    if (prior !== undefined && prior !== bits) kept.add(column(i));
    seen.set(key, bits);
    const flags = vertices[i + 4];

    if (!(flags & 8192) && flags >>> 14 < 2)
      vertices[i + 3] = (vertices[i + 3] + 8) >> 4;
  }

  for (let i = 0; i < count && !exact; i++) {
    if (!kept.has(column(i * 6))) corrections[i] = 0;
  }

  const stream = MeshoptEncoder.encodeVertexBuffer(bytes, count, 12);
  const size = stream.length + count;
  const tail = new Uint8Array(tile, 36 + pad(header[4]));
  const out = new ArrayBuffer(36 + pad(size) + tail.length);
  const fields = new Uint32Array(out, 0, 9);
  fields.set(header);
  fields[3] |= 256;
  fields[4] = size;
  new Uint8Array(out, 36).set(stream);
  new Uint8Array(out, 36 + stream.length).set(corrections);
  new Uint8Array(out, 36 + pad(size)).set(tail);

  return out;
}

// Keep vertical dimensions, pane styles and wall indices exact. Store
// horizontal endpoints as fractions of each wall, in separate byte planes.
export async function compactWindows(input: Buffer, hash: number) {
  const { boxes } = await decodeWindows(
    new Uint8Array(input).buffer,
    input.readUInt32LE(4)
  );

  const start = 20 + input.readUInt32LE(16);
  const n = boxes.length / 4;
  const out = Buffer.alloc(start + n * 6);
  input.copy(out, 0, 0, start);
  out.writeUInt32LE(0x324e4957, 0);
  out.writeUInt32LE(hash, 4);

  for (let i = 0; i < n; i++) {
    const left = Math.round(boxes[i * 4] / 257);
    const right = Math.round(boxes[i * 4 + 1] / 257);

    if (left >= right) throw Error("Opening too narrow to quantise");
    out[start + i] = left;
    out[start + n + i] = right;

    for (let j = 2; j < 4; j++) {
      const value = boxes[i * 4 + j];
      out[start + (2 * j - 2) * n + i] = value & 255;
      out[start + (2 * j - 1) * n + i] = value >> 8;
    }
  }

  return out;
}
