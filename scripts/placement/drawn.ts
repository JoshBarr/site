// What the scene draws, seen from above: roofs and roads on a half-metre grid,
// a kilometre square at a time, off the same files the browser gets. What's
// placed from a survey (trees, fences) is checked against this, since the
// surveys disagree with each other by a metre or more.
import { existsSync, readFileSync } from "node:fs";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Box3, type BufferGeometry } from "three/webgpu";
import { readPack } from "../../src/components/scene/assets/modelPack";
import type { BuildingData } from "../../src/components/scene/buildings/decode";
import {
  FROM_CENTRE,
  TWO_WAY,
} from "../../src/components/scene/traffic/geometry";
import { edgePage } from "../../src/components/scene/traffic/edgeProfile";
import { decodeRoadAttribute } from "../../src/components/scene/traffic/roadPack";
import type {
  HighwayData,
  StreetData,
} from "../../src/components/scene/traffic/streets";
import { TileIndex } from "../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { DECK_HALF } from "../../src/components/scene/trains/bridgeDeck";
import {
  RAIL_TOP,
  RailNetwork,
} from "../../src/components/scene/trains/network";
import { decodeSurvey } from "../buildings/prepare";
import { CIVIC } from "../cities/wellington/civic";
import { MONUMENTS } from "../cities/wellington/monuments";
import {
  clearRoadStructures,
  clearStreetObstructions,
} from "../cities/wellington/roadClearance";

/** A square's side and a grid cell's, m. */
export const SQUARE = 1024;
export const CELL = 0.5;

/** Nothing there. */
export const NONE = -Infinity;

const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const pack = <T = null>(path: string) => {
  const bytes = brotliDecompressSync(readFileSync(path));

  return readPack<T>(new Uint8Array(bytes).buffer, decodeRoadAttribute);
};

/** Triangles from above onto a square's grid, `put` with the cell and height. */
export class Plan {
  readonly minX: number;
  readonly minZ: number;
  readonly side: number;
  /** Along a side. */
  readonly cells: number;

  /** The square, and `margin` m past it on every side. */
  constructor(x: number, z: number, margin = 0) {
    this.minX = x * SQUARE - margin;
    this.minZ = z * SQUARE - margin;
    this.side = SQUARE + 2 * margin;
    this.cells = this.side / CELL;
  }

  cell(x: number, z: number) {
    const i = Math.floor((x - this.minX) / CELL);
    const j = Math.floor((z - this.minZ) / CELL);

    return i < 0 || j < 0 || i >= this.cells || j >= this.cells
      ? -1
      : j * this.cells + i;
  }

  triangle(
    p: ArrayLike<number>,
    a: number,
    b: number,
    c: number,
    put: (cell: number, y: number) => void
  ) {
    const ax = (p[a * 3] - this.minX) / CELL - 0.5;
    const az = (p[a * 3 + 2] - this.minZ) / CELL - 0.5;
    const bx = (p[b * 3] - this.minX) / CELL - 0.5 - ax;
    const bz = (p[b * 3 + 2] - this.minZ) / CELL - 0.5 - az;
    const cx = (p[c * 3] - this.minX) / CELL - 0.5 - ax;
    const cz = (p[c * 3 + 2] - this.minZ) / CELL - 0.5 - az;
    const det = bx * cz - bz * cx;

    if (Math.abs(det) < 1e-6) return;
    const i0 = Math.max(0, Math.ceil(ax + Math.min(0, bx, cx)));
    const i1 = Math.min(this.cells - 1, Math.floor(ax + Math.max(0, bx, cx)));
    const j0 = Math.max(0, Math.ceil(az + Math.min(0, bz, cz)));
    const j1 = Math.min(this.cells - 1, Math.floor(az + Math.max(0, bz, cz)));
    const [ya, yb, yc] = [p[a * 3 + 1], p[b * 3 + 1], p[c * 3 + 1]];

    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const u = ((i - ax) * cz - (j - az) * cx) / det;
        const v = ((j - az) * bx - (i - ax) * bz) / det;

        if (u >= 0 && v >= 0 && u + v <= 1)
          put(j * this.cells + i, ya + u * (yb - ya) + v * (yc - ya));
      }
  }
}

const buildings = json("public/buildings/manifest.json");

const finest = buildings.levels.reduce(
  (a: { level: number }, b: { level: number }) => (b.level > a.level ? b : a)
);

