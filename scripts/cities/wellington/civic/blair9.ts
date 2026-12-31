import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { barrel, doors, DOWN, footpath, street } from "./blairParts";
import type { Opening, Span } from "./elevation";
import { shopWindow } from "./ghuzneeParts";
import { sashed } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { capital, leads } from "./wakefieldParts";
import { hangingSign, ledge } from "./warehouseParts";

// The warehouse at 9 to 11 Blair Street: pale grey between white piers, narrow
// sashes in threes set deep in its wall, and a plain parapet that steps up in
// the middle. Nicolini's, an Italian restaurant, has the street floor, green
// round its windows, under three blue blinds.
//
// The council's block has the walls and roof, and a slab where the cornice is
// that's covered here. The front was measured off the council's photos from
// the air (2022), and the street floor's from an agent's photos (listed in
// November 2025).
//
// Guessed: how far things stand out, the ornament at the piers' heads, and
// what's under the blinds, which cars and their shade hide.

const WHITE = 0xc4c4c4;
const WALL = 0xaeaeae;
const LEDGE = 0xb8b8b8;
const DIM = 0x9c9c9c;
const FRAME = 0xc0c0c0;
const GREEN = 0x6c6c6c;
const MOSS = 0x5a5a5a;
const RED = 0x585858;
const BLUE = 0x525252;
const NAVY = 0x484848;

const GLASS = 0.08;
const FACE = 0.38;
const PIER = 0.5;
const STREET = 0.4;

const PIERS: readonly Span[] = [
  [0.05, 0.62],
  [5.1, 5.78],
  [9.44, 10.12],
  [14.5, 15.05],
];

const TOP: Span = [8.75, 10.92];
const FIRST: Span = [5.25, 7.3];

const NARROW: readonly Span[] = [
  [1.05, 1.95],
  [2.6, 3.5],
  [4.15, 5.05],
  [6.12, 6.92],
  [7.28, 8.18],
  [8.58, 9.38],
  [10.45, 11.35],
  [12.0, 12.92],
  [13.55, 14.45],
];

const LOWER: readonly (readonly [span: Span, lights: number])[] = [
  [[1.05, 2.8], 2],
  [[3.3, 5.05], 2],
  [[6.12, 6.92], 1],
  [[7.28, 8.18], 1],
  [[8.58, 9.38], 1],
  [[10.4, 12.2], 2],
  [[12.7, 14.45], 2],
];

/** A height in the photo, in what's drawn: its street floor is stretched. */
const down = (y: number) => 4.55 - (4.55 - y) * 1.2;

export const blair9: Civic = {
  id: "blair-9",
  name: "Warehouse, 9 to 11 Blair Street",
  osm: 919975833,
  site: [1749338.6, 5427162.7, 2.4],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = street(b, [-9.2, -14.6]);
    const whole: Span = [0.05, 15.05];

    const upper = NARROW.map((u): Opening => ({ u, y: TOP }));
    const lower = LOWER.map(([u]): Opening => ({ u, y: FIRST }));

    b.use(WALL);
    wall.skin(whole, [4.5, 12.5], FACE, [...upper, ...lower], 0.03);
    ends(wall, whole, [DOWN, 13.5], FACE, -0.12);

    for (const hole of upper)
      sashed(wall, glass, hole, {
        v: GLASS,
        paint: FRAME,
        meet: 0.62,
        frame: 0.075,
        lit: 0.35,
      });

    for (const [i, hole] of lower.entries()) {
      sashed(wall, glass, hole, {
        v: GLASS,
        paint: FRAME,
        meet: 0,
        frame: 0.08,
        lit: 0.35,
      });
      leads(wall, hole, {
        v: GLASS + 0.035,
        up: LOWER[i][1] > 1 ? [0.5] : [],
        across: [[hole.y[0] + 1.42]],
        wide: 0.09,
      });
    }

    for (let i = 1; i < PIERS.length; i++) {
      const bay: Span = [PIERS[i - 1][1], PIERS[i][0]];
      b.use(LEDGE);
      ledge(wall, bay, [8.44, 8.66], FACE + 0.14, FACE, false);
      ledge(wall, bay, [5.02, 5.2], FACE + 0.14, FACE, false);
      ledge(wall, bay, [7.44, 7.6], FACE + 0.08, FACE, false);
      ledge(wall, bay, [11.52, 11.66], FACE + 0.08, FACE, false);
    }

    for (const [l, r] of PIERS) {
      b.use(WHITE);
      wall.block([l, r], [4.5, 12.5], PIER, 0.1, "upright");
      capital(wall, [l + 0.06, r - 0.06], [11.62, 12.36], {
        v: PIER,
        back: 0.4,
        tone: WHITE,
        dark: DIM,
      });
    }

    // The cornice, over the block's own slab, and the parapet.
    b.use(LEDGE);
    ledge(wall, whole, [12.36, 12.98], 1.02, -0.1);
    b.use(WALL);
    bar(wall, whole, [12.9, 13.56], 0.3, -0.36);
    wall.block([5.0, 10.2], [12.9, 14.14], 0.42, -0.5);
    b.use(LEDGE);
    bar(wall, whole, [13.52, 13.66], 0.36, -0.4);
    wall.block([4.94, 10.26], [14.1, 14.26], 0.5, -0.56);

    street9(wall, glass);

    hangingSign(wall, [5.42, 5.05], {
      from: 0.62,
      wide: 1.5,
      tall: 1.5,
      board: WHITE,
    });

    return { solid: b.build(), glass: glass.build() };
  },
};

