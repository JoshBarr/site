// A published building tile taken apart, and put back (../prepare.ts).
import { createJiti } from "jiti";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const { MAGIC } = createJiti(import.meta.url)(
  "../../../src/components/scene/buildings/decode.ts"
);

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);

const pad = (n) => Math.ceil(n / 4) * 4;

/** Numbers as a plain list, which can grow: far quicker than spreading them. */
function listOf(numbers) {
  const list = [];

  for (let i = 0; i < numbers.length; i++) list.push(numbers[i]);

  return list;
}

/** A tile's own words: six a vertex, its material's, and the rest. */
export function unpack(buffer) {
  const h = new Uint32Array(buffer, 0, 9);
  const [magic, count, indices, format, vertexBytes, indexBytes] = h;

  if (magic !== MAGIC) throw Error("Expected BLD4");
  const compact = (format & 256) !== 0;
  const words = new Uint16Array(count * 6);
  const encoded = compact ? vertexBytes - count : vertexBytes;

  // A far tile can have lights and no buildings.
  if (count)
    MeshoptDecoder.decodeVertexBuffer(
      new Uint8Array(words.buffer),
      count,
      12,
      new Uint8Array(buffer, 36, encoded)
    );

  // As decode.ts restores them.
  if (compact) {
    const fixes = new Uint8Array(buffer, 36 + encoded, count);

    for (let i = 0; i < words.length; i += 6) {
      let bits = fixes[i / 6];

      for (let j = i; j < i + 3; j++) {
        words[j] = Math.min(65535, words[j] * 4 + ((bits << 30) >> 30));
        bits >>= 2;
      }

      if (!(words[i + 4] & 8192) && words[i + 4] >>> 14 < 2)
        words[i + 3] = Math.min(65535, words[i + 3] * 16);
    }
  }

  const wide = (format & 255) === 4;
  const index = wide ? new Uint32Array(indices) : new Uint16Array(indices);
  const at = 36 + pad(vertexBytes);

  if (indices)
    MeshoptDecoder.decodeIndexBuffer(
      new Uint8Array(index.buffer),
      indices,
      format & 255,
      new Uint8Array(buffer, at, indexBytes)
    );

  const lights = new Uint8Array(buffer, at + pad(indexBytes), pad(h[7]));
  const runs = new Uint16Array(buffer, at + pad(indexBytes) + pad(h[7]));
  const material = [];

  for (let i = 0; i < runs.length; i += 2)
    for (let k = 0; k < runs[i]; k++) material.push(runs[i + 1]);

  return { h, words: listOf(words), index: listOf(index), lights, material };
}

export function repack({ h, words, index, lights, material }) {
  const count = words.length / 6;

  const vertices = count
    ? MeshoptEncoder.encodeVertexBuffer(
        new Uint8Array(Uint16Array.from(words).buffer),
        count,
        12
      )
    : new Uint8Array(0);

  const size = count > 65535 ? 4 : 2;
  const typed = size === 4 ? Uint32Array.from(index) : Uint16Array.from(index);

  const faces = index.length
    ? MeshoptEncoder.encodeIndexBuffer(
        new Uint8Array(typed.buffer),
        index.length,
        size
      )
    : new Uint8Array(0);

  const runs = [];

  for (const word of material) {
    const last = runs.length - 2;

    if (runs[last + 1] === word && runs[last] < 65535) runs[last]++;
    else runs.push(1, word);
  }

  const a = 36 + pad(vertices.length);
  const b = a + pad(faces.length);
  const c = b + lights.length;
  const out = new ArrayBuffer(c + runs.length * 2);
  new Uint32Array(out, 0, 9).set([
    MAGIC,
    count,
    index.length,
    size,
    vertices.length,
    faces.length,
    h[6],
    h[7],
    h[8],
  ]);
  new Uint8Array(out, 36).set(vertices);
  new Uint8Array(out, a).set(faces);
  new Uint8Array(out, b).set(lights);
  new Uint16Array(out, c).set(runs);

  return out;
}
