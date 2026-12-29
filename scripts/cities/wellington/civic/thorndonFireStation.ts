import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { lantern, strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { panelled } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { hipped, iron, prop, rod } from "./shopParts";
import { brace, broad, corbel, hung, lapped } from "./thorndonParts";
import type { Civic } from "./types";

// The old Thorndon Fire Station at 12 to 14 Murphy Street, 1898, by Clere and
// Fitzgerald: white boards with dark green sills, and flats since 1995, when
// the verandah went where the engine came out.
//
// All of it is modelled. Its plan, its roofs and its heights are off the
// council's block of 2022. The front and the side to the drive are off Vivienne
// Morrell's two photos on Heritage New Zealand's list (2012), and the back and
// the side by the restaurant off the council's photos from the air (2022).
//
// Guessed: the greens' greys, the side by the restaurant below its upper
// windows, which nobody sees, and the ground floor of the back porch.

const WALL = 0xbe;
const TRIM = 0xc8c8c8;
const GREEN = 0x4a4a4a;
const IRON = 0x606060;
const RIB = 0x545454;
const SOFFIT = 0xa4a4a4;
const BASE = 0xb0b0b0;
const DARK = 0x3e3e3e;

const SHEET = { paint: IRON, line: RIB, edge: TRIM, under: SOFFIT, ribs: 0.4 };

/** What each window has: one light over another, dark green, in white. */
const LOOK = { paint: TRIM, sash: GREEN, wide: 0.13, out: 0.05, sill: 0 };

/** Its corner by the drive, and a place so far along the front and back in. */
const CORNER: Place = [-10.63, -0.96];

const plan = (u: number, deep: number): Place => [
  CORNER[0] + u * 0.404 + deep * 0.915,
  CORNER[1] + u * 0.915 - deep * 0.404,
];

/** How wide the wing is, and the whole front; and how deep the verandah. */
const WING = 5.3;
const WIDE = 10.93;
const RECESS = 2.78;
const LONG = 19;

const EAVE = 7.28;
const FLOOR = 0.05;
const DECK = 3.86;

/** A sash window, with a dark green sill on two small brackets. */
function pane(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  { cut = 0, glow = 0x60 } = {}
) {
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  hung(e, glass, hole, { ...LOOK, glow });

  // The heads downstairs have their corners cut off.
  if (cut)
    for (const [u, side] of [
      [l, 1],
      [r, -1],
    ])
      e.face(
        [
          [u, high, 0.062],
          [u, high - cut, 0.062],
          [u + side * cut * 0.8, high, 0.062],
        ],
        [0, 0, 1]
      );

  e.b.use(GREEN);
  e.block([l - 0.2, r + 0.2], [low - 0.1, low], 0.14);

  for (const u of [l - 0.08, r + 0.08])
    e.block([u - 0.05, u + 0.05], [low - 0.24, low - 0.1], 0.07, 0, "hung");
}

/** The band between the floors, the foot, and the boards at the corners. */
function bands(e: Elevation, [l, r]: Span, skip?: Span) {
  const { b } = e;
  b.use(TRIM);

  for (const span of skip
    ? [
        [l, skip[0]],
        [skip[1], r],
      ]
    : [[l, r]])
    e.block([span[0], span[1]], [3.96, 4.04], 0.05);

  for (const u of [l, r - 0.16])
    e.block([u, u + 0.16], [-0.15, EAVE], 0.04, 0, "upright");

  b.use(BASE);
  strip(e, [l, r], [-2.6, -0.15], 0.03);
  b.use(TRIM);
  e.block([l, r], [-0.2, -0.12], 0.07, 0.03);
}

/** A small roof on the wall, its ends sloped, that turns up at its foot. */
function hood(e: Elevation, u: Span, y: Span, out: number, inset: number) {
  const { b } = e;
  const [low, high] = y;

  // Along, up and out, from its foot to where it meets the wall.
  const line = [
    [0, low, out],
    [0.42, low + (high - low) * 0.32, out * 0.55],
    [1, high, 0.03],
  ];

  b.use(0xa8a8a8);

  for (let i = 1; i < line.length; i++) {
    const [[s, y0, v0], [t, y1, v1]] = [line[i - 1], line[i]];
    const [l0, r0] = [u[0] + s * inset, u[1] - s * inset];
    const [l1, r1] = [u[0] + t * inset, u[1] - t * inset];

    e.face(
      [
        [l0, y0, v0],
        [r0, y0, v0],
        [r1, y1, v1],
        [l1, y1, v1],
      ],
      [0, v0 - v1, y1 - y0]
    );

    for (const [p, q, side] of [
      [l0, l1, -1],
      [r0, r1, 1],
    ])
      e.face(
        [
          [p, y0, 0],
          [p, y0, v0],
          [q, y1, v1],
          [q, y1, 0],
        ],
        [side, 0.5, 0]
      );
  }

  // Its shingles, as the shadow under each course.
  b.use(0x868686);

  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    const i = t < 0.42 ? 1 : 2;
    const [[s0, y0, v0], [s1, y1, v1]] = [line[i - 1], line[i]];
    const at = (t - s0) / (s1 - s0);
    const [up, v] = [y0 + (y1 - y0) * at, v0 + (v1 - v0) * at + 0.012];
    strip(e, [u[0] + t * inset, u[1] - t * inset], [up, up + 0.025], v);
  }

  b.use(TRIM);
  e.block([u[0] - 0.02, u[1] + 0.02], [low - 0.12, low], out + 0.03);

  for (const at of [u[0] + 0.26, u[1] - 0.26])
    corbel(e, at, [low - 0.5, low - 0.12], out * 0.8, 0.05);
}

