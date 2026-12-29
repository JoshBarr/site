import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Penthouse on Ohiro Road in Brooklyn: the Vogue of 1939, an Art Deco
// picture theatre in blue, cream and red. A square tower between two ribbed
// bays with rounded corners, a tall fin down it with the name on both sides,
// and a long canopy over the way in.
//
// The council's 2022 model has the tower, its bays and the wings. It has the
// canopy as a solid box down to the footpath, which is left out for this one
// with a wall behind it, and the stair on the north side as a wedge, left out
// for a stair. Where the fin, the slots and the bands go, and the dark fascia
// with its lettering, was measured off the council's aerial photos (2022). The
// rest is off photos on Cinema Treasures (from both ends of the front, about
// 2008, and two of the 1970s) and Cinemas of New Zealand.
//
// Guessed: how far things stand out, what the two small signs on the fascia
// say, which are too small to read, that the shop front is as it was about
// 2008, as street trees hide it now, and what's lit after dark.

const BLUE = 0x7c7c7c;
const PALE = 0x929292;
const TRIM = 0x5c5c5c;
const CREAM = 0xa0a0a0;
const WHITE = 0xacacac;
const RED = 0x505050;
const GOLD = 0x949494;
const WALL = 0x8a8a8a;
const DADO = 0x3c3c3c;
const DARK = 0x3a3a3a;
const TIMBER = 0x545454;
const LAMP_OFF = 0x808080;
const LAMP = 0xffffff;

const DOWN = -1.6;

/** The front of the tower's face, and of the wings, which are set back. */
const TOWER = 0.26;
const NORTH_WING = -3.24;
const SOUTH_WING = -3.38;

const FIN = 8.03;

const CANOPY: Span = [0.3, 15.95];
const FASCIA: Span = [3.92, 4.6];
const REACH = 3.05;

/** The way in, up two steps, and how far back its doors are. */
const RECESS: Span = [6.25, 9.35];
const DOORS = -1.15;
const FLOOR = 0.42;

const around = (u: number, half: number): Span => [u - half, u + half];

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A flat lid or ceiling, `facing` up or down. */
const lid = (
  wall: Elevation,
  [l, r]: Span,
  [back, v]: Span,
  y: number,
  facing: number
) =>
  wall.face(
    [
      [l, y, back],
      [r, y, back],
      [r, y, v],
      [l, y, v],
    ],
    [0, facing, 0]
  );

/** A wall that runs back from the front, seen from one side of it or other. */
const across = (wall: Elevation, u: number, [back, v]: Span, side: -1 | 1) =>
  side < 0
    ? new Elevation(wall.b, wall.place(u, back), wall.place(u, v))
    : new Elevation(wall.b, wall.place(u, v), wall.place(u, back));