const touches = ([minX, minZ, maxX, maxZ]: number[], plan: Plan, margin = 0) =>
  minX < plan.minX + plan.side + margin &&
  maxX > plan.minX - margin &&
  minZ < plan.minZ + plan.side + margin &&
  maxZ > plan.minZ - margin;

export interface Tile {
  key: string;
  data: BuildingData;
}

const decoded = new Map<string, Promise<Tile | null>>();

/** For tilesOver: with the council's models of roads and all. */
export const FULL_SURVEY = true;

/**
 * The closest-up building tiles over a square, less what the bake leaves out
 * for the streets.
 */
export async function tilesOver(plan: Plan, full = false): Promise<Tile[]> {
  const wanted: Promise<Tile | null>[] = [];

  for (const [x, z, minX, minZ, maxX, maxZ] of finest.tiles) {
    if (!touches([minX, minZ, maxX, maxZ], plan)) continue;
    const key = finest.level + "/" + x + "/" + z;

    if (!decoded.has(key)) {
      const file = readFileSync("public/buildings/" + key + ".bin");
      const { encoding } = buildings;

      decoded.set(
        key,
        decodeSurvey(new Uint8Array(file).buffer, {
          minX,
          minZ,
          maxX,
          maxZ,
          encoding,
        }).then(({ data }) => {
          if (!data) return null;

          if (!full) {
            clearStreetObstructions(key, data);
            clearRoadStructures(data);
          }

          return { key, data };
        })
      );
    }

    wanted.push(decoded.get(key)!);
  }

  // Squares come in rows: what the last one read is most of what's wanted.
  for (const key of [...decoded.keys()].slice(0, -40)) decoded.delete(key);

  return (await Promise.all(wanted)).filter((tile) => tile !== null);
}

/** How high the roofs stand over a square, as drawn, m; NONE off them. */
export function roofs(plan: Plan, tiles: Tile[]) {
  const top = new Float32Array(plan.cells ** 2).fill(NONE);

  const put = (cell: number, y: number) => {
    if (y > top[cell]) top[cell] = y;
  };

  for (const { data } of tiles) {
    const { index, position } = data;
    const end = data.near ?? index.length;

    for (let i = 0; i < end; i += 3)
      plan.triangle(position, index[i], index[i + 1], index[i + 2], put);
  }

  return top;
}

/** None of the buildings modelled by hand reaches this far from its middle, m. */
const REACH = 150;

/** Raises `top` by the public buildings and landmarks modelled by hand. */
export function models(plan: Plan, top: Float32Array) {
  const { origin } = json("public/terrain/manifest.json");

  for (const { site, create } of [...CIVIC, ...MONUMENTS]) {
    const x = site[0] - origin[0];
    const z = origin[1] - site[1];

    if (!touches([x, z, x, z], plan, REACH)) continue;

    const solid = create()
      .solid.clone()
      .translate(x, site[2] * VERTICAL_SCALE, z);

    const { array, count } = solid.getAttribute("position");
    const order = solid.index?.array;

    for (let i = 0; i < (order?.length ?? count); i += 3)
      plan.triangle(
        array,
        order ? order[i] : i,
        order ? order[i + 1] : i + 1,
        order ? order[i + 2] : i + 2,
        (cell, y) => {
          if (y > top[cell]) top[cell] = y;
        }
      );
  }
}

const streets = "public/roads/streets/";

const highways = pack<HighwayData>(streets + "highways.bin").metadata.chunks;

/**
 * The roads over a square: the highest there and the lowest, as drawn, m,
 * where one crosses another; NONE off them.
 */
export interface Roads {
  high: Float32Array;
  low: Float32Array;
  /** 1 on a highway's shoulders and medians, clear of its lanes. */
  verge: Uint8Array;
}

/** What draws a road: the highways, the mapped streets or the council's survey. */
export type Layer = "highway" | "street" | "seal";

