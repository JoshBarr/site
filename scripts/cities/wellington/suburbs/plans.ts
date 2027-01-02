import { existsSync, readdirSync, readFileSync } from "node:fs";
import {
  type Plan,
  WATERFRONT_ORIGIN,
} from "../../../../src/components/scene/port/wharfPlan";
import type { Area, Line } from "../squares/plans";
import type { FurnitureKind } from "../street/furniture";
import { within } from "../street/within";
import list from "./suburbs.json";
import type { Suburb } from "./where";

// The suburbs' parks, playgrounds and squares, one plan each in
// <suburb>/plans/. They're traced off the council's aerial photo of 2025, in
// metres east and north of the waterfront's origin. Where there's no plan it's
// what OpenStreetMap has (collect.py, ground.py), and a plan goes over that, or
// takes its place.

export const HERE = "scripts/cities/wellington/suburbs/";

/** As courts.py has their lines. */
export type CourtKind =
  | "tennis"
  | "netball"
  | "basketball"
  | "halfcourt"
  | "futsal"
  | "volleyball"
  | "foursquare"
  | "hockey"
  | "football"
  | "rugby"
  | "league"
  | "cricket"
  | "bowls"
  | "croquet"
  | "nets";

export interface Court {
  kind: CourtKind;
  /** Its middle. */
  at: Plan;
  /** How far its length is turned from east, anticlockwise, in degrees. */
  turn?: number;
  /** All it's laid on, its length first, m. Its lines are brought in to fit. */
  size?: [long: number, wide: number];
  tone?: string;
  /** On grass, and so nothing's laid. */
  grass?: boolean;
  /** No lines are painted. */
  plain?: boolean;
  /** Nothing's laid: it's on ground that's listed in `areas`. */
  bare?: boolean;
  /** Nothing stands on it: no net, hoops or goals. */
  empty?: boolean;
}

export type Thing = [
  kind: FurnitureKind,
  east: number,
  north: number,
  /** The bearing it faces. */
  facing: number,
  /** In its own unit: metres, seats or decks. See ../street/park.ts. */
  size?: number,
];

export interface Fence {
  /** As scripts/details/build_fences.mjs has them. */
  kind: "paling" | "wire" | "chain" | "railing" | "wall" | "hedge";
  /** Metres. */
  tall: number;
  path: Plan[];
}

/** A flight of steps, up or down its path. */
export interface Steps {
  path: Plan[];
  wide?: number;
  /** How many there are, where they can be counted. */
  count?: number;
  rails?: boolean;
}

/** A slide on a bank, or a long one. Those that go with a playground's tower, or
 * stand on their own on the level, are things. */
export interface Slide {
  /** From its top to its foot. */
  path: Plan[];
  tube?: boolean;
  /** Metres, if it's wider than the usual. A tube's as wide as they all are. */
  wide?: number;
  tone?: string;
}

/** The same thing over and over along a line: bollards round a field. */
export interface Row {
  kind: FurnitureKind;
  /** Metres. */
  gap: number;
  path: Plan[];
  facing?: number;
  size?: number;
}

export interface ParkPlan {
  name: string;
  outline: Plan[];
  /** All of it's in the plan: nothing that's mapped inside the outline is drawn
   * but its fences. */
  whole?: boolean;
  /** Where mapped courts, stairs and things aren't there, or are in the plan:
   * all of them within so many metres. */
  drop?: [east: number, north: number, radius: number][];
  /** Each kind of ground, over whatever's listed before it. Grass isn't one:
   * it's what's there, and `lawn` is where it shows through. */
  areas: Pick<Area, "name" | "tone" | "ring" | "lawn">[];
  lines?: Line[];
  courts?: Court[];
  things?: Thing[];
  rows?: Row[];
  slides?: Slide[];
  fences?: Fence[];
  /** Rings round where the fences that are mapped, or that the photos seem to
   * show, aren't there, or are in the plan. */
  unfenced?: Plan[][];
  steps?: Steps[];
  /** The ones the survey hasn't got: how high, and how far the crown goes out
   * from the trunk, m. The kinds are in src/components/scene/trees/species.ts. */
  trees?: [
    east: number,
    north: number,
    height: number,
    radius: number,
    kind: string,
  ][];
  /** And where it has some that aren't there. */
  gone?: [east: number, north: number, radius: number][];
  /** Rings that nothing grows in, whatever it has: a switchyard's steel looks
   * like trees from the air. */
  bare?: Plan[][];
  /** Its ground goes over the street's seal, and isn't cut back to it. */
  over?: boolean;
}

// SAFETY: they're the list's own keys.
export const SUBURBS = Object.keys(list.suburbs) as Suburb[];

/** What's in a suburb's own folder, or nothing. */
export function kept<T>(suburb: Suburb, file: string): T | null {
  const path = HERE + suburb + "/" + file;

  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
}

/** A suburb's plans by their files' names, in order of them. */
export function plansIn(suburb: Suburb): [id: string, plan: ParkPlan][] {
  const folder = HERE + suburb + "/plans/";

  if (!existsSync(folder)) return [];

  return readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .toSorted()
    .map((file) => [
      file.slice(0, -".json".length),
      JSON.parse(readFileSync(folder + file, "utf8")),
    ]);
}

/** Whether what's mapped somewhere gives way to some plans. */
export const replaces = (plans: readonly ParkPlan[]) => (spot: Plan) =>
  plans.some(
    ({ whole, outline, drop = [] }) =>
      (whole && within(spot, outline)) ||
      drop.some(([e, n, r]) => Math.hypot(e - spot[0], n - spot[1]) < r)
  );

const [east, north] = WATERFRONT_ORIGIN;

/** The fences in every plan, in NZTM, for scripts/details/build_fences.mjs. */
export const plannedFences = () =>
  SUBURBS.flatMap((suburb) =>
    plansIn(suburb).flatMap(([, { fences = [] }]) =>
      fences.map(({ kind, tall, path }) => ({
        kind,
        height: tall,
        outline: path.map(([e, n]): Plan => [east + e, north + n]),
      }))
    )
  );

/** Where the mapped ones give way to a plan, in NZTM, for the same. */
export const unfenced = () =>
  SUBURBS.flatMap((suburb) =>
    plansIn(suburb).flatMap(([, { unfenced = [] }]) =>
      unfenced.map((ring) => ring.map(([e, n]): Plan => [east + e, north + n]))
    )
  );

/** Where nothing grows, in NZTM, for what's planted (scripts/trees). */
export const bareGrounds = () =>
  SUBURBS.flatMap((suburb) =>
    plansIn(suburb).flatMap(([, { bare = [] }]) =>
      bare.map((ring) => ring.map(([e, n]): Plan => [east + e, north + n]))
    )
  );

/** Every plan's outline, in NZTM, for the fences. */
export const plannedGrounds = () =>
  SUBURBS.flatMap((suburb) =>
    plansIn(suburb).map(([, { outline }]) =>
      outline.map(([e, n]): Plan => [east + e, north + n])
    )
  );

/** Places every `gap` along a line, from its start. */
export function along(path: readonly Plan[], gap: number) {
  const places: { at: Plan; ahead: Plan }[] = [];
  let over = 0;

  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1];
    const [e, n] = [path[i][0] - a, path[i][1] - b];
    const long = Math.hypot(e, n);

    if (long < 0.01) continue;

    for (; over <= long + 0.01; over += gap)
      places.push({
        at: [a + (e / long) * over, b + (n / long) * over],
        ahead: [e / long, n / long],
      });
    over -= long;
  }

  return places;
}
