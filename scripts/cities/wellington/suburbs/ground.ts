import { existsSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { BufferAttribute, BufferGeometry, Color } from "three/webgpu";
import type { TileIndex } from "../../../../src/components/scene/terrain/manifest";
import { sampleHeight } from "../../../../src/components/scene/terrain/sampleHeight";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";

import { MeshoptEncoder } from "meshoptimizer";
import { finestTile } from "../drape";

// The suburbs' car parks, paths and courts (ground.py), stood on the terrain as
// it's drawn. They're cut along its own triangles already, so all a corner needs
// is the height of the one it's on.

export const HERE = "scripts/cities/wellington/suburbs/";

/** As in ground.py: a tile's side and the terrain's finest squares, m. */
export const TILE = 512;
const CELL = 2;

/** One grey of a tile. */
interface Part {
  line: boolean;
  /** From 0 to 255. */
  tone: number;
  /** The south west corners of squares it fills, in squares. */
  squares: Uint8Array;
  /** East and north of the tile's corner, in centimetres. */
  places: Uint16Array;
  /** Three places to a triangle. */
  index: Uint32Array;
}

export interface GroundTile {
  /** Its south west corner, in world metres east and north of the middle. */
  east: number;
  north: number;
  parts: Part[];
}

/** Numbers of `size` bytes, from all of their first bytes, then their second. */
function gathered(bytes: Uint8Array, size: number) {
  const count = bytes.length / size;
  const out = new Uint32Array(count);

  for (let k = 0; k < bytes.length; k++)
    out[k % count] |= bytes[k] << (8 * Math.floor(k / count));

  return out;
}

/** Corners, from how far each is from the one before. */
function summed(steps: Uint32Array) {
  const places = new Uint16Array(steps.length);

  // They wrap, as the numbers they're kept in do.
  for (let k = 0; k < steps.length; k++)
    places[k] = (k > 1 ? places[k - 2] : 0) + steps[k];

  return places;
}

/** Which corners, from how far back each is from the next that's new. */
function counted(back: Uint32Array) {
  let next = 0;

  return back.map((own) => {
    const corner = next - own;
    next = Math.max(next, corner + 1);

    return corner;
  });
}

/** What's laid in a suburb, if anything is. */
export function readGround(suburb: string): GroundTile[] {
  const path = HERE + suburb + "/ground.bin";

  if (!existsSync(path)) return [];
  const bytes = new Uint8Array(gunzipSync(readFileSync(path)));
  const view = new DataView(bytes.buffer);
  const tiles: GroundTile[] = [];
  let at = 0;

  const take = (length: number) => bytes.slice(at, (at += length));

  while (at < bytes.length) {
    const [x, y] = [view.getInt16(at, true), view.getInt16(at + 2, true)];
    const count = view.getUint32(at + 4, true);
    at += 8;

    const parts = Array.from({ length: count }, (): Part => {
      const [line, tone] = [bytes[at] === 1, bytes[at + 1]];

      const [squares, places, index] = [4, 8, 12].map((k) =>
        view.getUint32(at + k, true)
      );

      at += 16;

      return {
        line,
        tone,
        squares: take(squares * 2),
        places: summed(gathered(take(places * 4), 2)),
        index: counted(gathered(take(index * 4), 4)),
      };
    });

    tiles.push({ east: x * TILE, north: y * TILE, parts });
  }

  return tiles;
}

/** A tile's ground, as it's drawn: how wide its squares are, m, and its height
 * at a corner of them. */
interface Drawn {
  cell: number;
  corner(x: number, z: number): number;
}

/** The drawn ground, a tile at a time as it's wanted. */
export class DrawnGround {
  private readonly tiles = new Map<string, Promise<Drawn>>();

  constructor(private readonly index: TileIndex) {}

  private async load(i: number, j: number): Promise<Drawn> {
    const { samples, manifest } = this.index;
    const { tileCells: cells, apron, encoding } = manifest;
    const { heights, origin, size } = await finestTile(this.index, i, j);
    const [x0, z0] = origin;
    const cell = size / cells;
    const known = new Map<number, number>();

    const corner = (x: number, z: number) => {
      const key = ((x - x0) / cell) * 1024 + (z - z0) / cell;
      let y = known.get(key);

      if (y === undefined) {
        const u = ((x - x0) / size) * cells + apron;
        const v = ((z - z0) / size) * cells + apron;
        const h = sampleHeight(heights, samples, u, v);
        y = (h / encoding.scale - encoding.offset) * VERTICAL_SCALE;
        known.set(key, y);
      }

      return y;
    };

    return { cell, corner };
  }

  /** Heights over the terrain tile somewhere's in, in world metres. */
  async over(x: number, z: number) {
    const { rootSize } = this.index.manifest;
    const size = this.index.tileSize(this.index.maxLevel);
    const cell = (v: number) => Math.floor((v + rootSize / 2) / size);
    const key = [cell(x), cell(z)] as const;
    let tile = this.tiles.get(key.join());

    if (!tile) this.tiles.set(key.join(), (tile = this.load(...key)));
    const { cell: side, corner } = await tile;

    /** On the triangle that's drawn there, and not the curve through it. */
    return (px: number, pz: number) => {
      const [i, j] = [Math.floor(px / side), Math.floor(pz / side)];
      const [u, v] = [px / side - i, pz / side - j];

      const at = (a: number, b: number) =>
        corner((i + a) * side, (j + b) * side);

      const [b, c] = [at(0, 1), at(1, 0)];

      // Its squares are split from the south west corner to the north east.
      return u + v < 1
        ? at(0, 0) * (1 - u - v) + c * u + b * v
        : at(1, 1) * (u + v - 1) + b * (1 - u) + c * (1 - v);
    };
  }
}

/** How far over the ground each lies, m. */
const LIFT = { ground: 0.065, line: 0.1 };

/** What a place is rounded to, as the packer's grid has it, m: across, and up. */
const ACROSS = 100;
const UP = 2000;

/** And which way it faces, which nobody sees any finer. */
const LEAN = 64;

/** Its corners on the packer's grid, and in an order that packs small. */
export function packable(shape: BufferGeometry) {
  const index = Uint32Array.from(shape.index!.array);
  const [remap, count] = MeshoptEncoder.reorderMesh(index, true, true);
  const out = new BufferGeometry();
  out.setIndex(new BufferAttribute(index, 1));

  for (const [name, { array }] of Object.entries(shape.attributes)) {
    const own = new Float32Array(count * 3);

    for (let i = 0; i < remap.length; i++) {
      if (remap[i] >= count) continue;

      for (let k = 0; k < 3; k++) {
        const v = array[i * 3 + k];

        const grid = name === "normal" ? LEAN : k === 1 ? UP : ACROSS;

        own[remap[i] * 3 + k] =
          name === "color" ? v : Math.round(v * grid) / grid;
      }
    }

    out.setAttribute(name, new BufferAttribute(own, 3));
  }

  return out;
}

/** What a line's half width is told in, m: one that's wider is never thin. */
const WIDEST = 0.5;

/**
 * Which way is out from the middle of a line at each of its corners, as far as
 * it's wide that way, in metres over WIDEST: finish.ts widens what's too thin to
 * see. `position` is x, y and z, and `index` is the lines' triangles.
 */
export function outward(position: number[], index: number[]) {
  const count = position.length / 3;
  const own = Array.from({ length: count }, (_, i) => i);

  const root = (i: number) => {
    while (own[i] !== i) i = own[i] = own[own[i]];

    return i;
  };

  const edges = new Map<number, number>();
  const area = new Float64Array(count);
  const round = new Float64Array(count);
  const out = new Float64Array(count * 2);

  for (let k = 0; k < index.length; k += 3) {
    const corners = index.slice(k, k + 3);

    for (const [i, a] of corners.entries()) {
      const b = corners[(i + 1) % 3];
      own[root(b)] = root(a);
      // Each is gone round the same way, so what's beside it has it backwards.
      const beside = b * count + a;

      if (!edges.delete(beside)) edges.set(a * count + b, k);
    }
  }

  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = index.slice(k, k + 3).map((i) => i * 3);

    area[root(index[k])] +=
      Math.abs(
        (position[b] - position[a]) * (position[c + 2] - position[a + 2]) -
          (position[b + 2] - position[a + 2]) * (position[c] - position[a])
      ) / 2;
  }

  // The edges nothing's beside are a line's own sides and ends.
  for (const key of edges.keys()) {
    const [a, b] = [Math.floor(key / count), key % count];
    const x = position[b * 3] - position[a * 3];
    const z = position[b * 3 + 2] - position[a * 3 + 2];
    round[root(a)] += Math.hypot(x, z);

    // Longer sides say more: an end's only as long as the line is wide.
    for (const i of [a, b]) {
      out[i * 2] -= z;
      out[i * 2 + 1] += x;
    }
  }

  return (i: number): [number, number] => {
    const long = Math.hypot(out[i * 2], out[i * 2 + 1]);
    // A strip's area over half of what's round it.
    const wide = (2 * area[root(i)]) / (round[root(i)] || 1);
    const scale = long && Math.min(wide / 2, WIDEST) / WIDEST / long;

    return [out[i * 2] * scale, out[i * 2 + 1] * scale];
  };
}

