import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Box3, type BufferGeometry, Vector3 } from "three/webgpu";
import type {
  Bounds,
  Point,
} from "../../../src/components/scene/assets/packed";
import { decodeTile } from "../../../src/components/scene/buildings/decode";
import type { BuildingsManifest } from "../../../src/components/scene/buildings/manifest";
import {
  type Count,
  FINEST,
  type ModelEntry,
  type ModelPart,
  type ModelsManifest,
  PANES,
  ROOMS,
  SHELL,
} from "../../../src/components/scene/buildings/models";
import {
  nztmToWorld,
  type TileIndex,
} from "../../../src/components/scene/terrain/manifest";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import { encodePack } from "../../models/pack";
import type { Nearby } from "../../models/panes";
import {
  kept,
  makeSteps,
  type Model,
  type Pieces,
  sourceOf,
} from "../../models/steps";
import { CIVIC } from "./civic";
import { publicGlass } from "./civic/glass";
import { MONUMENTS } from "./monuments";
import type { Site } from "./sites";
import { UMBRELLAS } from "./umbrellas";

// The buildings, monuments and umbrellas modelled by hand, put in the city's
// tiles: at each level, those that stand in each, in place of what the tile
// leaves out for them (../../buildings/modelled.mjs).

/** How far off a building's seen that the city's tiles leave out, m a pixel. */
const WHOLE_LIMIT = 40;

/** And what's added to one of the city's, or stands about it. */
const PART_LIMIT = 5;

/** An umbrella's two or three pixels wide by then. */
const UMBRELLA_LIMIT = 1;

/** From afar. */
const COARSEST = 5;

/** Of the city, what's this near a model is what it's part of, m. */
const BESIDE = 1;

/** What's in the files, for when that changes and the models don't. */
const FORMAT = 4;

interface Placed extends Model {
  id: string;
  /** In the scene's metres. */
  at: Point;
  /** Only in the finest tiles, whose walls have holes for it. */
  finest?: boolean;
}

function everything(index: TileIndex) {
  const place = ([e, n, h]: Site): Point => {
    const [x, z] = nztmToWorld(index.manifest, e, n);

    return [x, h * VERTICAL_SCALE, z];
  };

  const own = new Set(
    CIVIC.flatMap(({ osm, instead }) => (instead ? [osm] : []))
  );

  return [
    ...CIVIC.map(({ id, site, create, instead }): Placed => ({
      ...create(),
      id,
      at: place([...site]),
      limit: instead === "building" ? WHOLE_LIMIT : PART_LIMIT,
    })),
    ...MONUMENTS.map(({ id, site, create, far }): Placed => ({
      ...create(),
      id,
      at: place([...site]),
      limit: far ? WHOLE_LIMIT : PART_LIMIT,
    })),
    ...UMBRELLAS.map(({ id, site, create }): Placed => ({
      ...create(),
      id,
      at: place([...site]),
      limit: UMBRELLA_LIMIT,
    })),
    // Glass walls elsewhere.
    ...publicGlass(index.manifest.origin, own).map((made): Placed => ({
      ...made,
      limit: PART_LIMIT,
      finest: true,
    })),
  ].map((model) => ({
    ...model,
    glass: model.glass?.getAttribute("position").count
      ? model.glass
      : undefined,
  }));
}

/** Where all of a model's corners are, in the scene. */
function boxOf({ solid, glass, at, id }: Placed) {
  const box = new Box3();

  for (const shape of [solid, glass])
    if (shape) {
      shape.computeBoundingBox();
      box.union(shape.boundingBox!);
    }

  // One bad number in a shape would put all of it in a tile that never loads.
  if (!Number.isFinite(box.getSize(new Vector3()).length()))
    throw Error("Missing or bad coordinates in " + id);

  return box.translate(new Vector3(...at));
}

/** The city's own triangles by a model, as its closest tiles have them. */
function besides() {
  const root = "public/buildings-baked/";
  let manifest: BuildingsManifest | undefined;
  const decoded = new Map<string, Promise<Float32Array>>();

  async function read(key: string, row: number[]) {
    const file = brotliDecompressSync(readFileSync(root + key + ".bin"));
    const [, , minX, minZ, maxX, maxZ] = row;

    const { data } = await decodeTile(new Uint8Array(file).buffer, {
      minX,
      minZ,
      maxX,
      maxZ,
      encoding: manifest!.encoding,
    });

    if (!data) return new Float32Array(0);
    const corners = new Float32Array(3 * data.index.length);

    data.index.forEach((c, i) => {
      for (let k = 0; k < 3; k++) corners[3 * i + k] = data.position[3 * c + k];
    });

    return corners;
  }

  return async (box: Box3, at: Point) => {
    manifest ??= JSON.parse(readFileSync(root + "manifest.json", "utf8"));
    const reach = box.clone().expandByScalar(BESIDE);
    const found: number[] = [];

    for (const row of manifest!.levels.find(({ level }) => level === FINEST)!
      .tiles) {
      const [x, y, minX, minZ, maxX, maxZ] = row;

      if (
        minX > reach.max.x ||
        maxX < reach.min.x ||
        minZ > reach.max.z ||
        maxZ < reach.min.z
      )
        continue;
      const key = FINEST + "/" + x + "/" + y;

      if (!decoded.has(key)) {
        decoded.set(key, read(key, row));

        // They're asked for in no order, and some are 20 MB.
        if (decoded.size > 24) decoded.delete(decoded.keys().next().value!);
      }

      const corners = await decoded.get(key)!;

      for (let i = 0; i < corners.length; i += 9) {
        let near = true;

        for (let k = 0; near && k < 3; k++) {
          const [a, b, c] = [
            corners[i + k],
            corners[i + k + 3],
            corners[i + k + 6],
          ];

          near =
            Math.min(a, b, c) <= reach.max.getComponent(k) &&
            Math.max(a, b, c) >= reach.min.getComponent(k);
        }

        if (near)
          for (let j = 0; j < 9; j++) found.push(corners[i + j] - at[j % 3]);
      }
    }

    return Float32Array.from(found);
  };
}