/** The tower's face: a slot each side of the fluted white middle. */
function tower(wall: Elevation) {
  const { b } = wall;
  const span: Span = [5.1, 11.12];
  const [foot, top]: Span = [4.6, 11.04];
  const slot: Span = [9.02, 9.6];

  const slots: Opening[] = [
    { u: [5.95, 6.95], y: slot },
    { u: [9.1, 10.1], y: slot },
  ];

  b.use(BLUE);
  wall.skin(span, [foot, top], TOWER, slots, 0.11);

  for (const side of [-1, 1] as const) {
    const u = side < 0 ? span[0] : span[1];

    const edge = across(wall, u, [side < 0 ? -0.42 : -0.3, TOWER], side);

    patch(edge, [0, edge.length], [foot, top], 0);
  }

  // The slots' outer ends are round, and there's a pale board across each.
  for (const [i, { u }] of slots.entries()) {
    b.use(BLUE);

    const end = u[i];
    const inward = i ? -1 : 1;
    const middle = (slot[0] + slot[1]) / 2;

    for (const up of [-1, 1]) {
      const arc = Array.from({ length: 5 }, (_, k) => {
        const angle = (Math.PI / 8) * k;

        return [
          end + inward * 0.29 * (1 - Math.cos(angle)),
          middle + up * 0.29 * Math.sin(angle),
        ] as const;
      });

      for (let k = 1; k < arc.length; k++)
        wall.face(
          [
            [end, middle + up * 0.29, TOWER],
            [...arc[k - 1], TOWER],
            [...arc[k], TOWER],
          ],
          [0, 0, 1]
        );
    }

    b.use(DARK);
    patch(wall, u, [slot[1] - 0.2, slot[1]], 0.12);
    b.use(WHITE);
    patch(wall, u, [slot[0], slot[1] - 0.2], 0.12);
    b.use(TRIM);
    patch(wall, u, [slot[0] + 0.17, slot[0] + 0.19], 0.125);
  }

  // The white middle: two ribs each side that go on up past the top.
  b.use(WHITE);
  patch(wall, [7.1, 8.96], [foot, top], TOWER + 0.02);

  for (const side of [-1, 1]) {
    for (const [near, far, out, high] of [
      [0.92, 1.18, 0.16, 11.42],
      [0.8, 0.92, 0.1, 11.34],
      [0.5, 0.56, 0.07, 11.04],
    ]) {
      const [p, q] = [FIN + side * near, FIN + side * far];

      wall.block(
        [Math.min(p, q), Math.max(p, q)],
        [foot, high],
        TOWER + out,
        high > top ? -0.1 : TOWER,
        "all"
      );
    }

    b.use(DARK);
    patch(
      wall,
      around(FIN + side * 0.65, 0.14),
      [slot[1] - 0.12, slot[1]],
      TOWER + 0.03
    );
    b.use(WHITE);
  }

  b.use(TRIM);

  const [l, r] = span;

  for (const part of [
    [l - 0.08, FIN - 1.18],
    [FIN + 1.18, r + 0.08],
  ] satisfies Span[])
    wall.block(part, [top - 0.06, top + 0.1], TOWER + 0.08, -0.45);
}

/** The fin's outline in three steps, each [out from the wall, up]. */
const STEPS: Span[][] = [
  [
    [0, 6.25],
    [1.12, 6.25],
    [1.24, 6.32],
    [1.32, 6.46],
    [1.32, 11.4],
    [1.26, 11.66],
    [1.1, 11.86],
    [0.86, 11.95],
    [0.6, 11.94],
    [0, 11.7],
  ],
  [
    [0, 5.5],
    [0.7, 5.5],
    [0.82, 5.56],
    [0.88, 5.7],
    [0.88, 6.25],
    [0, 6.25],
  ],
  [
    [0, 4.7],
    [0.62, 4.7],
    [0.62, 5.5],
    [0, 5.5],
  ],
];

/** The fin: red plates either side of a gold edge, and the name down both. */
function fin(wall: Elevation) {
  const { b } = wall;
  const half = 0.31;
  const span: Span = [TOWER, TOWER + 1.32];

  for (const side of [-1, 1] as const) {
    const plate = across(wall, FIN + side * half, span, side);

    const turned = (points: readonly Span[]) =>
      points.map(([out, y]): Span => [side < 0 ? out : plate.length - out, y]);

    b.use(RED);

    for (const step of STEPS) plate.shape(turned(step), 0, -0.13);

    // Over the tower's top it reaches back.
    plate.shape(
      turned([
        [-0.4, 11],
        [0, 11],
        [0, 11.7],
        [-0.4, 11.5],
      ]),
      0,
      -0.13
    );

    const middle = side < 0 ? 0.72 : plate.length - 0.72;

    b.use(0xc4c4c4);
    plate.block(around(middle, 0.27), [7.3, 10.75], 0.03);
    b.use(DARK);

    for (const [i, letter] of [..."PENTHOUSE"].entries())
      plate.letters(letter, [middle, 10.4 - i * 0.366, 0.035], 0.25, {
        weight: 0.2,
        depth: 0.01,
        flat: true,
      });

    // Half the gold edge, standing out a little, with a groove down its middle.
    b.use(GOLD);

    const core = across(wall, FIN + side * 0.18, span, side);

    for (const step of STEPS)
      core.shape(
        turned(step.map(([out, y]): Span => [out ? out + 0.05 : 0, y])),
        0,
        -0.15
      );
  }
}

