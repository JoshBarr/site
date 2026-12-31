import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { framedSash, pipe } from "./abelSmithParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { footway, fronts, strut } from "./ghuzneeParts";
import { around, patch, post, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { sashes } from "./cubaParts";
import { lamps, plainWindows, returns, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 251 to 255 Cuba Street: shops with two floors of flats over them, built in
// the early 1930s. Cream cement with green sashes, two long balconies with
// rounded ends and curled iron railings, and a parapet like a row of logs.
//
// The council's block is behind it, with its lift tower and roof. The front
// and the big bare south wall are off a letting agent's photo (about 2016),
// and the widths and the back off the council's aerial photos (2022). Satay
// Malaysia was still at the south end in 2024.
//
// Guessed: the shops at the north end, which cars hide, and the depth of the
// balconies.

const CEMENT = 0x8c8c8c;
const STAIN = 0x7c7c7c;
const GREEN = 0x585858;
const OCHRE = 0x707070;
const IRON = 0x3e3e3e;
const BOARD = 0x747474;

const LINE: Place[] = [
  [-4.3, -8],
  [-10, 4.8],
];

const TOP = 13.5;
const LEDGE = 12.92;
const REACH = 2.6;
const EDGE = 4.15;

const WINDOWS = [1.35, 2.98, 4.55, 6.2, 7.75, 9.4, 11.05, 12.65];

const FLOORS: Span[] = [
  [6.35, 8.4],
  [9.75, 11.8],
];

/** The ends of the balconies, and the hatches between their three parts. */
const BALCONY: Span = [2.05, 11.85];
const HATCHES = [5.4, 8.55];
const OUT = 0.95;

const ground = (u: number) => 1.1 + u * 0.014;

/** Uprights rounded to the street, side by side along a wall's top. */
function logs(wall: Elevation, [l, r]: Span) {
  const n = Math.round((r - l) / 0.36);
  const { b } = wall;

  for (let i = 0; i < n; i++) {
    const u = l + ((r - l) * (i + 0.5)) / n;
    const high = TOP + 0.12;
    b.use(i % 3 ? CEMENT : STAIN);
    post(wall, [u, 0], [LEDGE + 0.06, high], 0.145, [-1, -0.5, 0.5, 1]);
    wall.face(
      [
        [u - 0.145, high, -0.2],
        [u + 0.145, high, -0.2],
        [u + 0.145, high, 0],
        [u + 0.07, high, 0.12],
        [u - 0.07, high, 0.12],
        [u - 0.145, high, 0],
      ],
      [0, 1, 0]
    );
  }

  b.use(shade(CEMENT, 0.72));
  patch(wall, [l, r], [LEDGE, TOP], 0.01);
  b.use(CEMENT);
  wall.moulding(
    [l, r],
    [
      [0, LEDGE - 0.1],
      [0.13, LEDGE],
      [0.13, LEDGE + 0.06],
      [0, LEDGE + 0.06],
    ]
  );
}

function windows(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const holes = FLOORS.flatMap((y) =>
    WINDOWS.map((u): Opening => ({ u: around(u, 0.42), y }))
  );

  const strips = [
    [2.25, 4.95],
    [5.7, 8.25],
    [8.95, 11.5],
    [11.85, 13.35],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [4.72, 5.3] }));

  b.use(CEMENT);
  wall.skin([0, length], [4.2, LEDGE], 0, [...strips, ...holes], -0.24);

  for (const hole of holes) {
    framedSash(wall, glass, hole, {
      trim: GREEN,
      paint: GREEN,
      v: -0.11,
      frame: 0.08,
      wide: 0.035,
      out: 0.03,
      sill: 0.03,
      lit: 0.5,
    });

    // The top sash has bars straight across.
    b.use(GREEN);

    for (const share of [0.66, 0.82]) {
      const y = hole.y[0] + (hole.y[1] - hole.y[0]) * share;
      patch(wall, hole.u, around(y, 0.014), -0.077);
    }
  }

  for (const hole of strips)
    sashes(wall, glass, hole, {
      v: -0.11,
      paint: GREEN,
      meet: 0,
      grid: [8, 1],
      lit: 1,
      glow: 0x50,
      frame: 0.06,
    });

  // Rain off the parapet.
  b.use(shade(CEMENT, 0.92));

  for (let i = 0; i < 26; i++) {
    const u = 0.3 + (i * (length - 0.6)) / 25;
    const deep = 0.3 + 0.35 * Math.abs(Math.sin(i * 2.3));
    sheet(
      wall,
      [
        [u - 0.11, LEDGE - 0.08],
        [u + 0.11, LEDGE - 0.08],
        [u, LEDGE - 0.1 - deep],
      ],
      0.012
    );
  }
}