/** The restaurant's floor: green pilasters, red posts, and its blinds. */
function street9(wall: ReturnType<typeof street>, glass: PaneBuilder) {
  const { b } = wall;
  const foot = (u: number) => footpath(u) + 0.02;
  const top = down(3.55);

  const shop = (u: Span, low: number): Opening => ({
    u,
    y: [foot((u[0] + u[1]) / 2) + low, top],
  });

  const windows = [
    shop([1.0, 4.7], 0.75),
    shop([6.0, 9.15], 0.75),
    shop([10.3, 12.95], 0.75),
  ];

  const door = shop([13.6, 14.42], 0.15);

  b.use(GREEN);
  wall.skin([0.05, 15.05], [DOWN, 4.52], STREET, [...windows, door], 0.03);

  for (const [i, hole] of windows.entries()) {
    shopWindow(wall, glass, hole, {
      v: 0.1,
      frame: RED,
      across: i === 0 ? 4 : 3,
      thick: 0.12,
      show: "tables",
      seed: 71 + i,
    });
    b.use(MOSS);
    ledge(
      wall,
      [hole.u[0] - 0.06, hole.u[1] + 0.06],
      [hole.y[0] - 0.12, hole.y[0]],
      STREET + 0.08,
      STREET
    );

    for (const u of [hole.u[0] + 0.02, hole.u[1] - 0.02]) {
      b.use(RED);
      wall.block(around(u, 0.11), [foot(u), top], STREET + 0.06, 0.1);
    }
  }

  doors(wall, glass, door, {
    v: 0.1,
    paint: MOSS,
    leaves: 1,
    kick: 0.9,
    over: 0.5,
    seed: 83,
  });

  for (const [l, r] of [
    [0.05, 0.66],
    [5.02, 5.76],
    [9.4, 10.08],
    [13.1, 13.5],
    [14.52, 15.05],
  ] satisfies Span[]) {
    b.use(GREEN);
    wall.block([l, r], [DOWN, 4.16], STREET + 0.1, 0.2, "upright");
    b.use(MOSS);
    patch(wall, [l + 0.1, r - 0.1], [foot(l) + 0.7, 3.9], STREET + 0.105);
    wall.block([l, r], [DOWN, foot(l) + 0.45], STREET + 0.15, 0.2);
  }

  b.use(GREEN);
  ledge(wall, [0.05, 15.05], [4.1, 4.62], STREET + 0.34, 0.1);

  for (const span of [
    [0.75, 4.5],
    [5.08, 8.8],
    [9.42, 13.1],
  ] satisfies Span[])
    barrel(
      wall,
      span,
      { from: STREET + 0.02, out: 1.62, high: down(4), low: down(3.3) },
      0.3,
      [BLUE, NAVY]
    );
}
