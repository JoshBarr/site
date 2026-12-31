import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  Sphere,
  Vector3,
} from "three/webgpu";
import { ARRAYS, type Bounds, INDEX, openPack } from "./packed";

export type { Bounds, Point } from "./packed";

/**
 * The box of a model as it's written in a pack's header. One with nothing in
 * it runs from Infinity to -Infinity, which JSON writes as null, and nulls
 * mustn't get into a Vector3. The first thing in one that isn't a number has
 * V8 drop all the code it's compiled that uses any (200 functions, and twice
 * the time for the next dozen frames), and from then on keep the numbers in
 * every one of them as objects on the heap.
 */
export function boxOf([min, max]: Bounds) {
  if (![...min, ...max].every(Number.isFinite)) return new Box3();

  return new Box3(new Vector3(...min), new Vector3(...max));
}

export type AttributeDecoder = (
  codec: string,
  bytes: Uint8Array,
  output: BufferAttribute
) => void;

/** One compressed file per spatial tile or independent animated assembly.
 * All offsets are relative to the aligned payload following the UTF-8 header.
 * Geometry wrappers belong to the caller. Attribute views are read-only. */
export function readPack<T = null>(
  bytes: ArrayBuffer,
  decode?: AttributeDecoder
) {
  const { header, base } = openPack<T>(bytes);

  function geometry(id: string) {
    const model = header.models[id];

    if (!model) throw Error("Unknown prepared model " + id);
    const shape = new BufferGeometry();

    for (const {
      name,
      type,
      offset,
      count,
      size,
      normalized,
      instance,
      encoded,
    } of model.attributes) {
      const ArrayType = ARRAYS[type];

      if (!Object.hasOwn(ARRAYS, type) || offset < 0 || size < 1 || count < 0)
        throw Error("Invalid attribute in " + id);

      const array = encoded
        ? new ArrayType(count * size)
        : new ArrayType(bytes, base + offset, count * size);

      const Attribute = instance ? InstancedBufferAttribute : BufferAttribute;
      const attribute = new Attribute(array, size, normalized);

      if (encoded) {
        if (!decode) throw Error("Missing decoder for " + encoded.codec);
        decode(
          encoded.codec,
          new Uint8Array(bytes, base + offset, encoded.bytes),
          attribute
        );
      }

      if (name === INDEX) shape.setIndex(attribute);
      else shape.setAttribute(name, attribute);
    }

    shape.boundingBox = boxOf(model.bounds);
    shape.boundingSphere = shape.boundingBox.getBoundingSphere(new Sphere());

    return shape;
  }

  return {
    geometry,
    ids: Object.keys(header.models),
    metadata: header.metadata,
  };
}

export type Models<T = null> = ReturnType<typeof readPack<T>>;

export async function fetchPack<T = null>(
  url: string,
  signal: AbortSignal,
  decode?: AttributeDecoder
) {
  const response = await fetch(url, { signal });

  if (!response.ok || !response.body)
    throw Error("Scene models " + url + " " + response.status);

  return readPack<T>(await response.arrayBuffer(), decode);
}