/** Round a balcony's edge from wall to wall, along and out. */
function edge([l, r]: Span, out: number): Span[] {
  const turn = [0, 0.35, 0.7, 1].map((t): Span => {
    const angle = (t * Math.PI) / 2;

    return [0.75 * (1 - Math.cos(angle)), out * Math.sin(angle)];
  });

  return [
    ...turn.map(([u, v]): Span => [l + u, v]),
    ...turn.toReversed().map(([u, v]): Span => [r - u, v]),
  ];
}

/** One long balcony, `y` its floor: its slab, soffits and railing. */
function balcony(wall: Elevation, y: number) {
  const { b } = wall;
  const [l, r] = BALCONY;
  const line = edge(BALCONY, OUT);
  const under = edge([l + 0.08, r - 0.08], OUT - 0.1);

  const facing = (i: number): Span => {
    const [p, q] = [line[i - 1], line[i]];

    return [p[1] - q[1], q[0] - p[0]];
  };

  b.use(CEMENT);
  wall.face(
    line.map(([u, v]) => [u, y, v] as const),
    [0, 1, 0]
  );

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const [s, t] = [under[i - 1], under[i]];
    const [x, z] = facing(i);

    b.use(STAIN);
    wall.face(
      [
        [p[0], y - 0.11, p[1]],
        [q[0], y - 0.11, q[1]],
        [q[0], y, q[1]],
        [p[0], y, p[1]],
      ],
      [x, 0, z]
    );
    wall.face(
      [
        [s[0], y - 0.22, s[1]],
        [t[0], y - 0.22, t[1]],
        [q[0], y - 0.11, q[1]],
        [p[0], y - 0.11, p[1]],
      ],
      [x, -0.5, z]
    );
  }

  b.use(0x747474);
  wall.face(
    under.map(([u, v]) => [u, y - 0.22, v] as const),
    [0, -1, 0]
  );

  // Under it, three trays that slope back to the wall.
  b.use(0x828282);

  for (const [from, to] of [
    [l + 0.35, HATCHES[0] - 0.3],
    [HATCHES[0] + 0.3, HATCHES[1] - 0.3],
    [HATCHES[1] + 0.3, r - 0.35],
  ])
    wall.moulding(
      [from, to],
      [
        [0, y - 0.62],
        [0.3, y - 0.52],
        [OUT - 0.16, y - 0.21],
      ]
    );

  // The railing: bars that curl over at their heads, in turns.
  const [foot, head] = [y + 0.1, y + 1.02];
  const rail = edge([l + 0.05, r - 0.05], OUT - 0.06);
  b.use(IRON);

  for (let i = 1; i < rail.length; i++) {
    const [p, q] = [rail[i - 1], rail[i]];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [x, z] = facing(i);
    const n = Math.max(1, Math.round(length / 0.17));

    const spot = (t: number, up: number) =>
      [p[0] + (q[0] - p[0]) * t, up, p[1] + (q[1] - p[1]) * t] as const;

    for (const height of [foot, head])
      for (const way of [1, -1])
        wall.face(
          [
            spot(0, height - 0.022),
            spot(1, height - 0.022),
            spot(1, height + 0.022),
            spot(0, height + 0.022),
          ],
          [x * way, 0, z * way]
        );

    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const [half, over] = [0.011 / length, (0.75 * 0.17) / length];
      const spring = head - 0.17;
      wall.face(
        [
          spot(t - half, foot),
          spot(t + half, foot),
          spot(t + half, spring),
          spot(t - half, spring),
        ],
        [x, 0, z]
      );
      wall.face(
        [
          spot(t - half, spring),
          spot(t + half, spring),
          spot(t + over + half, head - 0.02),
          spot(t + over - half * 2, head - 0.02),
        ],
        [x, 0, z]
      );
    }
  }
}

