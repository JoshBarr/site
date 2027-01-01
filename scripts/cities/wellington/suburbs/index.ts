import { LINES_END } from "../../../../src/components/scene/details/finish";
import type { BufferGeometry } from "three/webgpu";
import type { Point } from "../../../../src/components/scene/assets/modelPack";
import type {
  Detail,
  Finish,
} from "../../../../src/components/scene/details/types";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import type { TileIndex } from "../../../../src/components/scene/terrain/manifest";
import { reducedGround } from "../../../models/lod";
import { clearingsFor, Standing } from "../street";
import { FURNITURE } from "../street/furniture";
import { LARGE } from "../street/park";
import { stairs } from "../street/stairs";
import type { Settled } from "../street/types";
import { onCourt } from "./courts";
import { footbridge, footbridgesIn } from "./footbridges";
import { DrawnGround, laid, packable, readGround } from "./ground";
import { bankSlide } from "./slides";
import {
  along,
  type Court,
  kept,
  type ParkPlan,
  plansIn,
  replaces,
  SUBURBS,
  type Thing,
} from "./plans";
import type { Suburb } from "./where";

// The suburbs' parks: their paths, car parks and courts, what stands in them,
// and the public stairs, a mesh of each sort to a block.

/** Metres a side. */
const BLOCK = 128;

/** How many metres a pixel each sort's drawn up to. */
const LIMITS = {
  // The terrain has its tones from further off (../../../terrain).
  ground: 0.8,
  line: LINES_END,
  stairs: 0.4,
  furniture: 0.14,
  play: 0.35,
};

/** The plainer ground's drawn from here, m a pixel. */
const PLAINER = 0.31;

/** How far off it each is, and how far under it at most, m: the ground it's on
 * is only as far again below (LIFT in ./ground.ts). Close up, it's without what's
 * flat. */
const FLAT = [0.02, 0.03] as const;
const SLACK = [0.06, 0.06] as const;

/** With fewer corners than this, there's nothing in a plainer one. */
const FEW = 1500;

/** Over the ground that's been laid, m. */
const ON = 0.05;

/** What's big stands on the lowest ground this far round it, m. */
const ROUND = { play: 1.2, furniture: 0.25 };

const PAINT: Finish = { type: "paint", roughness: 0.95, doubleSided: true };

type Entry = [
  shape: BufferGeometry,
  item: Detail,
  reduced?: BufferGeometry | undefined,
];

/** What's in a plan that stands on its ground. */
function standing({ courts = [], things = [], rows = [] }: ParkPlan): Thing[] {
  return [
    ...things,
    ...courts.flatMap(onCourt),
    ...rows.flatMap(({ kind, gap, path, facing, size }) =>
      along(path, gap).map(({ at, ahead: [e, n] }): Thing => [
        kind,
        ...at,
        // Across the line, if it isn't said.
        facing ?? (Math.atan2(n, -e) * 180) / Math.PI,
        size,
      ])
    ),
  ];
}

const settledIn = (suburb: Suburb) =>
  kept<Pick<Settled, "things" | "flights">>(suburb, "settled.json") ?? {
    things: [],
    flights: [],
  };

/** Cricket nets are cleared from end to end, and anything else round its middle. */
function clearedBy([kind, e, n, facing, long = 20]: Thing): [
  number,
  number,
  number,
][] {
  if (kind !== "cage") return [[e, n, LARGE.includes(kind) ? 1.8 : 0.9]];
  const way = (facing * Math.PI) / 180;
  const spots = Math.ceil(long / 2);

  return Array.from({ length: spots + 1 }, (_, i) => {
    const along = (i / spots - 0.5) * long;

    return [e + Math.sin(way) * along, n + Math.cos(way) * along, 2.4];
  });
}

/** Where nothing grows for what's standing, as streetClearings. */
export const suburbClearings = () =>
  SUBURBS.flatMap((suburb) => [
    ...clearingsFor(settledIn(suburb)),
    ...plansIn(suburb)
      .flatMap(([, { slides = [] }]) => slides)
      .flatMap(({ path }) => along(path, 1.5))
      .map(({ at: [e, n] }): [number, number, number] => [e, n, 0.9]),
    ...plansIn(suburb)
      .flatMap(([, plan]) => standing(plan))
      .flatMap(clearedBy),
  ]);

