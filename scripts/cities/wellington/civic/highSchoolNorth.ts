import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import { cleared, CONCRETE, yard } from "./highSchoolParts";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import type { Civic } from "./types";

// The new hall of Wellington High School's gymnasium, by JTB Architects in
// 2012, behind the old one and on the bank over the sports field: ribbed steel
// walls, and one folded green roof that starts low on the south, and runs out
// to a beak over a long band of windows on the north.
//
// Set out off the council's textured model of 2022, with JTB Architects'
// photos of 2012 of the north side, both its corners and the inside.
//
// Guessed: the south wall over its low windows, and the doors there.

const SITE = [1748607, 5426375.8, 25.7] as const;

const frame = yard(SITE);
const { at, block, level, side } = frame;

const [SOUTH, NORTH] = [25.7, 49.55];
const [WEST, EAST] = [-6.3, 25.85];

const STEEL = 0xa2a2a2;
const LINE = 0x8a8a8a;
const GREEN = 0x707070;
const PANE = 0x323232;
const BAR = 0x424242;

/** Up the roof's outline from its low south edge, metres north and up. */
const EDGE: Span = [25.5, level(31.85)];
const FOLD: Span = [29.2, level(36.45)];
const BEAK: Span = [52.75, level(38.45)];
const BEND: Span = [45.6, level(34.6)];

/** How high the roof's underside is over the walls. */
const under = (u: number) =>
  u < BEND[0]
    ? EDGE[1] + ((BEND[1] - EDGE[1]) * (u - EDGE[0])) / (BEND[0] - EDGE[0])
    : BEND[1] + ((BEAK[1] - BEND[1]) * (u - BEND[0])) / (BEAK[0] - BEND[0]);

/** The windows' band under the beak. */
const [LOW, HIGH] = [level(34), level(35.5)];

function roof(b: ModelBuilder) {
  const [left, right] = [WEST - 0.15, EAST + 0.15];

  const slope = (
    p: Span,
    q: Span,
    inside: Vec,
    paint: number,
    [from, to]: Span = [left, right],
    lift = 0
  ) => {
    b.use(paint);
    b.quad(
      inside,
      at(p[0], from, p[1] + lift),
      at(p[0], to, p[1] + lift),
      at(q[0], to, q[1] + lift),
      at(q[0], from, q[1] + lift)
    );
  };

  const middle = at(38, 10, level(34));
  const over = at(50, 10, level(60));
  const lip: Span = [BEAK[0], BEAK[1] - 0.22];

  slope(EDGE, FOLD, middle, GREEN);
  slope(FOLD, BEAK, middle, 0x868686);
  slope(BEAK, lip, middle, 0x8c8c8c);
  slope(lip, BEND, over, 0x6c6c6c);

  for (let v = left + 0.6; v < right - 0.3; v += 0.8) {
    slope(EDGE, FOLD, middle, 0x626262, around(v, 0.05), 0.03);
    slope(lip, BEND, over, 0x606060, around(v, 0.05), -0.02);
  }

  for (let v = left + 1.6; v < right - 0.3; v += 1.6)
    slope(FOLD, BEAK, middle, 0x7c7c7c, around(v, 0.04), 0.03);

  // The green sheets on its ends, and the slanted joints between them.
  for (const [v, way] of [
    [left, -1],
    [right, 1],
  ]) {
    const wall =
      way > 0
        ? side(b, [SOUTH, v], [NORTH + 4, v])
        : side(b, [NORTH + 4, v], [SOUTH, v]);

    const on = ([u, y]: Span): Span => [way > 0 ? u - SOUTH : NORTH + 4 - u, y];

    b.use(GREEN);
    sheet(wall, [EDGE, FOLD, BEAK, lip, BEND].map(on), 0);
    b.use(0x5c5c5c);

    for (const u of [28, 32, 36, 40, 44]) {
      const [foot, top] = [under(u), ridge(u + 3.4)];

      sheet(
        wall,
        (
          [
            [u, foot],
            [u + 0.05, foot],
            [u + 3.45, top],
            [u + 3.4, top],
          ] satisfies Span[]
        ).map(on),
        0.015
      );
    }

    // The roof's edge along the top of them.
    b.use(0x868686);

    for (const [p, q] of [
      [EDGE, FOLD],
      [FOLD, BEAK],
    ])
      sheet(
        wall,
        (
          [p, q, [q[0], q[1] - 0.2], [p[0] + 0.1, p[1] - 0.2]] satisfies Span[]
        ).map(on),
        0.03
      );
  }
}

/** How high the roof's top is. */
const ridge = (u: number) =>
  FOLD[1] + ((BEAK[1] - FOLD[1]) * (u - FOLD[0])) / (BEAK[0] - FOLD[0]);