/** A ladder on the wall from one hatch down to the next thing under it. */
function ladder(wall: Elevation, u: number, [low, high]: Span) {
  const v = 0.2;
  wall.b.use(shade(CEMENT, 0.86));

  for (const side of [-0.19, 0.19])
    wall.block([u + side - 0.015, u + side + 0.015], [low, high], v, v - 0.03);

  for (let y = low + 0.25; y < high; y += 0.3)
    patch(wall, around(u, 0.19), around(y, 0.014), v - 0.01);
}

/** A flat canopy hung on stays, in front of the shops. */
function canopy(wall: Elevation) {
  const { b, length } = wall;
  const along: Span = [0, length + 0.1];
  b.use(0x5a5a5a);
  wall.block(along, [EDGE - 0.22, EDGE + 0.02], REACH);
  b.use(0x828282);
  wall.face(
    [
      [along[0], EDGE + 0.03, 0],
      [along[1], EDGE + 0.03, 0],
      [along[1], EDGE + 0.03, REACH],
      [along[0], EDGE + 0.03, REACH],
    ],
    [0, 1, 0]
  );

  // Painted panels along its edge, iron between them and a frill below.
  const parts = 6;

  for (let i = 0; i < parts; i++) {
    const [l, r] = [i, i + 1].map((k) => (k * along[1]) / parts);
    b.use(0x929292);
    wall.block(
      [l, l + 0.5],
      [EDGE - 0.3, EDGE + 0.2],
      REACH + 0.09,
      REACH - 0.1
    );
    b.use(BOARD);
    wall.block([l + 0.5, r], [EDGE - 0.12, EDGE + 0.14], REACH + 0.05, REACH);
  }

  b.use(0xa0a0a0);
  wall.row([0, 9.3], [EDGE - 0.28, EDGE - 0.12], REACH + 0.04, 0.17, 0.09);

  b.use(0x4c4c4c);

  for (const u of [1, 3.5, 6, 8.6, 11, 13.3])
    strut(wall, [u - 0.35, 5.62, 0.02], [u, EDGE + 0.1, REACH - 0.15], 0.022);

  // The restaurant's boards: one on the edge, one at the corner, one below.
  const boards: [Elevation, Span, Span, number][] = [
    [wall, [9.35, 11.6], [EDGE + 0.02, EDGE + 0.86], REACH + 0.12],
    [
      new Elevation(b, wall.place(along[1], REACH), wall.place(along[1], 0.1)),
      [0, 2.45],
      [EDGE - 0.02, EDGE + 0.8],
      0.06,
    ],
    [wall, [9.45, 11.6], [3.28, 3.82], 1.5],
  ];

  for (const [on, u, y, v] of boards) {
    b.use(0xa6a6a6);
    on.block(u, y, v, v - 0.08);
    on.face(
      [
        [u[0], y[0], v - 0.08],
        [u[1], y[0], v - 0.08],
        [u[1], y[1], v - 0.08],
        [u[0], y[1], v - 0.08],
      ],
      [0, 0, -1]
    );
  }

  lamps(wall, [0.5, 13.5], EDGE - 0.22, 1.2, 2.3);
}

