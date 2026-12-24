import { BufferAttribute, BufferGeometry } from "three/webgpu";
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

// Survey east and south are local 2 cm units. Heights are absolute cm
// above -10 m, with exaggeration applied once at decode.
export function decodeStreet(buffer: ArrayBuffer, key: string) {
  const [magic, n, count, bytes] = new Uint32Array(buffer, 0, 4);
  const meta = 16 + n * 12 + count * 2;

  if (magic !== 0x32434357 || meta + bytes !== buffer.byteLength || count % 3)
    throw Error("Invalid surveyed street " + key);

  const data: StreetFile & { pilot?: { vertices: number[]; near: number[] } } =
    JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, meta)));

  const [x, z] = key.split("_").map(Number);
  const deltas = new Uint16Array(buffer, 16, n * 6);
  const row = new Uint16Array(6);
  const signed = new Int16Array(row.buffer);
  const position = new Float32Array(3 * n);
  const finish = new Float32Array(3 * n);
  const paint = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 6; c++) row[c] += deltas[c * n + i];
    position[3 * i] = 1024 * x + row[0] / 50;
    position[3 * i + 1] = (row[2] / 100 - 10) * VERTICAL_SCALE;
    position[3 * i + 2] = 1024 * z + row[1] / 50;
    finish[3 * i] = 0.062;
    finish[3 * i + 1] = signed[3] / 100;
    finish[3 * i + 2] = -row[4] / 1000;
    paint[i] = row[5] / 1000;
  }

  const indices = new Uint16Array(buffer, 16 + n * 12, count).slice();

  for (let i = 1; i < count; i++) indices[i] += indices[i - 1];
  const geo = geometry(position, finish, indices);

  geo.setAttribute("paint", new BufferAttribute(paint, 1));

  return { data, geo };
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
