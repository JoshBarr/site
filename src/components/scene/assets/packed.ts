// What's in a pack of prepared models, as numbers. Building tiles are read in
// a worker (../buildings/decode.ts), so nothing here may import three.

export type Point = [number, number, number];

export type Bounds = [Point, Point];

export interface ModelRecord {
  bounds: Bounds;
  attributes: {
    name: string;
    type:
      | "Float32Array"
      | "Uint32Array"
      | "Uint16Array"
      | "Uint8Array"
      | "Int8Array";
    offset: number;
    count: number;
    size: number;
    normalized: boolean;
    instance: boolean;
    encoded?: { codec: string; bytes: number };
  }[];
}

export interface ModelHeader<T> {
  version: 1;
  bytes: number;
  models: Record<string, ModelRecord>;
  metadata: T;
}

export const ARRAYS = {
  Float32Array,
  Uint32Array,
  Uint16Array,
  Uint8Array,
  Int8Array,
};

/** The name an index goes by among a model's attributes. */
export const INDEX = "$index";

/** A pack's header, and where the numbers it speaks of start. */
export function openPack<T>(bytes: ArrayBuffer) {
  const length = new DataView(bytes).getUint32(0, true);
  const base = Math.ceil((4 + length) / 4) * 4;

  const header: ModelHeader<T> = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 4, length))
  );

  if (header.version !== 1 || base + header.bytes !== bytes.byteLength)
    throw Error("Invalid scene model pack");

  return { header, base };
}

type Numbers =
  | Float32Array<ArrayBuffer>
  | Uint32Array<ArrayBuffer>
  | Uint16Array<ArrayBuffer>
  | Uint8Array<ArrayBuffer>
  | Int8Array<ArrayBuffer>;

/** A mesh as it's in a pack: its corners' attributes by name, and its index. */
export interface PackedMesh {
  attributes: Record<string, Numbers>;
  index: Numbers;
  corners: number;
}

/** The meshes of a pack with nothing in it encoded, as views on its bytes. */
export function meshesIn<T>(bytes: ArrayBuffer) {
  const { header, base } = openPack<T>(bytes);
  const meshes: Record<string, PackedMesh> = {};

  for (const [id, { attributes }] of Object.entries(header.models)) {
    const arrays = Object.fromEntries(
      attributes.map(({ name, type, offset, count, size, encoded }) => {
        if (encoded) throw Error("Encoded attribute in " + id);

        return [name, new ARRAYS[type](bytes, base + offset, count * size)];
      })
    );

    const { [INDEX]: index, ...own } = arrays;
    const corners = attributes.find(({ name }) => name === "position");

    if (!index || !corners) throw Error("No index or no corners in " + id);
    meshes[id] = { attributes: own, index, corners: corners.count };
  }

  return { meshes, metadata: header.metadata };
}
