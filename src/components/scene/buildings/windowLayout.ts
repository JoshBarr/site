import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { BuildingData, PackedBuildingData } from "./decode";

// WIN1 is the survey layout, WIN2 the compact published layout. Its hash must match the prepared shell because wall
// indices depend on meshoptimizer's vertex order.
export async function decodeWindows(buffer: ArrayBuffer, expected: number) {
  const [magic, hash, count, openings, size] = new Uint32Array(buffer, 0, 5);

  if (
    (magic !== 0x314e4957 && magic !== 0x324e4957) ||
    hash !== expected ||
    count > 100000 ||
    openings > 1000000
  )
    throw Error("mismatched window layout");
  await MeshoptDecoder.ready;

  const walls = new Uint16Array(count * 6),
    boxes = new Uint16Array(openings * 4);

  MeshoptDecoder.decodeVertexBuffer(
    new Uint8Array(walls.buffer),
    count,
    12,
    new Uint8Array(buffer, 20, size)
  );

  if (magic === 0x324e4957) {
    const data = new Uint8Array(buffer, 20 + size);

    if (data.length !== 6 * openings) throw Error("Invalid opening planes");

    for (let i = 0; i < openings; i++) {
      boxes[4 * i] = data[i] * 257;
      boxes[4 * i + 1] = data[openings + i] * 257;
      boxes[4 * i + 2] = data[2 * openings + i] | (data[3 * openings + i] << 8);
      boxes[4 * i + 3] = data[4 * openings + i] | (data[5 * openings + i] << 8);
    }
  } else
    MeshoptDecoder.decodeVertexBuffer(
      new Uint8Array(boxes.buffer),
      openings,
      8,
      new Uint8Array(buffer, 20 + size)
    );
  let offset = 0;
  const starts = new Uint32Array(count);

  for (let i = 0; i < count; i++) {
    if (walls[i * 6 + 4] > 192) throw Error("too many openings on wall");
    starts[i] = offset;
    offset += walls[i * 6 + 4];
  }

  if (offset !== openings) throw Error("incomplete window layout");

  return { walls, boxes, starts };
}

export interface Layout {
  /** The base triangles already draw the flat openings. */
  painted?: boolean;
  walls: Uint16Array | Uint32Array;
  boxes: Uint16Array;
  starts: Uint32Array;
  /** What's at each wall's ends (wallEnds.ts). */
  ends?: Uint8Array;
}

/** Ready for WindowAtlas.add: packed, and its walls' corners their own. */
export interface PackedLayout extends Layout {
  packed: ReturnType<typeof packWindows>;
}

// Recover the actual triangles by their corners. The roads step can have
// removed a building since the bake. Never put one of those walls back.
export function faceLookup(index: ArrayLike<number>, vertices: number) {
  const head = new Int32Array(vertices).fill(-1),
    next = new Int32Array(index.length);

  for (let i = 0; i < index.length; i++) {
    next[i] = head[index[i]];
    head[index[i]] = i;
  }

  return (a: number, b: number, c: number, d: number) => {
    const found: number[] = [];

    for (const v of [a, b]) {
      for (let i = head[v]; i >= 0; i = next[i]) {
        const k = i - (i % 3);

        if (found.includes(k)) continue;
        let j = k;

        for (; j < k + 3; j++) {
          const w = index[j];

          if (w !== a && w !== b && w !== c && w !== d) break;
        }

        if (j === k + 3) found.push(k);
      }
    }

    return found;
  };
}

/**
 * Gives each wall with openings corners of its own, without changing its
 * triangles: adjacent walls share theirs with each other and the roof. The
 * new corners are copies, after the rest, and what's returned is the walls
 * with theirs, for WindowAtlas.add to say on them which wall it is. One that
 * isn't there keeps the corners it had. Run in the tile's worker: it's a few
 * ms for a big tile.
 */
