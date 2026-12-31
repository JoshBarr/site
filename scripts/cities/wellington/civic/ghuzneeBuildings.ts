import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, verandah } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { footway, fronts, shopWindow } from "./ghuzneeParts";
import { around, ends, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Ghuznee Buildings (1929), next to Cadbury's old warehouse: a flat cream
// front with three tall bays let into it, each of narrow lights one over
// another, and the building's name under a scalloped edge.
//
// The council's block is behind it, with the floor that's been put on its
// roof, but stops short of the front's top edge. The front is off the hotel
// next door's photo, which has all but its ground floor, and its sizes are
// from that and the council's aerial photos (2022).
//
// Guessed: the shops under the verandah.

const PAINT = 0x9e9e9e;
const TRIM = 0xaaaaaa;
const DEEPER = 0x7e7e7e;
const PANEL = 0x888888;
const SHADE = 0x686868;
const LETTERS = 0x646464;
const SASH = 0x8c8c8c;

const LINE: Place[] = [
  [-19.8, 27],
  [-8.4, 32.1],
];

const LENGTH = 12.49;
const TOP = 16.18;
const CREST = 15.5;
const HEAD = 14.82;
const FOOT = 5.45;

const BAYS: Span[] = [
  [1.32, 4.02],
  [4.68, 8.5],
  [9.1, 11.8],
];

/** Each floor's windows, from the top. */
const ROWS: Span[] = [
  [12.62, 14.22],
  [9.42, 11.28],
  [6.1, 7.95],
];

/** How far back a bay's own wall is, and its glass. */
const BACK = -0.12;
const GLASS = -0.205;

function bay(wall: Elevation, glass: PaneBuilder, [l, r]: Span, index: number) {
  const { b } = wall;
  const centre = index === 1;
  const edge = 0.3;
  const post = 0.2;
  const wide = (r - l - 2 * edge - 2 * post) / 3;

  const lights = [0, 1, 2].map((i): Span => {
    const from = l + edge + i * (wide + post);

    return [from, from + wide];
  });

  const holes = ROWS.flatMap((y) => lights.map((u): Opening => ({ u, y })));

  b.use(DEEPER);
  wall.skin([l, r], [FOOT, HEAD], BACK, holes, -0.26);

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, {
      v: GLASS,
      paint: SASH,
      meet: 0.66,
      frame: 0.05,
      lit: 0.5,
      seed: 7 + index * 20 + i,
    });
    b.use(SASH);
    patch(
      wall,
      around((hole.u[0] + hole.u[1]) / 2 - wide * 0.18, 0.018),
      hole.y,
      GLASS + 0.03
    );
  }

  // Steps round the bay's head and down its sides.
  for (const [inset, v] of [
    [0, -0.035],
    [0.1, -0.075],
  ]) {
    b.use(DEEPER);

    for (const u of [
      [l + inset, l + inset + 0.1],
      [r - inset - 0.1, r - inset],
    ] satisfies Span[])
      wall.block(u, [FOOT, HEAD - inset], v, BACK, "upright");
    wall.block(
      [l + inset, r - inset],
      [HEAD - inset - 0.1, HEAD - inset],
      v,
      BACK
    );
  }

  // The posts between lights, with a small cap at the top floor's heads.
  for (const [i] of lights.slice(1).entries()) {
    const at = lights[i][1] + post / 2;
    b.use(DEEPER);
    wall.block(
      around(at, post / 2),
      [FOOT, ROWS[0][1] - 0.2],
      -0.03,
      BACK,
      "upright"
    );
    b.use(PANEL);
    wall.block(
      around(at, post / 2 + 0.03),
      [ROWS[0][1] - 0.2, ROWS[0][1] + 0.02],
      0,
      BACK
    );
  }

  for (const u of lights) {
    // A sunk panel over each, and what's between it and the one below.
    b.use(PANEL);
    wall.block([u[0] + 0.03, u[1] - 0.03], [14.3, 14.56], BACK + 0.04, BACK);
    b.use(SHADE);
    patch(wall, [u[0] + 0.12, u[1] - 0.12], [14.3, 14.47], BACK + 0.044);

    for (const [high, low] of [
      [ROWS[0][0], ROWS[1][1]],
      [ROWS[1][0], ROWS[2][1]],
    ]) {
      b.use(PANEL);
      wall.block([u[0] - 0.02, u[1] + 0.02], [high - 0.12, high], -0.02, BACK);

      if (centre) {
        wall.block(
          [u[0] + 0.04, u[1] - 0.04],
          [low + 0.16, high - 0.24],
          BACK + 0.05,
          BACK
        );
        b.use(TRIM);
        patch(
          wall,
          [u[0] + 0.16, u[1] - 0.16],
          [low + 0.22, high - 0.38],
          BACK + 0.055
        );
        continue;
      }

      const half = (high + low) / 2;
      wall.block([u[0], u[1]], [half - 0.05, half], BACK + 0.05, BACK);
      const step = wide / 5;
      b.use(SHADE);

      for (let i = 0; i < 5; i++)
        patch(
          wall,
          around(u[0] + (i + 0.5) * step, step * 0.2),
          [half + 0.06, high - 0.18],
          BACK + 0.006
        );
    }
  }

  // The sill that all of them stand on.
  b.use(TRIM);
  wall.block([l - 0.04, r + 0.04], [FOOT - 0.12, FOOT + 0.04], 0.09, BACK);
}

