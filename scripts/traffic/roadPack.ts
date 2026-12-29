import { MeshoptEncoder } from "meshoptimizer";
import type { BufferAttribute } from "three/webgpu";

function vertices(codec: string, array: ArrayBufferView, count: number) {
  const bytes = new Uint8Array(
    array.buffer,
    array.byteOffset,
    array.byteLength
  );

  return {
    codec,
    data: MeshoptEncoder.encodeVertexBuffer(bytes, count, bytes.length / count),
  };
}

// Keep the exact float positions used for wheel contact. Most street meshes
// lie on a centimetre grid with 0.5 mm vertical steps after exaggeration.
// Free-form structures and highway decks can fall outside that grid.
function grid(array: Float32Array) {
  const values = new Int32Array(array.length);

  for (let i = 0; i < array.length; i++) {
    const scale = i % 3 === 1 ? 2000 : 100;
    values[i] = Math.round(array[i] * scale);

    if (Math.fround(values[i] / scale) !== array[i]) return;
  }

  return values;
}

export function encodeRoadAttribute(
  name: string,
  { array, count, itemSize }: BufferAttribute
) {
  if (!count) return;

  if (name === "$index") {
    // A sequence preserves triangle order and winding, including the exact
    // offsets referenced by the tyre index and the two draw ranges.
    const bytes = new Uint8Array(
      array.buffer,
      array.byteOffset,
      array.byteLength
    );

    return {
      codec: "sequence",
      data: MeshoptEncoder.encodeIndexSequence(
        bytes,
        count,
        array.BYTES_PER_ELEMENT
      ),
    };
  }

  if (!(array instanceof Float32Array)) return;

  if (name === "normal" && itemSize === 3) {
    const values = new Int16Array(count * 4);

    for (let i = 0; i < count; i++)
      for (let j = 0; j < 3; j++)
        values[4 * i + j] = Math.round(array[3 * i + j] * 2047);

    return vertices("normal12", values, count);
  }

  if (name === "position" && itemSize === 3) {
    const values = grid(array);

    if (values) return vertices("grid", values, count);

    return;
  }

  if (name === "mark" || name === "lane")
    return vertices("vertex", array, count);
}