/** Lines across the ribbed steel, some of them. */
function ribs(wall: Elevation, [l, r]: Span, [low, high]: Span) {
  wall.b.use(LINE);

  for (let y = low + 0.4; y < high - 0.05; y += 0.4)
    patch(wall, [l, r], [y, y + 0.05], 0.012);
}

/** Windows in dark frames, two rows of them if there's a `rail`. */
function band(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  every: number,
  rail?: number
) {
  const { b } = wall;
  const n = Math.max(1, Math.round((r - l) / every));
  b.use(PANE, 0x4c4c4c);
  patch(wall, [l, r], [low, high], 0.03);
  b.use(BAR);
  bar(wall, [l, r], [low - 0.08, low], 0.08);
  bar(wall, [l, r], [high, high + 0.08], 0.08);

  for (let i = 0; i <= n; i++)
    patch(wall, around(l + ((r - l) * i) / n, 0.06), [low, high], 0.05);

  if (rail === undefined) return;
  patch(wall, [l, r], around(rail, 0.04), 0.055);

  for (let i = 0; i < n; i++)
    patch(
      wall,
      around(l + ((r - l) * (i + 0.5)) / n, 0.035),
      [rail, high],
      0.045
    );
}

function walls(b: ModelBuilder) {
  // The north, over the field, from its east end.
  const north = side(b, [NORTH, EAST], [NORTH, WEST]);
  const wide = north.length;
  const top = under(NORTH) + 0.1;
  const step = level(29);

  b.use(STEEL);
  patch(north, [0, wide], [step - 0.4, top], 0);
  ribs(north, [0, wide], [step, LOW - 0.1]);
  ribs(north, [0, wide], [HIGH + 0.1, top]);
  band(north, [0.05, wide - 0.05], [LOW, HIGH], 2.4, level(34.85));

  // Its panels' joints, every 4.8 m.
  b.use(0x6e6e6e);

  for (let u = 5; u < wide - 1; u += 4.8)
    patch(north, around(u, 0.03), [step, LOW - 0.1], 0.02);

  b.use(0x3a3a3a);
  patch(north, [wide - 12.2, wide - 0.05], [level(29.6), level(31)], 0.02);
  band(
    north,
    [wide - 11.8, wide - 8.2],
    [level(29.7), level(30.9)],
    1.2,
    level(30.3)
  );
  band(
    north,
    [wide - 4.3, wide - 0.7],
    [level(29.7), level(30.9)],
    1.2,
    level(30.3)
  );
  band(north, [wide - 18.4, wide - 14], [level(30.1), level(31.3)], 1.1);

  // The bank's under it on the east, and bare blocks on the west.
  const foot = level(22.5) - 1;
  b.use(CONCRETE);
  patch(north, [0, wide - 12.4], [level(26) - 2, step - 0.3], 0.03);
  const blocks = side(b, [NORTH + 0.9, WEST + 18.7], [NORTH + 0.9, WEST]);
  b.use(0x727272);
  bar(blocks, [0, blocks.length], [foot, level(28.2)], 0, -0.9);
  b.use(0x646464);

  for (let y = level(27.8); y > level(24); y -= 0.45)
    patch(blocks, [0, blocks.length], [y, y + 0.025], 0.01);

  b.use(CONCRETE);

  for (const u of [0.3, 6.3, 12.3, 18.2])
    blocks.block(around(u, 0.25), [foot, level(28.2)], 0.5, 0, "upright");

  b.use(0x8e8e8e);
  patch(blocks, [14.6, 16.7], [level(23.5) - 1, level(26.1)], 0.02);

  // A canopy runs along over the blocks, with a black edge.
  const canopy = side(b, [53.8, 12.4], [53.8, WEST + 0.6]);
  const span: Span = [0, canopy.length];
  b.use(0x3e3e3e);
  bar(canopy, span, [level(28.1), level(28.65)], 0, -4.3);
  ends(canopy, span, [level(28.1), level(28.65)], 0, -4.3);
  b.use(0x808080);
  canopy.moulding(span, [
    [0.12, level(28.65)],
    [0.12, level(28.75)],
    [-4.3, level(29.1)],
  ]);

  // The two ends, up to the slope of the roof.
  for (const [v, way] of [
    [EAST, 1],
    [WEST, -1],
  ]) {
    const wall =
      way > 0
        ? side(b, [SOUTH, v], [NORTH, v])
        : side(b, [NORTH, v], [SOUTH, v]);

    const on = ([u, y]: Span): Span => [way > 0 ? u - SOUTH : NORTH - u, y];
    const low = way > 0 ? level(26) - 1 : level(29);

    b.use(STEEL);
    sheet(
      wall,
      (
        [
          [SOUTH, low],
          [NORTH, low],
          [NORTH, under(NORTH) + 0.05],
          [BEND[0], BEND[1] + 0.05],
          [SOUTH, under(SOUTH) + 0.05],
        ] satisfies Span[]
      ).map(on),
      0
    );
    ribs(wall, [0, wall.length], [level(28.6), under(SOUTH)]);

    // The band turns the corner, and stops where the roof cuts it off.
    b.use(PANE, 0x4c4c4c);
    sheet(
      wall,
      (
        [
          [45.4, LOW],
          [NORTH, LOW],
          [NORTH, HIGH],
          [47.6, HIGH],
          [45.4, level(34.35)],
        ] satisfies Span[]
      ).map(on),
      0.03
    );
    b.use(BAR);

    for (const u of [45.4, 47.5, NORTH - 0.06])
      patch(
        wall,
        around(on([u, 0])[0], 0.06),
        [LOW, u < 46 ? level(34.35) : HIGH],
        0.05
      );
    patch(
      wall,
      way > 0 ? [19.7, NORTH - SOUTH] : [0, NORTH - 45.4],
      [LOW - 0.1, LOW],
      0.06
    );
  }

  // The south, low down: windows along the floor of the hall, in steel mesh.
  const south = side(b, [SOUTH, WEST], [SOUTH, EAST]);
  const eaves = under(SOUTH) + 0.05;
  b.use(STEEL);
  patch(south, [0, wide], [level(26) - 1, eaves], 0);
  ribs(south, [0, wide], [level(30.4), eaves]);
  band(south, [0.4, wide - 0.4], [level(29.45), level(30.2)], 1.6);
  b.use(CONCRETE);
  bar(south, [0, wide], [level(26) - 1, level(29.3)], 0.12);
}

