import { compressTile } from "../assets/transport.mjs";
import type { BufferAttribute, BufferGeometry } from "three/webgpu";
import type {
  ModelHeader,
  ModelRecord,
} from "../../src/components/scene/assets/packed";
import { INDEX } from "../../src/components/scene/assets/packed";

// Preserve exact floats, topology and arbitrary shader attributes, including
// instancing. A single Brotli stream compresses repeated colours and normals.
export function encodePack<T>(
  geometries: Record<string, BufferGeometry>,
  metadata: T,
  encode?: (
    name: string,
    attr: BufferAttribute,
    id: string
  ) => { codec: string; data: Uint8Array } | undefined
) {
  const header: ModelHeader<T> = { version: 1, bytes: 0, models: {}, metadata };
  const chunks: Buffer[] = [];

  for (const [id, shape] of Object.entries(geometries)) {
    if (!shape.boundingBox) shape.computeBoundingBox();
    const box = shape.boundingBox!;
    const attributes: ModelRecord["attributes"] = [];
    header.models[id] = {
      bounds: [box.min.toArray(), box.max.toArray()],
      attributes,
    };
    const fields = { ...shape.attributes };

    if (shape.index) fields[INDEX] = shape.index;

    for (const [name, attr] of Object.entries(fields)) {
      if ("isInterleavedBufferAttribute" in attr)
        throw Error("Interleaved model " + id);
      const { array, count, itemSize, normalized } = attr;
      const type = array.constructor.name;

      if (
        type !== "Float32Array" &&
        type !== "Uint32Array" &&
        type !== "Uint16Array" &&
        type !== "Uint8Array" &&
        type !== "Int8Array"
      )
        throw Error("Unsupported model attribute " + type);
      const packed = encode?.(name, attr, id);
      const data = packed?.data ?? array;
      attributes.push({
        encoded: packed && { codec: packed.codec, bytes: data.byteLength },
        name,
        type,
        offset: header.bytes,
        count,
        size: itemSize,
        normalized,
        instance: "isInstancedBufferAttribute" in attr,
      });
      chunks.push(Buffer.from(data.buffer, data.byteOffset, data.byteLength));
      const pad = (4 - (data.byteLength % 4)) % 4;

      if (pad) chunks.push(Buffer.alloc(pad));
      header.bytes += data.byteLength + pad;
    }
  }

  const json = Buffer.from(JSON.stringify(header));
  const prefix = Buffer.alloc(4 + Math.ceil(json.length / 4) * 4);
  prefix.writeUInt32LE(json.length);
  json.copy(prefix, 4);

  return compressTile(Buffer.concat([prefix, ...chunks]));
}