/** A ribbed bay beside the tower, round its corner and back along its side. */
function bay(wall: Elevation, side: -1 | 1) {
  const { b } = wall;

  const [near, far, front, back, radius, top] =
    side < 0
      ? [5.14, 4.09, -0.37, -3.3, 0.62, 10.86]
      : [11.06, 11.82, -0.2, -3.42, 0.62, 10.77];

  const line = (out: number): Span[] => [
    [near, front + out],
    ...Array.from({ length: 7 }, (_, i): Span => {
      const angle = (Math.PI * i) / 12;

      return [
        far - side * radius + side * Math.sin(angle) * (radius + out),
        front - radius + Math.cos(angle) * (radius + out),
      ];
    }),
    [far + side * out, back],
  ];

  const strip = (low: Span[], high: Span[], foot: number, head: number) => {
    for (let i = 1; i < low.length; i++) {
      const [p, q, r, s] = [low[i - 1], low[i], high[i], high[i - 1]];

      wall.face(
        [
          [p[0], foot, p[1]],
          [q[0], foot, q[1]],
          [r[0], head, r[1]],
          [s[0], head, s[1]],
        ],
        [side * (p[1] - q[1]), (foot - head) * 0.01, side * (q[0] - p[0])]
      );
    }
  };

  // Each rib slopes out from the wall over it to a sharp lower edge.
  const ribs = Array.from({ length: 8 }, (_, i) => 10.2 - i * 0.69);
  let from = top;

  for (const y of [...ribs, 4.6]) {
    b.use(CREAM);
    strip(line(0), line(0), y + 0.07, from);

    if (y > 4.7) {
      b.use(PALE);
      strip(line(0.07), line(0), y, y + 0.07);
      b.use(TRIM);
      strip(line(0), line(0), y - 0.03, y);
      from = y - 0.03;
    }
  }

  b.use(CREAM);
  wall.face(
    [...line(0), [near, back] as const].map(([u, v]) => [u, top, v] as const),
    [0, 1, 0]
  );
}

/** A wing: pale blue boards, and a cream frieze between three red lines. */
function wing(wall: Elevation, span: Span, v: number, foot: number) {
  const { b } = wall;

  b.use(PALE);
  patch(wall, span, [foot, 9.13], v);
  b.use(BLUE);

  for (let i = 1; i < 5; i++)
    patch(
      wall,
      around(span[0] + ((span[1] - span[0]) * i) / 5, 0.025),
      [foot, 9.1],
      v + 0.01
    );

  frieze(wall, span, v);
}

function frieze(wall: Elevation, span: Span, v: number) {
  const { b } = wall;

  b.use(CREAM);
  patch(wall, span, [9.13, 10.26], v);
  b.use(RED);

  for (const y of [9.1, 9.66, 10.18])
    wall.block(span, [y, y + 0.09], v + 0.07, v);
}

/** The ground floor's roof and north side, and the coping along its top. */
function foyer(wall: Elevation) {
  const { b } = wall;
  const north = across(wall, 0.2, [-3.3, 0], -1);

  b.use(WALL);
  patch(north, [0, north.length], [DOWN, 4.7], 0);
  lid(wall, [0.2, 4.2], [-3.3, 0.1], 4.7, 1);
  lid(wall, [4.1, 5.2], [-0.8, 0.1], 4.7, 1);

  // The wall in front of the lower roof on the south side.
  wall.block([11.1, 15.44], [4.15, 4.76], 0, -0.16);

  b.use(TRIM);
  north.block([0, north.length + 0.4], [4.66, 4.84], 0.1, -0.12);
  wall.block([0.1, 15.52], [4.66, 4.84], 0.42, -0.02);
}

