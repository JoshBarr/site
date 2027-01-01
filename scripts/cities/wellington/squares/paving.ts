import { createCanvas } from "@napi-rs/canvas";
import type { Point } from "../../../../src/components/scene/assets/modelPack";
import type { TileIndex } from "../../../../src/components/scene/terrain/manifest";
import { type Bounds, drape, groundUnder } from "../drape";
import { chance } from "../monuments/shore";
import { line, pave, trace } from "../waterfront/paving";
import { SQUARE_PLANS, type SquarePlan } from "./plans";

// The squares' paving, each painted on a sheet of its own that lies on the
// ground, as the waterfront's is.

/** The sheet's corners are on the 4 m grid the ground's drawn on. */
const GRID = 4;

function boundsOf({ areas }: SquarePlan): Bounds {
  const places = areas.flatMap(({ ring }) => ring);
  const [e, s] = [places.map((p) => p[0]), places.map((p) => -p[1])];
  const down = (v: number) => Math.floor(v / GRID) * GRID;
  const up = (v: number) => Math.ceil(v / GRID) * GRID;

  return {
    west: down(Math.min(...e)),
    east: up(Math.max(...e)),
    north: down(Math.min(...s)),
    south: up(Math.max(...s)),
  };
}

function draw(plan: SquarePlan, scale: number) {
  const { west, east, north, south } = boundsOf(plan);
  const canvas = createCanvas((east - west) * scale, (south - north) * scale);
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.translate(-west, -north);
  const any = chance(29);

  for (const area of plan.areas) {
    if (!area.lawn) {
      pave(ctx, area, any);
      continue;
    }

    // Cut out of what's under it, to see the ground there.
    ctx.globalCompositeOperation = "destination-out";
    trace(ctx, area.ring);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }

  for (const { tone, wide, path, closed } of plan.lines ?? [])
    line(ctx, closed ? [...path, path[0], path[1]] : path, tone, wide);

  return canvas;
}

/**
 * A square's sheet, its picture and where that's to be saved.
 *
 * @public for previews of one on its own.
 */
export async function squareSheet(
  index: TileIndex,
  origin: Point,
  [id, plan]: (typeof SQUARE_PLANS)[number]
) {
  const bounds = boundsOf(plan);
  const ground = await groundUnder(index, origin, bounds);
  const mask = draw(plan, 0.5);
  const { width, height } = mask;
  const { data } = mask.getContext("2d").getImageData(0, 0, width, height);

  return {
    id: "square-" + id,
    name: plan.name + "'s paving",
    map: "square-" + id + ".png",
    surface: drape(ground, bounds, data),
    image: await draw(plan, plan.fine).encode("png"),
  };
}

export const squarePaving = (index: TileIndex, origin: Point) =>
  Promise.all(
    SQUARE_PLANS.filter(([, { areas }]) => areas.length).map((square) =>
      squareSheet(index, origin, square)
    )
  );