/** Some models' triangles, about a place, and how each looks. */
function nearbyAt([x, y, z]: Point, models: Placed[]): Nearby | undefined {
  if (!models.length) return;
  const corners: number[] = [];
  const looks: number[] = [];

  for (const { solid, at } of models) {
    const [position, color, glow] = ["position", "color", "glow"].map((name) =>
      solid.getAttribute(name)
    );

    for (let i = 0; i < position.count; i++) {
      corners.push(
        position.getX(i) + at[0] - x,
        position.getY(i) + at[1] - y,
        position.getZ(i) + at[2] - z
      );

      if (i % 3 === 0) looks.push(color.getX(i), glow.getX(i));
    }
  }

  return {
    corners: Float32Array.from(corners),
    looks: Float32Array.from(looks),
  };
}

const NONE: Count = [0, 0];

const countOf = (shape?: BufferGeometry): Count =>
  shape ? [shape.index!.count, shape.getAttribute("position").count] : NONE;

/** Shapes one after another, each moved to its place. */
function joined(shapes: [BufferGeometry | undefined, Point][]) {
  const own = shapes.flatMap(([shape, at]) => {
    if (!shape) return [];
    const moved = shape.clone();
    const { array } = moved.getAttribute("position");

    // To the grid they were on already.
    for (let i = 0; i < array.length; i++)
      array[i] = Math.round((array[i] + at[i % 3]) * 1024) / 1024;

    return [moved];
  });

  return own.length ? mergeGeometries(own) : undefined;
}

const digest = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex").slice(0, 16);

const round = (box: Box3): Bounds => {
  const to = ({ x, y, z }: Vector3, step: (v: number) => number): Point => [
    step(x * 100) / 100,
    step(y * 100) / 100,
    step(z * 100) / 100,
  ];

  return [to(box.min, Math.floor), to(box.max, Math.ceil)];
};

/**
 * What a level's file has of a building. Some have nothing plainer: umbrellas
 * are gone too soon.
 */
const shellAt = (level: number, { near, far, distant }: Pieces) =>
  [near, far, distant].slice(0, FINEST - level + 1).findLast(Boolean);

const panesAt = (level: number, { nearPanes, farPanes }: Pieces) =>
  level === FINEST ? nearPanes : (farPanes ?? nearPanes);

/** So that what's in a tile is all together in those above it. */
function byTile(size: number) {
  const orderOf = ({ box }: { box: Box3 }) => {
    const { x, z } = box.getCenter(new Vector3());
    const cells = [x, z].map((v) => Math.floor(v / size) + 2 ** 10);
    let order = 0;

    for (let bit = 11; bit >= 0; bit--)
      for (const cell of cells) order = 2 * order + ((cell >> bit) & 1);

    return order;
  };

  return (a: { box: Box3 }, b: { box: Box3 }) => orderOf(a) - orderOf(b);
}

/**
 * The tiles' files that have changed since `root` was published, by path from
 * there, and the paths of all there are.
 */