export function mapWalls(
  data: BuildingData | PackedBuildingData,
  { walls, starts }: Layout
) {
  const { position: p, extra: e, index } = data;
  const stride = "frame" in data ? 4 : 3;
  const { near = index.length, far = index.length } = data;

  // Near and far off they're triangles of their own.
  const parts = [index.subarray(0, near), index.subarray(far)].map((part) =>
    faceLookup(part, p.length / stride)
  );

  const vertices = p.length / stride + 4 * starts.length;

  const position =
    stride === 4
      ? new Uint16Array(vertices * 4)
      : new Float32Array(vertices * 3);

  const extra = new Uint16Array(vertices * 4);
  const indices = vertices > 65535 ? new Uint32Array(index) : index;
  const mapped = new Uint32Array(walls);
  position.set(p);
  extra.set(e);

  for (let i = 0; i < starts.length; i++) {
    const j = 6 * i;
    const [a, b, c, d, count] = walls.subarray(j, j + 5);
    const [close, distant] = parts.map((look) => look(a, b, c, d));

    if (close.length !== 2) continue;
    const faces = [...close, ...distant.map((k) => k + far)];

    if (!count) {
      // Lower copy of a coincident wall. Leave the covering face.
      for (const k of faces) indices.fill(indices[k], k, k + 3);
      continue;
    }

    const first = p.length / stride + 4 * i;
    mapped[j + 5] = e[c * 4 + 2];

    for (let k = 0; k < 4; k++) {
      const v = walls[j + k];
      mapped[j + k] = first + k;
      position.set(
        p.subarray(stride * v, stride * (v + 1)),
        stride * (first + k)
      );
      extra.set(e.subarray(4 * v, 4 * v + 4), 4 * (first + k));
    }

    for (const k of faces) {
      for (let n = k; n < k + 3; n++) {
        const v = indices[n];
        indices[n] = first + (v === a ? 0 : v === b ? 1 : v === c ? 2 : 3);
      }
    }
  }

  data.position = position;
  data.extra = extra;
  data.index = indices;

  return mapped;
}

// Index larger walls in roughly 3 m cells. Each cell holds up to four
// one-based opening numbers, in file order. A pane spanning a boundary
// belongs to both cells. Exact bounds still come from the original box.
export const CELL_HEIGHT = 285; // centimetres

export function packWindows(
  { walls, starts, boxes, ends }: Layout,
  p: Float32Array
) {
  const offsets = new Uint32Array(starts.length);
  const columns = new Uint8Array(starts.length);
  let size = 0;

  for (let i = 0; i < starts.length; i++) {
    const j = 6 * i,
      count = walls[j + 4];

    offsets[i] = size;
    size += 1 + count;

    if (count <= 4) continue;

    const a = 3 * walls[j],
      b = 3 * walls[j + 1],
      c = 3 * walls[j + 2];

    const width = Math.hypot(p[a] - p[b], p[a + 2] - p[b + 2]);
    const height = Math.max(p[a + 1], p[b + 1]) - p[c + 1];
    const cols = Math.ceil(width / 3);
    const rows = 1 + Math.floor(Math.round(height * 100) / CELL_HEIGHT);

    if (!(cols > 0 && cols <= 255 && rows > 0 && rows * cols <= count * 8))
      continue;
    columns[i] = cols;
    size += Math.ceil((rows * cols) / 2);
  }

  const texels = new Uint16Array(size * 4);
  const cells = new Uint32Array(texels.buffer);

  for (let i = 0; i < starts.length; i++) {
    const j = i * 6,
      count = walls[j + 4];

    if (!count) continue;
    const offset = offsets[i] * 4;
    const bottom = p[3 * walls[j + 2] + 1];
    const topA = Math.round((p[3 * walls[j] + 1] - bottom) * 100);
    const topB = Math.round((p[3 * walls[j + 1] + 1] - bottom) * 100);
    texels[offset] = count;
    texels[offset + 1] = topA;
    texels[offset + 2] = topB;
    texels[offset + 3] = (starts[i] & 8191) | ((ends?.[i] ?? 0) << 13);
    texels.set(
      boxes.subarray(starts[i] * 4, (starts[i] + count) * 4),
      offset + 4
    );

    const cols = columns[i];

    if (!cols) continue;
    const first = 2 * (offsets[i] + 1 + count);
    const lastRow = Math.floor(Math.max(topA, topB) / CELL_HEIGHT);
    let fits = true;

    // Prepend in reverse order so the shader reads the first box first.
    for (let k = count - 1; k >= 0 && fits; k--) {
      const box = 4 * (starts[i] + k);
      const left = Math.floor((boxes[box] * cols) / 65535);

      const right = Math.min(
        cols - 1,
        Math.floor((boxes[box + 1] * cols) / 65535)
      );

      const low = Math.floor((boxes[box + 2] & 8191) / CELL_HEIGHT);

      const high = Math.min(
        lastRow,
        Math.floor((boxes[box + 3] & 8191) / CELL_HEIGHT)
      );

      for (let y = low; y <= high; y++) {
        for (let x = left; x <= right; x++) {
          const at = first + y * cols + x;
          const value = cells[at];

          if (value >>> 24) {
            fits = false;
            break;
          }

          cells[at] = (value << 8) | (k + 1);
        }
      }
    }

    // Future tightly spaced measured openings can always use the exact
    // full list. Never drop a window to fit the acceleration structure.
    if (fits) texels[offset] |= cols << 8;
  }

  return { offsets, texels };
}