/** The wing on the street, with a hood over its pair of windows. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, plan(0, 0), plan(WING, 0));
  const over: Opening = { u: [2.18, 3.16], y: [4.88, 6.82] };

  const pair: Opening[] = [
    { u: [1.68, 2.52], y: [1.16, 3.18] },
    { u: [2.8, 3.64], y: [1.16, 3.18] },
  ];

  broad(e, [-0.15, EAVE], [0, WING], WALL, { seed: 3, holes: [over, ...pair] });
  bands(e, [0, WING], [1.1, 4.2]);
  pane(e, glass, over);

  b.use(TRIM);
  strip(e, [1.46, 3.86], [3.18, 3.98], 0.045);
  strip(e, [2.52, 2.8], [1.1, 3.18], 0.045);
  b.use(0xa0a0a0);

  for (const y of [3.42, 3.58, 3.74])
    strip(e, [1.66, 3.66], [y, y + 0.025], 0.05);

  for (const hole of pair) pane(e, glass, hole, { cut: 0.3 });

  b.use(GREEN);
  e.block([1.4, 3.92], [0.98, 1.16], 0.18);
  hood(e, [1.14, 4.12], [4.08, 4.76], 0.62, 0.66);
  b.use(0x5a5a5a);
  e.block([4.46, 4.82], [1.52, 1.82], 0.05);
  e.disc(1.42, 6.15, 0.09, 0.03);

  // The side of it that's over the verandah's floor.
  const side = new Elevation(b, plan(WING, 0), plan(WING, RECESS));
  const small: Opening = { u: [1.1, 1.85], y: [4.8, 6.55] };
  lapped(side, [-0.15, EAVE], [0, RECESS], WALL, { holes: [small] });
  pane(side, glass, small);
}

/** The verandah where the engines were, and the two front doors behind it. */
function verandah(b: ModelBuilder, glass: PaneBuilder) {
  const wide = WIDE - WING;
  const wall = new Elevation(b, plan(WING, RECESS), plan(WIDE, RECESS));

  const upper: Opening[] = [
    { u: [0.7, 1.52], y: [4.55, 6.52] },
    { u: [3.45, 4.27], y: [4.55, 6.52] },
  ];

  const lights: Opening[] = [
    { u: [0.75, 1.65], y: [2.25, 2.95] },
    { u: [3.5, 4.4], y: [2.25, 2.95] },
  ];

  const doors = lights.map(({ u }): Opening => ({ u, y: [FLOOR, 2.95] }));

  broad(wall, [FLOOR, EAVE], [0, wide], WALL, {
    seed: 17,
    holes: [...upper, ...doors],
  });

  for (const hole of upper) pane(wall, glass, hole);

  for (const { u, y } of lights) {
    hung(
      wall,
      glass,
      { u, y },
      { ...LOOK, paint: GREEN, wide: 0, meet: 0, glow: 0x90 }
    );
    panelled(wall, [...u], [FLOOR, 2.18], {
      door: DARK,
      panel: 0x4c4c4c,
      trim: GREEN,
      wide: 0.07,
    });
    b.use(GREEN);
    wall.surround({ u, y: [FLOOR, 2.95] }, 0.07, 0.08);
  }

  b.use(GREEN);
  wall.block([0.62, 4.6], [3.05, 3.1], 0.05);
  lantern(wall, [2.6, 2.86], GREEN);

  // Its two floors, on brick steps.
  const e = new Elevation(b, plan(WING, 0.42), plan(WIDE, 0.42));
  const back = 0.42 - RECESS;
  b.use(0x8c8c8c);
  e.block([0, wide], [-0.12, FLOOR], 0.02, back);
  b.use(0x646464);
  e.block([0, wide], [-2, -0.12], 0, back);
  e.block([0.1, wide], [-2, -0.32], 0.34, 0);
  e.block([0.1, wide], [-2, -0.52], 0.68, 0.34);
  b.use(TRIM);
  e.block([0, wide], [DECK - 0.24, DECK], 0.03, back);
  b.use(0x949494);

  for (let i = 0; i < 8; i++) {
    const u = 0.35 + i * 0.7;
    e.block([u - 0.04, u + 0.04], [DECK - 0.36, DECK - 0.24], -0.1, back);
  }

  const posts = [0.09, 2.72, wide - 0.09];
  b.use(TRIM);

  for (const [i, u] of posts.entries()) {
    // The one by the wing only stands on the upper floor.
    prop(e, [u, -0.08], [i ? FLOOR : DECK, 6.95], 0.065);

    for (const v of [-0.9, -1.7])
      if (i === 2) prop(e, [u, v], [DECK, DECK + 0.9], 0.03);
  }

  const crosses = (f: Elevation, l: number, r: number, v: number) => {
    b.use(TRIM);
    f.block([l, r], [DECK + 0.86, DECK + 0.94], v + 0.03, v - 0.04);
    f.block([l, r], [DECK + 0.08, DECK + 0.15], v + 0.02, v - 0.03);
    brace(f, [l, DECK + 0.13], [r, DECK + 0.88], 0.055, [v - 0.025, v + 0.005]);
    brace(f, [l, DECK + 0.88], [r, DECK + 0.13], 0.055, [v - 0.02, v + 0.01]);
  };

  crosses(e, 0.1, 1.12, -0.08);
  crosses(e, wide - 1.02, wide - 0.1, -0.08);

  const side = new Elevation(b, plan(WIDE, 0.42), plan(WIDE, RECESS));
  crosses(side, 0.14, 1.2, -0.09);
  crosses(side, 1.2, side.length, -0.09);

  // The board between them, its first line raised and its second painted.
  b.use(TRIM);
  e.block([1.12, wide - 1.02], [DECK + 0.04, DECK + 0.98], 0, -0.1);
  b.use(0xaeaeae);
  strip(e, [1.18, wide - 1.08], [DECK + 0.1, DECK + 0.92], 0.012);
  const middle = (1.12 + wide - 1.02) / 2;
  b.use(0xe8e8e8);
  e.letters("FIRE STATION", [middle, DECK + 0.48, 0.02], 0.34, {
    weight: 0.2,
    depth: 0.04,
  });
  b.use(DARK);
  e.letters("APARTMENTS", [middle, DECK + 0.18, 0.02], 0.2, {
    weight: 0.17,
    depth: 0.02,
    flat: true,
  });

  // The roof over it, nearly flat, on rafters that show from the street.
  iron(
    e,
    [0, wide + 0.12],
    [
      [0.18, 6.98],
      [back, 7.24],
    ],
    { paint: 0x8c8c8c, rib: 0x7c7c7c, under: 0x7c7c7c, every: 0.4 }
  );
  b.use(TRIM);
  e.block([0, wide + 0.12], [6.72, 6.98], 0.2, 0.14);
  e.block([wide - 0.16, wide], [6.76, 6.94], 0.14, back);
  b.use(SOFFIT);

  for (let i = 1; i < 6; i++) {
    const u = (wide * i) / 6;
    e.block([u - 0.04, u + 0.04], [6.8, 6.96], 0.1, back);
  }
}