/** The steel stair down the east end, from a door by the windows. */
function stair(b: ModelBuilder) {
  const [floor, foot] = [level(32.35), level(28.2)];
  const wall = side(b, [SOUTH, EAST], [NORTH, EAST]);
  const [near, far] = [EAST + 1.45, EAST + 2.75];

  b.use(0x5a5a5a);
  patch(wall, [20.7, 21.75], [floor, floor + 2.2], 0.03);
  b.use(0x808080);
  block(b, [46.2, 47.75], [EAST, far], [floor - 0.12, floor]);

  const steps = 16;

  for (let i = 1; i < steps; i++) {
    const u = 46.2 - (4.6 * i) / steps;
    const y = floor + ((foot - floor) * i) / steps;
    b.use(0x747474);
    block(b, around(u, 0.14), [near, far], [y - 0.05, y]);
  }

  // Its strings, rails and posts.
  for (const v of [near, far])
    for (const [rise, thick] of [
      [-0.2, 0.22],
      [0.95, 0.05],
    ]) {
      b.use(rise > 0 ? 0xa0a0a0 : 0x747474);

      b.slab(
        [
          at(46.2, v, floor + rise),
          at(41.6, v, foot + rise),
          at(41.6, v, foot + rise + thick),
          at(46.2, v, floor + rise + thick),
        ],
        offset(v)
      );
    }

  b.use(0xa0a0a0);
  block(b, [46.2, 47.75], [far - 0.05, far], [floor + 0.95, floor + 1]);
  block(b, [47.7, 47.75], [EAST, far], [floor + 0.95, floor + 1]);

  for (const [u, v, y] of [
    [46.2, far, floor],
    [47.72, far, floor],
    [44.7, far, floor + (foot - floor) / 3],
    [43.1, far, floor + ((foot - floor) * 2) / 3],
    [41.65, far, foot],
  ])
    block(b, around(u, 0.03), [v - 0.06, v], [y, y + 1]);

  b.use(0x747474);

  for (const u of [46.3, 47.65])
    block(b, around(u, 0.06), [far - 0.12, far], [level(27) - 0.5, floor]);
}

const offset = (v: number): Vec => {
  const [from, to] = [at(0, v, 0), at(0, v - 0.05, 0)];

  return [to[0] - from[0], 0, to[2] - from[2]];
};

export const highSchoolNorth: Civic = {
  id: "high-school-north",
  name: "Wellington High School, Gymnasium",
  osm: 221801365,
  site: [...SITE],
  instead: "building",
  joined: true,
  gone: [cleared(frame, [24.6, 54.6], [-9.6, 30])],
  create: () => {
    const b = new ModelBuilder();
    roof(b);
    walls(b);
    stair(b);

    return { solid: b.build() };
  },
};