/** The canopy: a thin slab with a dark fascia, and tubes along its ceiling. */
function canopy(wall: Elevation) {
  const { b } = wall;
  const [low, high] = FASCIA;
  const [l, r] = CANOPY;

  b.use(WALL);
  lid(wall, CANOPY, [0, REACH], high - 0.04, 1);
  b.use(WALL, 0x484848);
  lid(wall, CANOPY, [0, REACH], low, -1);

  b.use(0x424242);
  wall.block(CANOPY, FASCIA, REACH, REACH - 0.12);

  const ends = ([-1, 1] as const).map((side) =>
    across(wall, side < 0 ? l : r, [0, REACH], side)
  );

  for (const end of ends) end.block([0, end.length], FASCIA, 0, -0.12);

  b.use(WHITE);
  wall.block(
    [l - 0.03, r + 0.03],
    [high, high + 0.07],
    REACH + 0.04,
    REACH - 0.2
  );

  for (const end of ends)
    end.block([0, end.length], [high, high + 0.07], 0.04, -0.2);

  b.use(0xc4c4c4, 0x202020);
  wall.letters("CINEMA & CAFE", [8.05, 4.09, REACH + 0.01], 0.34, {
    weight: 0.18,
    depth: 0.01,
    flat: true,
  });

  for (const u of [3.4, 12.6])
    wall.letters("PENTHOUSE", [u, 4.14, REACH + 0.01], 0.24, {
      weight: 0.2,
      depth: 0.01,
      flat: true,
    });

  // Ribs across the ceiling, as wide as its sheets.
  b.use(TRIM, 0x141414);

  for (let u = 1.9; u < 15; u += 1.75)
    wall.block(around(u, 0.03), [low - 0.03, low], REACH - 0.14, 0, "hung");

  b.use(LAMP_OFF, LAMP);

  for (const u of [2.8, 6.3, 9.8, 13.3])
    wall.block(around(u, 0.6), [low - 0.11, low - 0.05], 1.55, 1.47, "hung");

  // Rods from the wall's coping hold it up.
  b.use(TRIM);

  for (const u of [1.2, 4.5, 7.8, 11.1, 14.4])
    b.cylinder(wall.at([u, 4.8, 0.4]), wall.at([u, high, 1.5]), 0.025);
}

/** A poster behind glass in a black frame, with a light in it. */
function poster(wall: Elevation, [l, r]: Span, [low, high]: Span, v = 0) {
  const { b } = wall;

  b.use(DARK);
  wall.block([l, r], [low, high], v + 0.09, v);
  b.use(0x8c8c8c, 0x8c8c8c);
  patch(wall, [l + 0.1, r - 0.1], [low + 0.42, high - 0.16], v + 0.095);
  b.use(0x646464, 0x585858);
  patch(wall, [l + 0.1, r - 0.1], [low + 0.12, low + 0.38], v + 0.095);
}

/** A shop window or a door's light, lit from inside after dark. */
function pane(wall: Elevation, glass: PaneBuilder, hole: Opening, v: number) {
  const { b } = wall;
  const [l, r] = hole.u;

  wall.glaze(glass, hole, { v, across: 1, lit: 1, glow: 0xf4, seed: l });
  b.use(WHITE);
  wall.block([l, r], [hole.y[0], hole.y[0] + 0.07], v + 0.06, v - 0.04);
  wall.block([l, r], [hole.y[1] - 0.07, hole.y[1]], v + 0.06, v - 0.04, "hung");

  for (const u of [l + 0.035, r - 0.035])
    wall.block(around(u, 0.035), hole.y, v + 0.06, v - 0.04, "upright");
}