/** The long side to the drive. */
function drive(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, plan(0, LONG), plan(0, 0));

  const above: Opening[] = [
    [1.75, 2.62],
    [5.15, 5.9],
    [6.2, 6.95],
    [8.68, 9.5],
    [10.8, 11.55],
    [11.85, 12.6],
    [15.55, 16.4],
  ].map(([l, r]) => ({ u: [l, r], y: [4.85, 6.8] }));

  const below: Opening[] = [
    [1.25, 2],
    [2.35, 3.1],
    [5.15, 5.9],
    [6.2, 6.95],
    [11.2, 12.08],
    [14.08, 14.96],
    [16.98, 17.86],
  ].map(([l, r]) => ({ u: [l, r], y: [1.2, 3.2] }));

  const middle: Opening = { u: [8.72, 9.46], y: [1.2, 3] };
  const holes = [...above, ...below, middle];

  lapped(e, [-0.15, EAVE], [0, LONG], WALL, { holes });
  bands(e, [0, LONG], [7.6, 10.6]);

  for (const hole of [...above, middle]) pane(e, glass, hole);

  for (const hole of below) pane(e, glass, hole, { cut: 0.26 });

  // Boards up the wall each side of what was the way in.
  b.use(TRIM);

  for (const u of [7.3, 10.35])
    e.block([u, u + 0.12], [-0.15, EAVE], 0.045, 0, "upright");

  hood(e, [7.95, 10.2], [3.3, 3.95], 0.85, 0.12);

  // Two pipes that go up past the eaves, with a turn at the top.
  b.use(TRIM);

  for (const u of [8.3, 18.35]) {
    rod(e, [u, -0.6, 0.09], [u, 6.9, 0.09], 0.045, 6);
    rod(e, [u, 6.9, 0.09], [u, 7.2, 0.6], 0.045, 6);
    rod(e, [u, 7.2, 0.6], [u, 8.5, 0.6], 0.045, 6);
  }
}