/** @public for previews of one on its own. */
export async function suburbDetails(
  suburb: Suburb,
  drawn: DrawnGround,
  [x0, , z0]: Point
) {
  const entries: Entry[] = [];
  const plans = plansIn(suburb).map(([, plan]) => plan);
  const replaced = replaces(plans);

  for (const tile of readGround(suburb)) {
    const id = [suburb, tile.east / 512, tile.north / 512].join("_");

    const [ground, line] = await Promise.all([
      laid(tile, drawn, "ground"),
      laid(tile, drawn, "line"),
    ]);

    const position: Point = [tile.east, 0, -tile.north];
    const item = { position, toggle: "suburbs" };

    if (ground) {
      const plainer =
        ground.index!.count > FEW
          ? packable(reducedGround(ground, ...SLACK).translate(0, 0.04, 0))
          : undefined;

      entries.push([
        packable(plainer ? reducedGround(ground, ...FLAT) : ground),
        {
          ...item,
          id: "laid-" + id,
          name: "suburb ground",
          limit: LIMITS.ground,
          ...(plainer && { fineBelow: PLAINER }),
          finish: { type: "laid" },
        },
        plainer,
      ]);
    }

    if (line)
      entries.push([
        packable(line),
        {
          ...item,
          id: "lines-" + id,
          name: "suburb lines",
          limit: LIMITS.line,
          finish: { type: "laid", line: true },
        },
      ]);
  }

  const blocks = new Map<string, Standing>();

  const block = (
    sort: "stairs" | "furniture" | "play",
    e: number,
    n: number
  ) => {
    const key = [sort, Math.floor(e / BLOCK), Math.floor(n / BLOCK)].join("_");
    let own = blocks.get(key);

    if (!own) blocks.set(key, (own = new Standing()));

    return own;
  };

  const heightAt = async ([e, n]: Plan) =>
    (await drawn.over(x0 + e, z0 - n))(x0 + e, z0 - n);

  const put = async ([kind, e, n, facing, size]: Thing, y: number) => {
    const sort = LARGE.includes(kind) ? "play" : "furniture";
    const own = block(sort, e, n);
    const height = await drawn.over(x0 + e, z0 - n);
    const turn = (facing * Math.PI) / 180;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    own.stand([e, y, -n], facing);

    // As Standing turns it.
    FURNITURE[kind](
      own,
      size ?? 1,
      (x, z) =>
        height(x0 + e + x * cos - z * sin, z0 - n + x * sin + z * cos) + ON - y
    );
  };

  const settled = settledIn(suburb);

  for (const flight of settled.flights) {
    const [e, n] = flight.steps[0];
    stairs(block("stairs", e, n), flight);
  }

  for (const row of footbridgesIn(suburb))
    await footbridge(block("stairs", ...row[2][0]), row, heightAt);

  for (const own of plans.flatMap(({ slides = [] }) => slides)) {
    const b = block("play", ...own.path[0]);
    b.stand([0, 0, 0], 0);
    await bankSlide(b, own, heightAt);
  }

  for (const [kind, e, n, y, facing, size] of settled.things)
    if (!replaced([e, n])) await put([kind, e, n, facing, size], y);

  const courts = (kept<Court[]>(suburb, "courts.json") ?? []).filter(
    ({ at }) => !replaced(at)
  );

  for (const thing of [
    ...plans.flatMap(standing),
    ...courts.flatMap(onCourt),
  ]) {
    const [kind, e, n] = thing;
    const [x, z] = [x0 + e, z0 - n];
    const height = await drawn.over(x, z);
    const r = ROUND[LARGE.includes(kind) ? "play" : "furniture"];

    const lowest = Math.min(
      height(x, z),
      height(x + r, z),
      height(x - r, z),
      height(x, z + r),
      height(x, z - r)
    );

    await put(thing, lowest + ON);
  }

  for (const [key, own] of blocks) {
    // SAFETY: the keys are made just above, from a sort and a place.
    const sort = key.split("_")[0] as keyof typeof LIMITS;
    entries.push([
      own.build(),
      {
        id: ["suburb", suburb, key].join("-"),
        name: "suburb " + sort,
        toggle: "suburbs",
        position: [x0, 0, z0],
        limit: LIMITS[sort],
        finish: PAINT,
      },
    ]);
  }

  return entries;
}

/** All of it, for the details' tiles. */
export async function suburbsDetails(index: TileIndex, origin: Point) {
  const drawn = new DrawnGround(index);
  const entries: Entry[] = [];

  for (const suburb of SUBURBS)
    entries.push(...(await suburbDetails(suburb, drawn, origin)));

  return entries;
}