/** `seen` hears of every surface, by layer, where one's drawn over another. */
export async function roads(
  plan: Plan,
  seen?: (layer: Layer, cell: number, y: number) => void
): Promise<Roads> {
  await MeshoptDecoder.ready;
  const high = new Float32Array(plan.cells ** 2).fill(NONE);
  const low = new Float32Array(plan.cells ** 2).fill(NONE);
  const verge = new Uint8Array(plan.cells ** 2);

  const put = (cell: number, y: number) => {
    if (y > high[cell]) high[cell] = y;

    if (low[cell] === NONE || y < low[cell]) low[cell] = y;
  };

  const lay = (geometry: BufferGeometry, layer: Layer) => {
    const laid = seen
      ? (cell: number, y: number) => {
          put(cell, y);
          seen(layer, cell, y);
        }
      : put;

    const p = geometry.getAttribute("position");
    const part = geometry.getAttribute("part");
    const order = geometry.index?.array;
    const { start, count } = geometry.drawRange;
    const end = Math.min(start + count, order?.length ?? p.count);

    for (let i = start; i < end; i += 3) {
      const [a, b, c] = order
        ? [order[i], order[i + 1], order[i + 2]]
        : [i, i + 1, i + 2];

      // Seal only: not parapets, piers or skirts.
      if (part && part.getX(a) > 0.5) continue;

      // Nor a street deck's underside. (Highways are wound the other way.)
      if (!part) {
        const [ax, az] = [p.getX(a), p.getZ(a)];

        const up =
          (p.getX(b) - ax) * (p.getZ(c) - az) -
          (p.getZ(b) - az) * (p.getX(c) - ax);

        if (up >= -1e-6) continue;
      }

      plan.triangle(p.array, a, b, c, laid);
    }
  };

  /** Where a highway's seal is past its lanes. */
  const beside = (geometry: BufferGeometry) => {
    const part = geometry.getAttribute("part");
    const mark = geometry.getAttribute("mark");
    // How far in from the edge of the lanes, in place of the height.
    const p = Float32Array.from(geometry.getAttribute("position").array);

    for (let i = 0; i < mark.count; i++) {
      const across = mark.getX(i);
      // Past the centre line there are the other way's lanes.
      const far = mark.getW(i) === TWO_WAY ? across : mark.getZ(i) - across;
      const near = mark.getW(i) === FROM_CENTRE ? far : across;
      p[i * 3 + 1] = Math.min(near, far);
    }

    for (let i = 0; i < part.count; i += 3)
      if (part.getX(i) < 0.5)
        plan.triangle(p, i, i + 1, i + 2, (cell, inward) => {
          verge[cell] = Number(inward < 0);
        });
  };

  const x0 = Math.round(plan.minX / SQUARE);
  const z0 = Math.round(plan.minZ / SQUARE);

  // A street's strip can reach a little past its own square.
  for (let x = x0 - 1; x <= x0 + 1; x++)
    for (let z = z0 - 1; z <= z0 + 1; z++) {
      const file = streets + "prepared/" + x + "_" + z + ".bin";

      if (!existsSync(file)) continue;
      const { geometry, metadata } = pack<StreetData>(file);
      const road = geometry("road");
      road.setDrawRange(0, metadata.nearCount);
      lay(road, "street");

      if (!metadata.seal) continue;
      const seal = geometry("seal");
      // Its traffic islands come after the road.
      seal.setDrawRange(0, 3 * metadata.sealFaces!);
      lay(seal, "seal");
    }

  for (const { key, bounds, ground, decks } of highways) {
    const [[minX, , minZ], [maxX, , maxZ]] = bounds;

    if (!touches([minX, minZ, maxX, maxZ], plan)) continue;
    const { geometry } = pack(streets + "highways/" + key + ".bin");

    for (const name of [ground && "ground", decks && "decks"]) {
      if (!name) continue;
      lay(geometry(name), "highway");
      beside(geometry(name));
    }
  }

  return { high, low, verge };
}

const line = new RailNetwork(
  json("public/rail/network.json"),
  new TileIndex(json("public/terrain/manifest.json"))
);

/** Lays the railway over the roads in a square, at its rails, less tunnels. */
export function railway(
  plan: Plan,
  { high, low }: Pick<Roads, "high" | "low">
) {
  for (const { flags, points } of line.ways) {
    if (flags & line.flags.tunnel) continue;

    for (let i = 1; i < points.length; i++) {
      const [ax, ay, az] = line.point(points[i - 1]);
      const [bx, by, bz] = line.point(points[i]);

      if (!touches([ax, az, ax, az], plan, REACH)) continue;
      const scale = DECK_HALF / (Math.hypot(bx - ax, bz - az) || 1);
      const [u, v] = [-(bz - az) * scale, (bx - ax) * scale];

      const strip = [
        [ax - u, ay + RAIL_TOP, az - v],
        [ax + u, ay + RAIL_TOP, az + v],
        [bx + u, by + RAIL_TOP, bz + v],
        [bx - u, by + RAIL_TOP, bz - v],
      ].flat();

      for (const [b, c] of [
        [1, 2],
        [2, 3],
      ])
        plan.triangle(strip, 0, b, c, (cell, y) => {
          if (y > high[cell]) high[cell] = y;

          if (low[cell] === NONE || y < low[cell]) low[cell] = y;
        });
    }
  }
}

