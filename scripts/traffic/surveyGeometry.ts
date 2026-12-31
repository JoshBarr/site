import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
} from "three/webgpu";
import { expandEdges, type EdgeRequest, type EdgeData } from "./streetEdges";
import type { StreetFile } from "../../src/components/scene/traffic/streets";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import {
  shelterGeometry,
  type Shelter,
} from "../../src/components/scene/traffic/busShelters";
import { encodePack } from "../models/pack";

function geometry(
  position: Float32Array,
  finish: Float32Array,
  index: Uint16Array | Uint32Array,
  normal?: Float32Array
) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(position, 3));
  geo.setAttribute("finish", new BufferAttribute(finish, 3));
  geo.setIndex(new BufferAttribute(index, 1));

  if (normal) geo.setAttribute("normal", new BufferAttribute(normal, 3));
  else geo.computeVertexNormals();

  return geo;
}

/** What the survey's seal doesn't cover: traffic islands, and decks' undersides. */
interface Caps {
  /** East, height and south, mm; tone, thousandths; and how it's jointed. */
  vertices: number[];
  near: number[];
  /** Bridges' undersides, beams and columns, for the shadows they cast. */
  cast?: number[];
}

/** The packet's channels of 16 bits a vertex. */
const CHANNELS = 8;

/** What a road's lines take up in a channel with its lanes, in thousandths. */
const LINES = 8000;

// Survey east and south are local 2 cm units. Heights are absolute cm
// above -10 m, with exaggeration applied once at decode.
export function decodeStreet(buffer: ArrayBuffer, key: string) {
  const [magic, n, count, bytes] = new Uint32Array(buffer, 0, 4);
  const meta = 16 + n * CHANNELS * 2 + count * 2;

  if (magic !== 0x33434357 || meta + bytes !== buffer.byteLength || count % 3)
    throw Error("Invalid surveyed street " + key);

  const data: StreetFile & { pilot?: Caps } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(buffer, meta))
  );

  const [x, z] = key.split("_").map(Number);
  const deltas = new Uint16Array(buffer, 16, n * CHANNELS);
  const row = new Uint16Array(CHANNELS);
  const signed = new Int16Array(row.buffer);
  const position = new Float32Array(3 * n);
  const finish = new Float32Array(3 * n);
  const lane = new Float32Array(4 * n);

  for (let i = 0; i < n; i++) {
    for (let c = 0; c < CHANNELS; c++) row[c] += deltas[c * n + i];
    position[3 * i] = 1024 * x + row[0] / 50;
    position[3 * i + 1] = (row[2] / 100 - 10) * VERTICAL_SCALE;
    position[3 * i + 2] = 1024 * z + row[1] / 50;
    finish[3 * i] = 0.062;
    finish[3 * i + 1] = signed[3] / 100;
    // Seal, and past -1 how surely its traffic keeps to its tracks.
    finish[3 * i + 2] = -1 - row[4] / 1000;
    lane[4 * i] = signed[5] / 1000;
    lane[4 * i + 1] = row[6] / 100;
    lane[4 * i + 2] = (row[7] % LINES) / 1000;
    lane[4 * i + 3] = Math.floor(row[7] / LINES);
  }

  const indices = new Uint16Array(buffer, 16 + n * CHANNELS * 2, count).slice();

  for (let i = 1; i < count; i++) indices[i] += indices[i - 1];
  const geo = geometry(position, finish, indices);

  geo.setAttribute("lane", new BufferAttribute(lane, 4));

  return { data, geo };
}

/** The seal with its islands and undersides after it, in the one mesh. */
export function withCaps(seal: BufferGeometry, { vertices, near }: Caps) {
  const n = vertices.length / 6;
  const first = seal.getAttribute("position").count;
  const position = new Float32Array(3 * n);
  const finish = new Float32Array(3 * n);

  for (let i = 0; i < n; i++) {
    const [x, y, z, tone, joint, kind] = vertices.slice(6 * i, 6 * i + 6);
    position.set([x / 1000, y / 1000, z / 1000], 3 * i);
    finish.set([tone / 1000, joint / 100, kind], 3 * i);
  }

  const joined = (name: string, more: Float32Array) => {
    const { array, itemSize } = seal.getAttribute(name);
    const all = new Float32Array(array.length + more.length);
    all.set(array);
    all.set(more, array.length);

    return new BufferAttribute(all, itemSize);
  };

  const { array } = seal.index!;
  const Index = first + n > 65535 ? Uint32Array : Uint16Array;
  const index = new Index(array.length + near.length);
  index.set(array);
  index.set(
    near.map((i) => first + i),
    array.length
  );

  const geo = new BufferGeometry();
  geo.setAttribute("position", joined("position", position));
  geo.setAttribute("finish", joined("finish", finish));
  geo.setAttribute("lane", joined("lane", new Float32Array(4 * n)));
  geo.setIndex(new BufferAttribute(index, 1));
  geo.computeVertexNormals();

  return geo;
}

/** A square's decks as they cast shadows, with what `caps` has under them. */
export function castShapes(decks: BufferGeometry, { vertices, cast }: Caps) {
  if (!cast?.length) return decks;
  const { array: position } = decks.getAttribute("position");
  const first = position.length / 3;
  const ids = new Map<number, number>();
  const corners: number[] = [];

  const added = cast.map((i) => {
    let id = ids.get(i);

    if (id === undefined) {
      id = first + ids.size;
      ids.set(i, id);
      corners.push(...vertices.slice(6 * i, 6 * i + 3).map((v) => v / 1000));
    }

    return id;
  });

  const geo = new BufferGeometry();
  geo.setAttribute(
    "position",
    new Float32BufferAttribute([...position, ...corners], 3)
  );

  // Bare concrete, which is all the shadow's material has to know.
  const { array: mark } = decks.getAttribute("mark");
  geo.setAttribute(
    "mark",
    new Float32BufferAttribute(
      [...mark, ...[...ids].flatMap(() => [0.5, 0, 1, -2])],
      4
    )
  );
  geo.setIndex([...decks.index!.array, ...added]);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  return geo;
}

function edgeMesh({ position, finish, indices, normal }: EdgeData) {
  const geo = geometry(position, finish, indices, normal);
  geo.setDrawRange(0, indices.length);

  return geo;
}

export function decodeEdges(...args: EdgeRequest) {
  return edgeMesh(expandEdges(...args));
}

export function prepareShelters(rows: Shelter[]) {
  const shapes: Record<string, BufferGeometry> = {};

  for (const level of ["near", "far"]) {
    const { frame, glass } = shelterGeometry(rows, level === "near");
    shapes[level] = frame;

    if (glass) shapes[level + "Glass"] = glass;
  }

  return encodePack(shapes, {
    near: !!shapes.nearGlass,
    far: !!shapes.farGlass,
  });
}