/** The back, and the porch of two floors at its far corner. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const inner = 8.85;
  const right = 10.67;
  const from = 15.3;
  const e = new Elevation(b, plan(right, LONG), plan(0, LONG));
  const open = right - inner;

  const holes: Opening[] = [
    { u: [3.45, 4.25], y: [4.85, 6.7] },
    { u: [7.85, 8.75], y: [4.85, 6.7] },
    { u: [3.45, 4.25], y: [1.2, 3.2] },
    { u: [7.85, 8.75], y: [1.2, 3.2] },
  ];

  lapped(e, [-0.15, EAVE], [open, right], WALL, { holes });
  bands(e, [open, right]);

  for (const hole of holes) pane(e, glass, hole);

  // The side by the restaurant, in three planes.
  const side = new Elevation(b, plan(10.75, RECESS), plan(10.75, from));

  const slim: Opening[] = [
    { u: [3.2, 4.1], y: [4.2, 6.5] },
    { u: [6.3, 6.95], y: [4.8, 6.5] },
    { u: [9.95, 10.6], y: [4.8, 6.6] },
  ];

  lapped(side, [-0.15, EAVE], [0, side.length], WALL, { holes: slim });
  bands(side, [0, side.length]);

  for (const hole of slim) pane(side, glass, hole);

  const porch = new Elevation(b, plan(inner, from), plan(inner, LONG));
  const door: Opening = { u: [1.2, 2.1], y: [DECK, 6] };
  lapped(porch, [-0.6, EAVE], [0, LONG - from], WALL, { holes: [door] });
  pane(porch, glass, door);
  const end = new Elevation(b, plan(inner, from), plan(right, from));
  lapped(end, [-0.6, EAVE], [0, open], WALL);

  const rail = new Elevation(b, plan(right, from), plan(right, LONG));
  const long = rail.length;
  b.use(TRIM);
  rail.block([0, long], [DECK - 0.24, DECK], 0, -open);
  b.use(0x8c8c8c);
  rail.block([0, long], [-2.6, -0.4], 0, -open);
  b.use(TRIM);

  for (const [f, spans] of [
    [
      rail,
      [
        [0.1, 1.2],
        [1.2, 2.4],
        [2.4, long],
      ],
    ],
    [
      e,
      [
        [0, open / 2],
        [open / 2, open],
      ],
    ],
  ] as const)
    for (const [l, r] of spans) {
      f.block([l, r], [DECK + 0.86, DECK + 0.94], 0, -0.07);
      f.block([l, r], [DECK + 0.1, DECK + 0.17], 0, -0.05);
      brace(f, [l, DECK + 0.13], [r, DECK + 0.88], 0.055, [-0.05, -0.02]);
      brace(f, [l, DECK + 0.88], [r, DECK + 0.13], 0.055, [-0.045, -0.015]);
    }

  for (const u of [1.2, 2.4, long - 0.07])
    prop(rail, [u, -0.07], [-0.4, 7.1], 0.06);

  prop(e, [open, -0.07], [-0.4, 7.1], 0.06);

  // Clear sheets on white bars.
  b.use(0x9c9c9c);
  rail.block([-0.1, long + 0.1], [7.1, 7.16], 0.1, -open);
  b.use(TRIM);

  for (let i = 0; i <= 5; i++) {
    const u = (long * i) / 5;
    rail.block([u - 0.04, u + 0.04], [7.1, 7.22], 0.12, -open);
  }

  rail.block([-0.1, long + 0.1], [7.06, 7.2], 0.16, 0.1);
}

/** A hipped roof with its ridge in the iron's paint, not the gutters'. */
function hip(
  e: Elevation,
  gable: { middle: number; top: number; pitch: number; reach: number },
  ridge: Span,
  eaves: Span
) {
  hipped(e, gable, ridge, eaves, SHEET);
  e.b.use(RIB);
  const { middle, top } = gable;
  e.block(
    [middle - 0.1, middle + 0.1],
    [top - 0.08, top + 0.06],
    ridge[1] + 0.02,
    ridge[0] - 0.02
  );
}