/** Whichever of the roads over a cell is nearer to `y`; NONE off them. */
export function nearest(
  { high, low }: Pick<Roads, "high" | "low">,
  cell: number,
  y: number
) {
  return Math.abs(high[cell] - y) < Math.abs(low[cell] - y)
    ? high[cell]
    : low[cell];
}

/** Squares with a building or a road, west to east then north to south. */
export function squares(): [number, number][] {
  const found = new Map<string, [number, number]>();
  const add = (x: number, z: number) => found.set(x + "_" + z, [x, z]);

  for (const [, , minX, minZ, maxX, maxZ] of finest.tiles)
    for (let x = Math.floor(minX / SQUARE); x <= maxX / SQUARE; x++)
      for (let z = Math.floor(minZ / SQUARE); z <= maxZ / SQUARE; z++)
        add(x, z);

  for (const [x, z] of json(streets + "manifest.json").tiles) add(x, z);

  for (const { bounds } of highways)
    for (
      let x = Math.floor(bounds[0][0] / SQUARE);
      x <= bounds[1][0] / SQUARE;
      x++
    )
      for (
        let z = Math.floor(bounds[0][2] / SQUARE);
        z <= bounds[1][2] / SQUARE;
        z++
      )
        add(x, z);

  return [...found.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

/** The council's kerbs and footpaths come in pages this size, m. */
const EDGE_PAGE = 256;

/** A length of surveyed kerb: its middle and the way out from the road. */
export interface Kerb {
  x: number;
  z: number;
  out: [x: number, z: number];
}

/**
 * How high the surveyed footpaths are over a square, as drawn, m, NONE off
 * them, and the kerbs they're behind. The profile's the one edgeShader puts
 * together (../../src/components/scene/traffic/edgeProfile.ts).
 */
export function footpaths(plan: Plan) {
  const top = new Float32Array(plan.cells ** 2).fill(NONE);
  const kerbs: Kerb[] = [];

  const put = (cell: number, y: number) => {
    if (y > top[cell]) top[cell] = y;
  };

  const first = (v: number) => Math.floor(v / EDGE_PAGE);

  for (let i = first(plan.minX); i <= first(plan.minX + plan.side); i++)
    for (let j = first(plan.minZ); j <= first(plan.minZ + plan.side); j++) {
      const file = `public/roads/wellington/edges/${i}_${j}.bin`;

      if (!existsSync(file)) continue;
      const bytes = new Uint8Array(gunzipSync(readFileSync(file)));
      const { profile } = edgePage(bytes.buffer, i, j, new Box3());

      const read = (name: string, k: number, end: string) => {
        const values = profile.getAttribute(name + end);

        return [0, 1, 2, 3].map((c) => values.getComponent(k, c));
      };

      for (let k = 0; k < profile.instanceCount; k++) {
        const reach = read("edgeInfo", k, "");

        const ends = ["A", "B"].map((end, e) => {
          const [x, y, z, rise] = read("edgeOrigin", k, end);
          const [dx, dz, start, back] = read("edgeDirection", k, end);
          const [inner, foot, toe] = read("edgeHeights", k, end);

          const profile = [
            [0.018, rise],
            [Math.min(0.2, start), rise],
            [start, inner],
            [back, foot],
            [reach[e], toe],
          ].map(([out, up]) => [x + dx * out, y + up, z + dz * out]);

          return { x, z, out: [dx, dz], profile };
        });

        const [a, b] = ends;
        kerbs.push({
          x: (a.x + b.x) / 2,
          z: (a.z + b.z) / 2,
          out: [a.out[0] + b.out[0], a.out[1] + b.out[1]],
        });

        for (let s = 1; s < a.profile.length; s++) {
          const corners = [
            a.profile[s - 1],
            a.profile[s],
            b.profile[s - 1],
            b.profile[s],
          ].flat();

          plan.triangle(corners, 0, 1, 2, put);
          plan.triangle(corners, 2, 1, 3, put);
        }
      }
    }

  return { top, kerbs };
}