export async function prepareBuildings(index: TileIndex, root: string) {
  const { origin, rootSize } = index.manifest;
  const beside = besides();

  const placed = everything(index).map((model) => ({
    ...model,
    box: boxOf(model),
    source: sourceOf(model),
  }));

  // What's seen through a model's glass can be another's room.
  const models = placed.map((model) => {
    const nearby = model.glass
      ? placed.filter(
          (other) => other !== model && other.box.intersectsBox(model.box)
        )
      : [];

    return {
      ...model,
      nearby,
      source: nearby.length
        ? digest(
            JSON.stringify([
              model.source,
              nearby.map(({ source, at }) => [
                source,
                at.map((v, k) => Math.round((v - model.at[k]) * 1024)),
              ]),
            ])
          )
        : model.source,
    };
  });

  const ids = new Set(models.map(({ id }) => id));

  if (ids.size < models.length) throw Error("Two models by one name");

  const published: ModelsManifest["tiles"] = existsSync(root + "manifest.json")
    ? JSON.parse(readFileSync(root + "manifest.json", "utf8")).tiles
    : {};

  const files = new Map<string, Buffer>();
  const all: string[] = [];
  const tiles: Record<string, ModelEntry> = {};

  models.sort(byTile(rootSize / 2 ** FINEST));

  /** Which each is in its tile, a level up from the one being worked out. */
  let above = new Map<string, number>();

  const jobs = [COARSEST, FINEST - 1, FINEST].flatMap((level) => {
    const size = rootSize / 2 ** level;
    const cell = (v: number) => Math.floor((v + rootSize / 2) / size);

    const here = models.filter(
      ({ limit, finest }) =>
        (level === FINEST || !finest) &&
        (level > COARSEST || limit > UMBRELLA_LIMIT)
    );

    const grouped = Map.groupBy(here, ({ box }) => {
      const { x, z } = box.getCenter(new Vector3());

      return level + "/" + cell(x) + "/" + cell(z);
    });

    const last = above;
    above = new Map(
      [...grouped.values()].flatMap((own) => own.map(({ id }, i) => [id, i]))
    );

    return [...grouped].map(([key, own]) => {
      const [, x, y] = key.split("/").map(Number);

      const corner: Point = [
        x * size - rootSize / 2,
        0,
        y * size - rootSize / 2,
      ];

      const source = digest(
        JSON.stringify([
          FORMAT,
          own.map(({ id, source, at, limit }) => [
            id,
            source,
            at,
            limit,
            last.get(id),
          ]),
        ])
      );

      return { level, key, own, corner, source, above: last };
    });
  });

  const stale = jobs.filter(({ key, source }) => {
    const entry = published[key];

    const names = [
      key + ".bin",
      ...(entry?.closeUp ? [key + ".close.bin"] : []),
    ];

    const same =
      entry?.source === source &&
      names.every((name) => existsSync(root + name));

    if (same) {
      tiles[key] = entry;
      all.push(...names);
    }

    return !same;
  });

  const wanted = new Set(stale.flatMap(({ own }) => own));

  await makeSteps(
    [...wanted].map((model) => ({
      id: model.id,
      source: model.source,
      model,
      around: () => beside(model.box, model.at),
      nearby: () => nearbyAt(model.at, model.nearby),
    }))
  );

  for (const { level, key, own, corner, source, above } of stale) {
    const pieces = await Promise.all(own.map((model) => kept(model.source)));

    const offsets = own.map(({ at: [x, y, z] }): Point => [
      x - corner[0],
      y - corner[1],
      z - corner[2],
    ]);

    const join = (of: (pieces: Pieces) => BufferGeometry | undefined) =>
      joined(pieces.map((each, i) => [of(each), offsets[i]]));

    const bounds = new Box3();

    const parts = own.map(({ id, box, limit }, i): ModelPart => {
      const { open, shell, rooms, panes } = pieces[i];
      const whole = shell || rooms;
      bounds.union(box);

      return {
        bounds: round(box.clone().translate(new Vector3(...corner).negate())),
        limit,
        // Without rooms or panes there's nothing to see into.
        open: rooms && panes ? open : undefined,
        shell: countOf(shellAt(level, pieces[i])),
        panes: countOf(panesAt(level, pieces[i])),
        above: above.get(id),
        whole:
          level === FINEST && whole
            ? {
                shell: countOf(shell),
                rooms: countOf(rooms),
                panes: countOf(panes),
              }
            : undefined,
      };
    });

    const shapes = Object.fromEntries(
      (
        [
          [SHELL, shellAt],
          [PANES, panesAt],
        ] as const
      ).flatMap(([name, of]) => {
        const shape = join((each) => of(level, each));

        return shape ? [[name, shape]] : [];
      })
    );

    const file = encodePack(shapes, parts);
    files.set(key + ".bin", file);
    all.push(key + ".bin");

    const entry: ModelEntry = {
      source,
      hash: digest(file),
      bounds: round(bounds),
      triangles: Object.values<BufferGeometry>(shapes).reduce(
        (sum, { index }) => sum + index!.count / 3,
        0
      ),
    };

    if (parts.some(({ whole }) => whole)) {
      const has = (i: number) => !!parts[i].whole;

      const close = Object.fromEntries(
        (
          [
            [SHELL, "shell"],
            [ROOMS, "rooms"],
            [PANES, "panes"],
          ] as const
        ).flatMap(([name, piece]) => {
          const shape = joined(
            pieces.map((each, i) => [
              has(i) ? each[piece] : undefined,
              offsets[i],
            ])
          );

          return shape ? [[name, shape]] : [];
        })
      );

      const extra = encodePack(close, null);
      files.set(key + ".close.bin", extra);
      all.push(key + ".close.bin");
      entry.closeUp = digest(extra);
    }

    tiles[key] = entry;
  }

  const manifest: ModelsManifest = {
    origin,
    rootSize,
    tiles: Object.fromEntries(
      Object.entries(tiles).sort(([a], [b]) => (a < b ? -1 : 1))
    ),
  };

  files.set("manifest.json", Buffer.from(JSON.stringify(manifest)));

  return { files, all };
}