/** What's under the canopy: a shop at the north end, and the way in. */
function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const windows: Opening[] = [
    { u: [0.95, 2], y: [1.42, 3.36] },
    { u: [3.05, 4.1], y: [1.36, 3.36] },
    { u: [4.15, 5.15], y: [1.36, 3.36] },
  ];

  const door: Opening = { u: [2.12, 2.94], y: [DOWN, 3.36] };

  b.use(WALL, 0x1c1c1c);
  wall.skin(
    [0.2, 15.44],
    [DOWN, 4.7],
    0,
    [...windows, door, { u: RECESS, y: [DOWN, 4.12] }],
    -0.3
  );

  for (const hole of windows) pane(wall, glass, hole, -0.1);

  // The shop's red door, a pane from top to bottom, with a light over it.
  const [l, r] = door.u;

  b.use(RED);
  patch(wall, door.u, [DOWN, 2.72], -0.28);
  pane(wall, glass, { u: door.u, y: [2.76, 3.36] }, -0.24);
  pane(wall, glass, { u: [l + 0.13, r - 0.13], y: [0.95, 2.55] }, -0.22);

  b.use(DADO);

  for (const span of [
    [0.2, 2.08],
    [2.98, RECESS[0]],
    [RECESS[1], 10.3],
  ] satisfies Span[])
    wall.block(span, [DOWN, 1.3], 0.04);

  poster(wall, [5.3, 6.12], [1.5, 3.1]);
  poster(wall, [9.46, 10.22], [1.5, 3.1]);
  b.use(WHITE);
  wall.block([10.42, 10.92], [1.55, 2.42], 0.06);
  b.use(0x6c6c6c);
  patch(wall, [10.47, 10.87], [1.6, 2.37], 0.065);

  for (const u of [11.75, 13.1, 14.55])
    poster(wall, around(u, 0.56), [1.22, 3.06]);

  b.use(TRIM);
  wall.block([10.3, 15.44], [DOWN, -0.05], 0.05);

  wayIn(wall, glass);
}

/** Two pairs of red doors, boards over them, and two steps up. */
function wayIn(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = RECESS;

  b.use(WALL, 0x383838);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ] as const) {
    const cheek = across(wall, u, [DOORS, 0], side);

    patch(cheek, [0, cheek.length], [DOWN, 4.12], 0);
  }

  lid(wall, RECESS, [DOORS, 0], 4.12, -1);
  b.use(CREAM, 0x444444);
  patch(wall, RECESS, [2.72, 4.12], DOORS);
  b.use(WALL, 0x242424);
  wall.row([l + 0.1, r - 0.1], [2.76, 4.12], DOORS + 0.01, 0.24, 0.03);

  b.use(0x747474);
  wall.block(RECESS, [DOWN, FLOOR], 0, DOORS);
  wall.block(RECESS, [DOWN, FLOOR - 0.17], 0.32);

  const leaf = (r - l) / 4;

  b.use(RED, 0x0c0c0c);
  patch(wall, RECESS, [FLOOR, 2.72], DOORS + 0.03);
  wall.block(RECESS, [2.62, 2.76], DOORS + 0.12, DOORS, "hung");

  for (let i = 0; i < 4; i++) {
    const [from, to] = [l + leaf * i, l + leaf * (i + 1)];

    const hole: Opening = {
      u: [from + 0.15, to - 0.15],
      y: [FLOOR + 0.3, 2.46],
    };

    wall.glaze(glass, hole, {
      v: DOORS + 0.1,
      across: 1,
      lit: 1,
      glow: 0xe8,
      seed: i,
    });
    b.use(RED, 0x0c0c0c);

    for (const [p, q] of [
      [from + 0.01, from + 0.15],
      [to - 0.15, to - 0.01],
    ])
      wall.block([p, q], [FLOOR, 2.62], DOORS + 0.12, DOORS, "upright");

    wall.block([from, to], [FLOOR, FLOOR + 0.3], DOORS + 0.12, DOORS);
    wall.block([from, to], [2.46, 2.62], DOORS + 0.12, DOORS, "hung");
    b.use(GOLD);
    wall.block(
      i % 2 ? [from + 0.06, from + 0.1] : [to - 0.1, to - 0.06],
      [1.3, 1.75],
      DOORS + 0.17,
      DOORS + 0.12
    );
  }
}