/** A tile's ground or its lines as one mesh, in metres from its corner. */
export async function laid(
  { east, north, parts }: GroundTile,
  drawn: DrawnGround,
  sort: "ground" | "line"
) {
  const own = parts.filter(({ line }) => line === (sort === "line"));

  if (!own.length) return null;
  const height = await drawn.over(east + 1, -north - 1);
  const [position, normal, color, index]: number[][] = [[], [], [], []];
  const paint = new Color();

  for (const { tone, squares, places, index: corners } of own) {
    paint.setHex(tone * 0x10101);
    const seen = new Map<number, number>();

    const vertex = (e: number, n: number) => {
      const key = e * 65536 + n;
      let i = seen.get(key);

      if (i === undefined) {
        const [x, z] = [east + e / 100, -(north + n / 100)];
        seen.set(key, (i = position.length / 3));
        position.push(e / 100, height(x, z) + LIFT[sort], -n / 100);
        color.push(paint.r, paint.g, paint.b);

        // As steep as the ground round it, whichever grey it's the edge of.
        const [across, up] = [
          (height(x - CELL, z) - height(x + CELL, z)) / (2 * CELL),
          (height(x, z - CELL) - height(x, z + CELL)) / (2 * CELL),
        ];

        const long = Math.hypot(across, 1, up);
        normal.push(across / long, 1 / long, up / long);
      }

      return i;
    };

    for (let k = 0; k < squares.length; k += 2) {
      const [e, n] = [squares[k] * CELL * 100, squares[k + 1] * CELL * 100];
      const far = CELL * 100;

      const [sw, se, ne, nw] = [
        vertex(e, n),
        vertex(e + far, n),
        vertex(e + far, n + far),
        vertex(e, n + far),
      ];

      index.push(sw, ne, nw, sw, se, ne);
    }

    for (let k = 0; k < corners.length; k += 3) {
      const [a, b, c] = [0, 1, 2].map((i) => corners[k + i] * 2);

      const turn =
        (places[b] - places[a]) * (places[c + 1] - places[a + 1]) -
        (places[b + 1] - places[a + 1]) * (places[c] - places[a]);

      // Facing up, whichever way round it was cut.
      for (const at of turn > 0 ? [a, b, c] : [a, c, b])
        index.push(vertex(places[at], places[at + 1]));
    }
  }

  // Its paint's grey, so the other two are free to say which way is out.
  if (sort === "line") {
    const way = outward(position, index);

    for (let i = 0; i < position.length / 3; i++)
      for (const [k, v] of way(i).entries())
        color[i * 3 + 1 + k] = Math.round((v * 0.5 + 0.5) * 512) / 512;
  }

  const shape = new BufferGeometry();

  for (const [name, own] of Object.entries({ position, normal, color }))
    shape.setAttribute(name, new BufferAttribute(Float32Array.from(own), 3));
  shape.setIndex(new BufferAttribute(Uint32Array.from(index), 1));

  return shape;
}