/** The long roof by the drive, and those that come off it side by side. */
function roofs(b: ModelBuilder) {
  const front = new Elevation(b, plan(0, 0), plan(WING, 0));
  hip(
    front,
    { middle: 2.5, top: 9.24, pitch: 0.575, reach: 3.02 },
    [-16.45, -2.7],
    [-LONG - 0.47, 0.47]
  );

  // Out to the side, from under the long one.
  const side = new Elevation(b, plan(0, 0), plan(0, LONG));

  for (const [middle, top, reach, ridge, eave] of [
    [5.7, 9.05, 3.27, 8.16, 11.3],
    [9.86, 8.62, 1.75, 9.23, 10.95],
    [13.9, 8.84, 2.65, 6.6, 10.95],
    [17.75, 7.95, 1.72, 7.4, 9.1],
  ])
    hip(
      side,
      { middle, top, pitch: (top - 7.5) / reach, reach },
      [2.6, ridge],
      [2.6, eave]
    );

  const flue: Vec = side.at([12, 8.3, 4.4]);
  b.use(0x8c8c8c);
  b.sides = 8;
  b.cylinder(flue, [flue[0], 9.3, flue[2]], 0.09);
  b.cylinder([flue[0], 9.3, flue[2]], [flue[0], 9.42, flue[2]], 0.15);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  wing(b, glass);
  verandah(b, glass);
  drive(b, glass);
  back(b, glass);
  roofs(b);

  return { solid: b.build(), glass: glass.build() };
}

export const thorndonFireStation: Civic = {
  id: "thorndon-fire-station",
  name: "Old Thorndon Fire Station",
  osm: 222468056,
  site: [1749052.1, 5429194.4, 13.7],
  instead: "building",
  create,
};
