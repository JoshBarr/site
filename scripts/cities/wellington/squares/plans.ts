import { readdirSync, readFileSync } from "node:fs";
import {
  type Plan,
  WATERFRONT_ORIGIN,
} from "../../../../src/components/scene/port/wharfPlan";

// The central city's squares and pocket parks, one plan each in plans/. They're
// traced off the council's aerial photo of 2025, in metres east and north of
// the waterfront's origin. Everything that has to know about a square reads the
// same plan: its painted ground (paving.ts), the map the terrain is toned by,
// where no grass or scrub comes up, which mapped fences and street furniture
// its own model stands in for, and its trees.

/** One kind of ground, over whatever's listed before it. */
export interface Area {
  name: string;
  /** A grey, as #rrggbb. */
  tone: string;
  ring: Plan[];
  /** Laid in squares: how big, m, and turned how far from east, degrees. */
  slabs?: [size: number, turn: number];
  /** Joints or drains straight across: how far apart, m, and which way. */
  bands?: [gap: number, turn: number];
  /** Grass: the terrain's own, so nothing's painted here. */
  lawn?: boolean;
}

/** A painted line, or a band of other paving. */
export interface Line {
  tone: string;
  /** Metres. */
  wide: number;
  path: Plan[];
  closed?: boolean;
}

export type PlantedTree = [
  east: number,
  north: number,
  /** Drawn ground before it's exaggerated, m. */
  ground: number,
  height: number,
  radius: number,
  /** As in src/components/scene/trees/species.ts. */
  kind: string,
  variant?: number,
];

export interface Bed {
  kind: "rose" | "perennial";
  /** How high it's grown, m. */
  tall: number;
  ring: Plan[];
}

export interface SquarePlan {
  name: string;
  /** All of it: nothing general is put in here. */
  outline: Plan[];
  /** Pixels a metre on its painted sheet. */
  fine: number;
  areas: Area[];
  lines?: Line[];
  /** In place of the survey's trees where they are. */
  trees?: PlantedTree[];
  /** Planted by the gardens layer, in rows a metre apart
   * (scripts/gardens/build_gardens.py). */
  beds?: Bed[];
}

const ROOT = "scripts/cities/wellington/squares/plans/";

/** Each square's plan by its file's name, in order of it. */
export const SQUARE_PLANS: [id: string, plan: SquarePlan][] = readdirSync(ROOT)
  .filter((file) => file.endsWith(".json"))
  .toSorted()
  .map((file) => [
    file.slice(0, -".json".length),
    JSON.parse(readFileSync(ROOT + file, "utf8")),
  ]);

const [east, north] = WATERFRONT_ORIGIN;

/** Where the squares are, in NZTM. */
export const SQUARE_OUTLINES = SQUARE_PLANS.map(([, { outline }]) =>
  outline.map(([e, n]): Plan => [east + e, north + n])
);
