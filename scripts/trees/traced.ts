// Trees known better than the lidar has them: each one's place, ground, size,
// kind and shape, by hand (traced.json). Where one stands, the survey's own trees
// go, and the page packer (pack.ts) puts it in their place.
//
// Oriental Parade's Norfolk Island pines, from Freyberg Beach to the last of
// the oval planters: trunks and crowns off LINZ's 2025 aerial photographs, and
// heights the top of the 1 m lidar surface over each. The survey's are up to
// 9 m short, since a smoothed canopy loses a spire. Guesses: the heights of
// two planted since the lidar, off their shadows (1750132 and 1750204 east);
// three pines by their place in the row, the thin one at 1750243 and the
// last two, in planters; and two rounder trees in it, a broadleaf each by its
// shape.
//
// The rest of the city's are a file to a suburb, in
// ../cities/wellington/suburbs: trees.json has the ones to put in, and gone.json
// the survey's to take out. found.ts wrote them, off the photos. planted.json has
// the ones in the parks' own plans, which are surer.
import { readFileSync } from "node:fs";
import {
  TREE_BYTES,
  type TreeEncoding,
  type TreeTile,
} from "../../src/components/scene/trees/manifest";
import { speciesOf } from "../../src/components/scene/trees/speciesOf";
import { WATERFRONT_ORIGIN } from "../../src/components/scene/port/wharfPlan";
import { SQUARE_PLANS } from "../cities/wellington/squares/plans";
import {
  type Court,
  kept,
  plansIn,
  SUBURBS,
} from "../cities/wellington/suburbs/plans";
import { SPECIES } from "../../src/components/scene/trees/species";

/**
 * They're the last of this band: all drawn out to 10 km, where a survey tree
 * of a kind this easily missed from a row could be gone at 3.
 */
export const TRACED_BAND = 1;

/** A survey tree within this share of a traced one's crown is that tree. */
const OWN = 0.8;
const OWN_LEAST = 2.5;

export interface TracedTree {
  /** World metres. */
  x: number;
  z: number;
  /** Metres, unscaled. */
  ground: number;
  height: number;
  radius: number;
  kind: number;
  /** Which of its kind's shapes, if it matters. */
  variant?: number;
}

export type Row = [
  east: number,
  north: number,
  ground: number,
  height: number,
  radius: number,
  kind: string,
  variant?: number,
];

/** Where trees have been cleared since the survey: every trunk within so far. */
export type Gone = [east: number, north: number, radius: number];

/** The sports that are on grass, and where a goal's all there is. */
const ON_GRASS = new Set(["football", "rugby", "league", "cricket", "croquet"]);

/** One sort of file for every suburb that has it, in order of their names. */
function bySuburb<T>(file: string): T[] {
  return SUBURBS.toSorted()
    .map((id) => kept<T>(id, file))
    .filter((own) => own !== null);
}

/** The parks' plans', from ../cities/wellington/suburbs/settle.ts. */
const plannedTrees = () =>
  bySuburb<{ trees: Row[]; gone: Gone[] }>("planted.json");

/** How near a tree found in the photos is the one in a plan: in its crown. */
const same = (radius: number) => Math.max(radius, OWN_LEAST);

/** The trees in the suburbs the survey hasn't got, in NZTM. */
export function suburbTrees(): Row[] {
  const plans = plannedTrees();
  const planted = plans.flatMap(({ trees }) => trees);

  const sure: Gone[] = [
    ...planted.map(([e, n, , , radius]): Gone => [e, n, same(radius)]),
    ...plans.flatMap(({ gone }) => gone),
  ];

  const found = bySuburb<Row[]>("trees.json")
    .flat()
    .filter(
      ([e, n]) => !sure.some(([x, y, r]) => Math.hypot(x - e, y - n) < r)
    );

  return [...found, ...planted];
}

/** And the ones it has that aren't there now, in metres from `origin`. */
export const goneTrees = ([east, north]: [number, number]) =>
  [
    ...bySuburb<Gone[]>("gone.json").flat(),
    ...plannedTrees().flatMap(({ gone }) => gone),
  ].map(([e, n, radius]) => ({ x: e - east, z: north - n, radius }));

/** How far in from a court's edge nothing grows, m: a hedge can be on it. */
const EDGE = 1;

/** Somewhere that's clear of trees: round, or a court, which is oblong. */
export interface Clear {
  x: number;
  z: number;
  radius: number;
  court?: { cos: number; sin: number; long: number; wide: number };
}

const clears = ({ x, z, radius, court }: Clear, px: number, pz: number) => {
  const [dx, dz] = [px - x, pz - z];

  return (
    Math.hypot(dx, dz) < radius &&
    (!court ||
      (Math.abs(dx * court.cos - dz * court.sin) < court.long &&
        Math.abs(dx * court.sin + dz * court.cos) < court.wide))
  );
};

/** The suburbs' hard courts, in metres from `origin`. What the lidar saw on one
 * is its nets and lights, or a tree that hangs over it. */
