import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { fetchPack, type AttributeDecoder } from "../assets/modelPack";

export const decodeRoadAttribute: AttributeDecoder = (
  codec,
  bytes,
  { array, count, itemSize }
) => {
  const output = new Uint8Array(
    array.buffer,
    array.byteOffset,
    array.byteLength
  );

  const stride = array.BYTES_PER_ELEMENT * itemSize;

  switch (codec) {
    case "sequence":
      MeshoptDecoder.decodeIndexSequence(output, count, stride, bytes);

      return;
    case "triangles":
      MeshoptDecoder.decodeIndexBuffer(output, count, stride, bytes);

      return;
    case "vertex":
      MeshoptDecoder.decodeVertexBuffer(output, count, stride, bytes);

      return;
    case "grid": {
      MeshoptDecoder.decodeVertexBuffer(output, count, 12, bytes);

      const values = new Int32Array(
        array.buffer,
        array.byteOffset,
        array.length
      );

      for (let i = 0; i < array.length; i++)
        array[i] = values[i] / (i % 3 === 1 ? 2000 : 100);

      return;
    }

    case "normal12": {
      const values = new Int16Array(4 * count);
      MeshoptDecoder.decodeVertexBuffer(
        new Uint8Array(values.buffer),
        count,
        8,
        bytes
      );

      for (let i = 0; i < count; i++)
        for (let j = 0; j < 3; j++) array[3 * i + j] = values[4 * i + j] / 2047;

      return;
    }

    default:
      throw Error("Unknown road encoding " + codec);
  }
};

export async function fetchRoadPack<T = null>(
  url: string,
  signal: AbortSignal
) {
  const [pack] = await Promise.all([
    fetchPack<T>(url, signal, decodeRoadAttribute),
    MeshoptDecoder.ready,
  ]);

  return pack;
}