/** Whether somewhere's been laid, for what mustn't grow up through it. */
export function hardGround(suburbs: readonly string[]) {
  const tiles = new Map<string, Uint8Array>();

  for (const { east, north, parts } of suburbs.flatMap(readGround)) {
    const key = [east / TILE, north / TILE].join();
    let cells = tiles.get(key);

    if (!cells) tiles.set(key, (cells = new Uint8Array(TILE * TILE)));

    for (const { line, squares, places, index } of parts) {
      if (line) continue;

      for (let k = 0; k < squares.length; k += 2)
        for (const [a, b] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ])
          cells[(squares[k + 1] * 2 + b) * TILE + squares[k] * 2 + a] = 1;

      for (let k = 0; k < index.length; k += 3) {
        const corner = [0, 1].map(
          (axis) =>
            (places[index[k] * 2 + axis] +
              places[index[k + 1] * 2 + axis] +
              places[index[k + 2] * 2 + axis]) /
            300
        );

        const [e, n] = corner.map((v) => Math.min(Math.floor(v), TILE - 1));
        cells[n * TILE + e] = 1;
      }
    }
  }

  /** In world metres. */
  return (x: number, z: number) => {
    const [i, j] = [Math.floor(x / TILE), Math.floor(-z / TILE)];
    const cells = tiles.get([i, j].join());

    return !!cells?.[
      Math.floor(-z - j * TILE) * TILE + Math.floor(x - i * TILE)
    ];
  };
}
