// @vitest-environment node
import { describe, expect, it } from "vitest";
import { onCourt } from "../../scripts/cities/wellington/suburbs/courts";
import {
  outward,
  readGround,
} from "../../scripts/cities/wellington/suburbs/ground";
import { SUBURB_MODELS } from "../../scripts/cities/wellington/suburbs/models";
import {
  along,
  type ParkPlan,
  plansIn,
  replaces,
  SUBURBS,
} from "../../scripts/cities/wellington/suburbs/plans";
import {
  bankSlide,
  slideBed,
} from "../../scripts/cities/wellington/suburbs/slides";
import { suburbAt } from "../../scripts/cities/wellington/suburbs/where";
import { FURNITURE } from "../../scripts/cities/wellington/street/furniture";
import type { Plan } from "../../src/components/scene/port/wharfPlan";
import { ModelBuilder } from "../../src/components/scene/models/builder";
import { SPECIES } from "../../src/components/scene/trees/species";

const GREY = /^#([0-9a-f]{2})\1\1$/;

/** How far what's in a plan may be past its outline, m. */
const OVER = 6;

const PLANS = SUBURBS.flatMap((suburb) =>
  plansIn(suburb).map(([id, plan]): [string, ParkPlan] => [
    suburb + "/" + id,
    plan,
  ])
);

const flat = (plan: ParkPlan): Plan[] => [
  ...plan.areas.flatMap(({ ring }) => ring),
  ...(plan.lines ?? []).flatMap(({ path }) => path),
  ...(plan.courts ?? []).map(({ at }) => at),
  ...(plan.things ?? []).map(([, e, n]): Plan => [e, n]),
  ...(plan.rows ?? []).flatMap(({ path }) => path),
  ...(plan.steps ?? []).flatMap(({ path }) => path),
  ...(plan.slides ?? []).flatMap(({ path }) => path),
  ...(plan.trees ?? []).map(([e, n]): Plan => [e, n]),
];

function box(ring: readonly Plan[]) {
  const [e, n] = [ring.map((p) => p[0]), ring.map((p) => p[1])];

  return [Math.min(...e), Math.min(...n), Math.max(...e), Math.max(...n)];
}

describe.each(PLANS)("the plan %s", (id, plan) => {
  it("is in greys", () => {
    for (const tone of [
      ...plan.areas.filter(({ lawn }) => !lawn).map((own) => own.tone),
      ...(plan.lines ?? []).map((own) => own.tone),
      ...(plan.courts ?? []).flatMap(({ tone }) => tone ?? []),
      ...(plan.slides ?? []).flatMap(({ tone }) => tone ?? []),
    ])
      expect(tone).toMatch(GREY);
  });

  it("is all numbers, and inside its outline", () => {
    expect(plan.outline.length).toBeGreaterThan(2);
    const [west, south, east, north] = box(plan.outline);

    for (const [e, n] of flat(plan)) {
      expect(e, id).toBeGreaterThan(west - OVER);
      expect(e, id).toBeLessThan(east + OVER);
      expect(n, id).toBeGreaterThan(south - OVER);
      expect(n, id).toBeLessThan(north + OVER);
    }

    for (const { ring } of plan.areas)
      expect(ring.length, id).toBeGreaterThan(2);
  });

  it("only has things there are models of", () => {
    const kinds = [
      ...(plan.things ?? []).map(([kind]) => kind),
      ...(plan.rows ?? []).map(({ kind }) => kind),
      ...(plan.courts ?? []).flatMap(onCourt).map(([kind]) => kind),
    ];

    for (const kind of kinds) expect(FURNITURE, id).toHaveProperty(kind);

    for (const [, , , , kind] of plan.trees ?? [])
      expect(SPECIES.map(({ name }) => name)).toContain(kind);

    for (const { gap } of plan.rows ?? []) expect(gap).toBeGreaterThan(0.3);
  });
});