export function clearCourts([east, north]: [number, number]): Clear[] {
  const [e0, n0] = WATERFRONT_ORIGIN;

  return SUBURBS.flatMap((suburb) => [
    ...(kept<Court[]>(suburb, "courts.json") ?? []),
    ...plansIn(suburb).flatMap(([, { courts = [] }]) => courts),
  ]).flatMap(({ kind, at: [e, n], size, turn = 0, grass }): Clear[] => {
    if (!size || grass || ON_GRASS.has(kind)) return [];
    const radians = (turn * Math.PI) / 180;
    const [long, wide] = [size[0] / 2 - EDGE, size[1] / 2 - EDGE];

    return [
      {
        x: e0 + e - east,
        z: north - n0 - n,
        radius: Math.hypot(long, wide),
        court: {
          cos: Math.cos(radians),
          sin: Math.sin(radians),
          long,
          wide,
        },
      },
    ];
  });
}

export const isClear = (places: readonly Clear[]) => (x: number, z: number) =>
  places.some((own) => clears(own, x, z));

/** What's been traced by hand, or mapped: the centre's. In NZTM. */
export function centreTrees(): Row[] {
  const rows: Record<string, Row[]> = JSON.parse(
    readFileSync("scripts/trees/traced.json", "utf8")
  );

  const [e0, n0] = WATERFRONT_ORIGIN;

  const planted = SQUARE_PLANS.flatMap(([, { trees = [] }]) =>
    trees.map(([e, n, ...rest]): Row => [e0 + e, n0 + n, ...rest])
  );

  // The street trees that are mapped and not surveyed
  // (scripts/cities/wellington/street/settle.ts).
  const street: Row[] = JSON.parse(
    readFileSync("scripts/trees/street.json", "utf8")
  );

  return [...Object.values(rows).flat(), ...planted, ...street];
}

/** Every traced tree, in the world whose corner's at `origin`. */
export function tracedTrees(
  [east, north]: [number, number],
  rows = [...centreTrees(), ...suburbTrees()]
): TracedTree[] {
  return rows.map(([e, n, ground, height, radius, name, variant]) => {
    const kind = SPECIES.findIndex((species) => species.name === name);

    if (kind < 0) throw Error("No kind of tree called " + name);

    return {
      x: e - east,
      z: north - n,
      ground,
      height,
      radius,
      kind,
      variant,
    };
  });
}

export const inTile = ({ x, z }: Pick<TracedTree, "x" | "z">, tile: TreeTile) =>
  x >= tile.minX &&
  x < tile.minX + tile.size &&
  z >= tile.minZ &&
  z < tile.minZ + tile.size;

/** The survey's trees a tile loses to traced ones, by their places in it. */
export function replacedBy(
  trees: TracedTree[],
  data: Uint16Array,
  tile: TreeTile
) {
  const found: number[] = [];

  for (let i = 0; i < data.length; i += TREE_BYTES / 2) {
    const x = tile.minX + (data[i] * tile.size) / 65535;
    const z = tile.minZ + (data[i + 1] * tile.size) / 65535;

    if (
      trees.some(
        (tree) =>
          Math.hypot(tree.x - x, tree.z - z) <
          Math.max(tree.radius * OWN, OWN_LEAST)
      )
    )
      found.push(i / (TREE_BYTES / 2));
  }

  return found;
}

/** The survey's trees in a tile that have gone, off where each is drawn. */
export function goneFrom(
  places: readonly Clear[],
  data: Uint16Array,
  tile: TreeTile
) {
  const gone = isClear(places);
  const found: number[] = [];

  for (let i = 0; i < data.length; i += TREE_BYTES / 2) {
    const x = tile.minX + (data[i] * tile.size) / 65535;
    const z = tile.minZ + (data[i + 1] * tile.size) / 65535;

    if (gone(x, z)) found.push(i / (TREE_BYTES / 2));
  }

  return found;
}

/** A traced tree's record in its tile. */
export function tracedRecord(
  { x, z, ground, height, radius, kind, variant }: TracedTree,
  tile: TreeTile,
  encoding: TreeEncoding
) {
  const bits = encoding.kindBits ?? 0;
  const place = (at: number) => Math.round((at / tile.size) * 65535);
  const zq = place(z - tile.minZ);
  let xq = place(x - tile.minX);

  // A tree's shape comes from its place, so one that should have a certain
  // shape is moved on a step or two, 2 cm each, to where it has it.
  const shape = (at: number) => speciesOf(at, zq, height, radius, kind).variant;

  while (variant !== undefined && xq < 65535 && shape(xq) !== variant) xq++;

  const up = Math.max(
    Math.floor((ground + encoding.ground.offset) * encoding.ground.scale),
    0
  );

  return [
    xq,
    zq,
    (kind << (16 - bits)) | up,
    (Math.round(height / encoding.heightStep) << 8) |
      Math.round(radius / encoding.radiusStep),
  ];
}