function crown(wall: Elevation) {
  const { b } = wall;
  b.use(PAINT);
  wall.block([0, LENGTH], [CREST, TOP - 0.06], 0.02, -0.5);
  b.use(TRIM);
  wall.moulding(
    [-0.02, LENGTH + 0.02],
    [
      [0, CREST - 0.14],
      [0.06, CREST - 0.12],
      [0.12, CREST - 0.02],
      [0.12, CREST + 0.04],
      [0.02, CREST + 0.1],
    ]
  );
  wall.moulding(
    [-0.02, LENGTH + 0.02],
    [
      [0.02, TOP - 0.18],
      [0.14, TOP - 0.16],
      [0.18, TOP - 0.04],
      [0.18, TOP + 0.02],
      [-0.5, TOP + 0.04],
    ]
  );

  // The scallops: little drops, and the shade between them.
  b.use(SHADE);
  patch(wall, [0.06, LENGTH - 0.06], [CREST + 0.12, TOP - 0.18], 0.03);
  b.use(TRIM);
  const many = 34;

  for (let i = 0; i < many; i++) {
    const at = ((i + 0.5) * LENGTH) / many;
    const y = TOP - 0.18;

    sheet(
      wall,
      [
        [at - 0.13, y],
        [at - 0.1, y - 0.17],
        [at, y - 0.29],
        [at + 0.1, y - 0.17],
        [at + 0.13, y],
      ],
      0.06
    );
  }

  b.use(LETTERS);

  for (const [text, at] of [
    ["GHUZNEE", 4.35],
    ["BUILDINGS", 8.9],
  ] as const)
    wall.letters(text, [at, 14.93, 0.012], 0.42, {
      weight: 0.1,
      depth: 0.01,
      flat: true,
    });
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const windows: Opening[] = [
    { u: [0.55, 3.05], y: [0.1, 2.95] },
    { u: [4.55, 6.05], y: [0, 2.95] },
    { u: [7.2, 8.7], y: [0, 2.95] },
    { u: [9.3, 11.95], y: [-0.05, 2.95] },
  ];

  const doors: Opening[] = [
    { u: [3.2, 4.2], y: [-0.25, 2.95] },
    { u: [6.15, 7.1], y: [-0.3, 2.95] },
  ];

  b.use(PANEL);
  wall.skin([0, LENGTH], [-1.1, 4.2], 0, [...windows, ...doors], -0.24);

  for (const [i, hole] of windows.entries())
    shopWindow(wall, glass, hole, { seed: 81 + i, frame: 0x545454 });

  for (const [i, hole] of doors.entries())
    shopWindow(wall, glass, hole, {
      show: "nothing",
      seed: 91 + i,
      across: 1,
      thick: 0.09,
      v: -0.18,
      frame: 0x545454,
      glow: i ? 0x40 : 0x70,
    });

  // The stone under the glass, and a board over it for the shops' names.
  b.use(SHADE);
  wall.block([0.1, 3.1], [-1.1, 0.1], 0.03);
  wall.block([9.2, 12.4], [-1.1, -0.05], 0.03);
  b.use(TRIM);
  wall.block([0.2, LENGTH - 0.2], [3.1, 3.55], 0.05);

  verandah(wall, [0.02, LENGTH - 0.06], {
    out: 1.95,
    edge: [3.62, 4.3],
    soffit: 3.74,
    board: 0x7a7a7a,
    top: 0x686868,
    under: 0xa0a0a0,
    rods: [0.8, 4.35, 8.8, 12].map((u) => [u, 5.35] as const),
    lamps: [2.2, 6.2, 10.4],
  });

  // Lamps on the piers.
  b.use(0x808080, 0xffffff);

  for (const at of [0.7, 4.35, 8.8, 12.1])
    wall.block(around(at, 0.06), [5.75, 5.95], 0.16);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  b.use(PAINT);
  wall.skin(
    [0, LENGTH],
    [4.2, CREST],
    0,
    BAYS.map((u): Opening => ({ u, y: [FOOT, HEAD] })),
    BACK
  );
  BAYS.forEach((u, i) => bay(wall, glass, u, i));

  // Three narrow ribs up the right-hand edge.
  for (const [i, tone] of [DEEPER, TRIM, DEEPER].entries()) {
    b.use(tone);
    wall.block(
      [LENGTH - 0.36 + i * 0.12, LENGTH - 0.28 + i * 0.12],
      [4.3, CREST - 0.14],
      0.05,
      0,
      "upright"
    );
  }

  crown(wall);
  street(wall, glass);
  b.use(PAINT);
  ends(wall, [0, LENGTH], [-1.1, CREST], 0, -0.3);

  return { solid: b.build(), glass: glass.build() };
}

export const ghuzneeBuildings: Civic = {
  id: "ghuznee-buildings",
  name: "Ghuznee Buildings",
  osm: 666618428,
  site: [1748641.6, 5427227.9, 10.7],
  // The council's verandah.
  gone: [{ outline: footway(LINE, 2.4), high: 4.5 }],
  create,
};