describe("what stands in parks", () => {
  it.each(Object.entries(FURNITURE))("%s stands on the ground", (_, draw) => {
    const b = new ModelBuilder();
    draw(b, 1);
    const shape = b.build();
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox!;
    expect(Number.isFinite(min.x + max.x + min.y + max.y)).toBe(true);
    expect(min.y).toBeLessThan(0.2);
    expect(max.y).toBeGreaterThan(0.1);
  });

  it.each(["slide", "tower"] as const)("puts a %s's feet on a bank", (kind) => {
    const b = new ModelBuilder();

    // It falls 40 cm in a metre, the way the slide goes.
    FURNITURE[kind](b, 1, (_, z) => z * 0.4);
    const at = b.build().getAttribute("position");
    const feet = new Map<number, number>();

    for (let i = 0; i < at.count; i++) {
      const row = Math.round(at.getZ(i) * 2);
      const over = at.getY(i) - at.getZ(i) * 0.4;
      feet.set(row, Math.min(feet.get(row) ?? Infinity, over));
    }

    // Under nothing by more than a post's own width, and its chute's end is
    // where somebody can get off it.
    expect(Math.min(...feet.values())).toBeGreaterThan(-0.2);
    expect(feet.get(Math.min(...feet.keys()))).toBeLessThan(0.4);
  });

  it("runs a slide down its bank, and up to a deck where there's none", () => {
    const along = Array.from({ length: 11 }, (_, i) => i * 0.7);

    // A dip halfway, which it goes over.
    const bank = along.map(
      (at) => 10 - at * 0.5 - (at > 3 && at < 4 ? 0.5 : 0)
    );

    const bed = slideBed(along, bank);

    for (const [i, h] of bed.entries()) {
      expect(h).toBeGreaterThan(bank[i] + 0.09);

      if (i) expect(h).toBeLessThanOrEqual(bed[i - 1]);
    }

    expect(bed[0]).toBeCloseTo(10.35);
    expect(
      slideBed(
        along,
        along.map(() => 3)
      )[0]
    ).toBeGreaterThan(5.5);
  });

  it("builds a slide from one end of its line to the other", async () => {
    for (const tube of [false, true]) {
      const b = new ModelBuilder();

      const path: Plan[] = [
        [0, 0],
        [4, 3],
        [9, 3],
      ];

      await bankSlide(b, { path, tube }, async ([e]) => 20 - e * 0.5);
      const shape = b.build();
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox!;
      expect(max.x).toBeCloseTo(9, 1);
      expect(min.x).toBeLessThan(0);
      expect(min.y).toBeGreaterThan(15.3);
      expect(max.y).toBeLessThan(22.5);
    }
  });

  it("puts a court's hoops over its ends, facing in", () => {
    const [near, far] = onCourt({ kind: "basketball", at: [0, 0], turn: 0 });
    expect(near[1]).toBeLessThan(-12);
    expect(near[3]).toBe(90);
    expect(far[1]).toBeGreaterThan(12);
    expect(far[3]).toBe(270);
  });

  it("spaces a row from its start", () => {
    const places = along(
      [
        [0, 0],
        [3, 0],
        [3, 3],
      ],
      2
    );

    expect(places.map(({ at }) => at)).toEqual([
      [0, 0],
      [2, 0],
      [3, 1],
      [3, 3],
    ]);
  });
});

describe("what's mapped", () => {
  const park: ParkPlan = {
    name: "a park",
    outline: [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ],
    areas: [],
  };

  it("stays in a plan unless that has all of it, or says it's gone", () => {
    expect(replaces([park])([5, 5])).toBe(false);
    expect(replaces([{ ...park, whole: true }])([5, 5])).toBe(true);
    expect(replaces([{ ...park, whole: true }])([15, 5])).toBe(false);
    expect(replaces([{ ...park, drop: [[5, 5, 1]] }])([5.5, 5])).toBe(true);
  });

  it("is laid inside its tile, in triangles of places there are", () => {
    const tiles = readGround("kilbirnie");
    expect(tiles.length).toBeGreaterThan(3);

    for (const { parts } of tiles)
      for (const { places, index, squares } of parts) {
        expect(index.length % 3).toBe(0);
        expect(squares.every((v) => v < 256)).toBe(true);
        expect(places.every((v) => v <= 51200)).toBe(true);
        expect(index.every((v) => v < places.length / 2)).toBe(true);
      }
  });
});

it("knows the suburbs, and leaves out the centre", () => {
  expect(suburbAt(1750200, 5424900)).toBe("kilbirnie");
  expect(suburbAt(1753190, 5440330)).toBe("tawa");
  expect(suburbAt(1748900, 5428000)).toBe(null);
});

it("has small hand models with names of their own", () => {
  const ids = SUBURB_MODELS.map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
});

it("says which way is out of a painted line, and how far", () => {
  // 10 m of line going east, 8 cm wide, and a round of paint too big to be one.
  const position = [0, 0, 0, 10, 0, 0, 10, 0, 0.08, 0, 0, 0.08];
  const index = [0, 2, 1, 0, 3, 2];
  const disc = position.length / 3;

  for (let i = 0; i < 12; i++) {
    const turn = (i * Math.PI) / 6;
    position.push(30 + 3 * Math.cos(turn), 0, 3 * Math.sin(turn));

    if (i > 1) index.push(disc, disc + i, disc + i - 1);
  }

  const way = outward(position, index);
  const metres = (i: number) => way(i).map((v) => v * 0.5);

  for (const [i, side] of [-1, -1, 1, 1].entries()) {
    expect(metres(i)[1]).toBeCloseTo(0.04 * side, 2);
    expect(Math.abs(metres(i)[0])).toBeLessThan(0.002);
  }

  // So wide there's nothing to widen.
  expect(Math.hypot(...metres(disc + 3))).toBeCloseTo(0.5, 2);
});