/** The timber stair up the north side to the door of the projection box. */
function stair(wall: Elevation) {
  const { b } = wall;
  const [near, far]: Span = [-0.02, -1];
  const [top, foot]: Span = [-8.1, -2.95];
  const [high, low]: Span = [5.15, 0.55];
  const count = 23;
  const side = across(wall, far, [top - 2.6, foot], -1);

  /** How far up the stair is, `v` out along it. */
  const up = (v: number) =>
    v < top ? high : high + ((low - high) * (v - top)) / (foot - top);

  b.use(TIMBER);

  for (let i = 0; i < count; i++) {
    const v = top + ((foot - top) * i) / count;
    const y = high - ((high - low) * (i + 1)) / (count + 1);

    wall.block([far, near], [y - 0.05, y], v + 0.27, v);
  }

  wall.block([far, near], [high - 0.12, high], top, top - 2.6);

  for (const u of [far, near - 0.06]) {
    const run = across(wall, u, [top - 2.6, foot], -1);
    const from = 2.6;
    const to = run.length;

    // The stringer, then two rails over it.
    for (const [lift, deep] of [
      [-0.3, 0.32],
      [0.5, 0.1],
      [0.95, 0.12],
    ]) {
      run.shape(
        [
          [from, high + lift],
          [to, low + lift],
          [to, low + lift + deep],
          [from, high + lift + deep],
        ],
        0.03,
        -0.03
      );
      run.block([0, from], [high + lift, high + lift + deep], 0.03, -0.03);
    }
  }

  for (const v of [top - 2.55, top, -6.4, -4.7, foot]) {
    const at = v - (top - 2.6);

    side.block(around(at, 0.05), [-0.6, up(v) + 1.08], 0.05, -0.05);
  }
}

const FRONT = [
  [-21.72, -13.79],
  [-23.94, 5.3],
] satisfies [Place, Place];

const plan = new Elevation(new ModelBuilder(), ...FRONT);

/** A box on the front's own plan. */
const box = ([l, r]: Span, [back, out]: Span) => [
  plan.place(l, back),
  plan.place(r, back),
  plan.place(r, out),
  plan.place(l, out),
];

export const penthouseCinema: Civic = {
  id: "penthouseCinema",
  name: "Penthouse Cinema",
  osm: 560650116,
  site: [1747643.2, 5425785, 123.4],
  gone: [
    { outline: box([0.3, 16.1], [-0.7, 3.2]), high: 4.78 },
    { outline: box([-1.4, 0.25], [-11.05, -3.68]), high: 5.45 },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = new Elevation(b, ...FRONT);

    tower(wall);
    fin(wall);

    for (const side of [-1, 1] as const) bay(wall, side);

    wing(wall, [-0.04, 4.12], NORTH_WING, 4.6);
    wing(wall, [11.8, 15.7], SOUTH_WING, 4.15);

    for (const [u, back, v, side] of [
      [-0.04, -4.2, NORTH_WING, -1],
      [15.7, -3.75, SOUTH_WING, 1],
    ] as const) {
      const end = across(wall, u, [back, v], side);

      b.use(WALL);
      patch(end, [0, end.length], [DOWN, 9.13], 0);
      frieze(end, [0, end.length], 0);
    }

    foyer(wall);
    canopy(wall);
    street(wall, glass);
    stair(wall);

    return { solid: b.build(), glass: glass.build() };
  },
};