function shops(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  const row = (
    along: Span,
    tone: number,
    frame: number,
    bays: Parameters<typeof shopRow>[2],
    seed: number
  ) =>
    shopRow(wall, glass, bays, {
      foot: ground,
      top: 3.55,
      up: 4.25,
      tone,
      frame,
      riser: 0.55,
      seed,
      along,
    });

  row(
    [0, 5.1],
    0x5e5e5e,
    0x7c7c7c,
    [
      { u: [0.3, 1.9], across: 1 },
      { u: [2.05, 2.95], door: true, across: 1 },
      { u: [3.1, 4.9], across: 1 },
    ],
    251
  );
  row(
    [5.1, 10],
    0x848484,
    0x5c5c5c,
    [
      { u: [5.3, 6.05], dark: true },
      { u: [6.5, 8.35], across: 1 },
      { u: [8.6, 9.5], door: true, across: 1 },
    ],
    253
  );
  row(
    [10, length],
    0x5c5c5c,
    0x4c4c4c,
    [
      { u: [10.35, 11.2], door: true, across: 1 },
      { u: [11.7, 13.65], across: 1, show: "tables" },
    ],
    255
  );

  // A grille over the passage.
  b.use(0x5a5a5a);
  wall.row([5.32, 6.03], [1.2, 3.5], -0.2, 0.1, 0.03);
}

/** The bare wall over the garden next door, with a frame for a hoarding. */
function south(wall: Elevation) {
  const { b, length } = wall;
  // The flats don't go as far back as the shops do.
  const far = 10.75;
  const out = 0.1;
  b.use(OCHRE);
  patch(wall, [0, far], [4.4, LEDGE + 0.1], out);
  b.use(0x9a9a9a);
  patch(wall, [0, length], [-0.4, 4.4], out);
  logs(new Elevation(b, wall.place(0, out), wall.place(far - 1.9, out)), [
    0,
    far - 1.9,
  ]);
  b.use(0x989898);
  wall.block([0.25, 6.1], [9.85, 12.7], out + 0.12, out);
  b.use(0x868686);
  patch(wall, [0.4, 5.95], [10, 12.55], out + 0.132);
  b.use(shade(OCHRE, 0.9));
  pipe(wall, far - 0.3, [1, 12.6], out);
}

/** The back over the shops' yard: steel windows either side of the stairs. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  plainWindows(
    new Elevation(b, [-0.35, 9.02], [5.14, -3.14]),
    glass,
    FLOORS.flatMap(([low, high]) =>
      [
        [0.75, 1.85],
        [3.05, 4.5],
        [8.95, 10.6],
        [11.85, 12.95],
      ].map(([l, r]): Opening => ({ u: [l, r], y: [low + 0.4, high - 0.05] }))
    ),
    { paint: 0x8c8c8c, sill: 0x808080, meet: 0.68, across: 2 }
  );

  // The stairs' landings are open, behind solid balustrades.
  const stairs = new Elevation(b, [2.3, 4.8], [3.8, 1.3]);
  b.use(0x3e3e3e);
  patch(stairs, [0.9, 3.1], [5.7, 13.1], 0.04);
  b.use(0x606060);

  for (const y of [7.55, 10.9]) stairs.block([0.05, 3.7], [y, y + 1], 0.1);
  b.use(CEMENT);
  stairs.block([0.05, 3.7], [12.98, 13.2], 0.08);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;

  windows(wall, glass);
  logs(wall, [0, length]);

  for (const y of [6.02, 9.42]) balcony(wall, y);

  for (const u of HATCHES) {
    ladder(wall, u, [6.05, 9.2]);
    ladder(wall, u, [4.2, 5.8]);
  }

  canopy(wall);
  shops(wall, glass);
  returns(wall, CEMENT, [0, TOP]);
  south(new Elevation(b, wall.place(length, 0), [2.5, 10.4]));
  back(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba251: Civic = {
  id: "cuba-251",
  name: "251 to 255 Cuba Street",
  osm: 254754237,
  site: [1748559.5, 5426857.9, 14.7],
  gone: [{ outline: footway(LINE, 3.8), high: 4.6 }],
  create,
};
