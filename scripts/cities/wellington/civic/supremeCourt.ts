import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// The Supreme Court: Warren and Mahoney's glass box of 2010 behind a bronze
// screen of rātā and pōhutukawa branches, and beside it Pierre Finch Martineau
// Burrows' High Court of 1881, stuccoed to look like stone.
//
// The council's block has the screen as a solid wall. That's left out, and
// this has the screen in its place, with the glass and the oval courtroom you
// see through it, the columns, steps and plinth under it, and the glass ring
// on the roof. On the old court it's the pilasters, pediments, arches and
// cornices.
//
// The screen's size, its eighty-eight panels and the columns are off the
// council's photos of each side, and its pattern is a likeness, off photos by
// the architects and the Courts of New Zealand, with one on Wikimedia Commons
// from the tower across the road. The old court's fronts are off the same, and
// its less seen sides follow them. What's in the glass box is guessed but for
// the oval courtroom.

const BRONZE = 0x767676;
const LEAF = 0x828282;
const RAIL = 0x5e5e5e;
const COPPER = 0x6a6a6a;
const COLUMN = 0xbcbcbc;
const PLINTH = 0x5c5c5c;
const STEP = 0x7a7a7a;
const IRON = 0x3c3c3c;
const SILVER = 0xbebebe;
const STUCCO = 0xa4a4a4;
const SHADE = 0x8a8a8a;
const JOINT = 0x6a6a6a;
const VOID = 0x3e3e3e;

const BOX: Look = { tone: 0.05, day: 0.62, night: 0.2, mesh: 0 };

/** A side of the site, metres along the council's photo of it from its left. */
interface Side {
  right: Place;
  from: number;
}

const NORTHWEST: Side = { right: [-0.8283658, 0.5601876], from: 21.159 };
const SOUTHEAST: Side = { right: [0.828592, -0.559853], from: 25.942 };
const NORTHEAST: Side = { right: [-0.5588102, -0.8292956], from: 40.449 };
const SOUTHWEST: Side = { right: [0.5592816, 0.8289777], from: 51.997 };

/** The screen's four sides: where each starts, and how far out it is. */
const SCREEN: readonly (readonly [Side, start: number, out: number])[] = [
  [NORTHWEST, 0, 51.9],
  [NORTHEAST, 49.45, 21.1],
  [SOUTHEAST, 4.1, -9.1],
  [SOUTHWEST, 0, 21.9],
];

const LONG = 43.05;
const PANELS = 22;
const PANEL = LONG / PANELS;

/** The screen's foot and top, and how far in the glass is behind it. */
const FOOT = 4.95;
const TOP = 12.95;
const INSET = 1.25;
const EAVE = 10.35;

/** Where the steps are, along the front. */
const DOORWAY: Span = [13.6, 28.6];

/** The floor under it, and the ground. */
const FLOOR = 1.1;
const GROUND = -0.35;

function along(b: ModelBuilder, { right, from }: Side) {
  const at = (s: number): Place => [
    right[0] * (s - from),
    right[1] * (s - from),
  ];

  return new Elevation(b, at(0), at(90));
}

// One panel of the screen, over and over: trunks, and branches that lean across
// them all one way, closer together low down. How wide each is, then metres
// along the panel and up it.
const STEMS: readonly (readonly [wide: number, ...line: Span[]])[] = [
  [0.18, [0.1, 0], [0.06, 8]],
  [0.14, [0.72, 0], [0.8, 8]],
  [0.19, [1.42, 0], [1.38, 8]],
  [0.2, [1.3, 0], [1.16, 3.9], [0.26, 8]],
  [0.17, [1.88, 0], [1.72, 4.6], [0.94, 8]],
  [0.17, [0.98, 0], [0.8, 2.2], [0.05, 5.7]],
  [0.16, [0.34, 0], [0.42, 5.3]],
  [0.14, [1.62, 0], [1.56, 5.5]],
  [0.14, [0.5, 0], [1.08, 4.3]],
];

const LEAVES: readonly (readonly [along: number, up: number, down: number])[] =
  [
    [1.55, 1.6, 0.1],
    [0.3, 2.9, -0.08],
    [1.3, 4.5, 0.1],
    [0.45, 5.85, 0.06],
    [1.1, 6.5, -0.08],
    [1.7, 7.2, 0.07],
  ];

/** The bronze branches in front of the glass, with the sky behind their tops. */
function screen(e: Elevation, start: number, out: number) {
  const { b } = e;
  const held = (u: number) => Math.min(Math.max(u, 0), LONG) + start;

  for (let panel = 0; panel < PANELS; panel++) {
    const u = panel * PANEL;

    STEMS.forEach(([wide, ...stem], k) => {
      const v = out + (k % 3) * 0.05 - 0.05;
      const half = wide / 2;
      b.use(k % 2 ? BRONZE : BRONZE - 0x0a0a0a, 0x181818);

      for (let i = 1; i < stem.length; i++) {
        const [p, q] = [stem[i - 1], stem[i]];

        e.face(
          [
            [held(u + p[0] - half), FOOT + p[1], v],
            [held(u + p[0] + half), FOOT + p[1], v],
            [held(u + q[0] + half), FOOT + q[1], v],
            [held(u + q[0] - half), FOOT + q[1], v],
          ],
          [0, 0, 1]
        );
      }
    });

    // Twigs between them, flat to the street.
    b.use(LEAF);

    for (const [w, y, slope] of LEAVES)
      e.face(
        [
          [held(u + w - 0.24), FOOT + y - slope, out + 0.09],
          [held(u + w + 0.24), FOOT + y + slope, out + 0.09],
          [held(u + w + 0.18), FOOT + y + slope + 0.12, out + 0.09],
          [held(u + w - 0.18), FOOT + y - slope + 0.12, out + 0.09],
        ],
        [0, 0, 1]
      );
  }

  // Rails hold it, at its foot and its top and where the roof meets it.
  b.use(RAIL);

  for (const [y, high] of [
    [FOOT - 0.06, 0.1],
    [EAVE - 0.05, 0.16],
    [TOP - 0.04, 0.08],
  ])
    e.block([start, start + LONG], [y, y + high], out + 0.04, out - 0.1);
}

/** The storey behind the screen: its glass, and lamps by its ceiling. */
function upstairs(
  e: Elevation,
  glass: PaneBuilder,
  start: number,
  out: number
) {
  const { b } = e;
  const v = out - INSET;
  const [l, r] = [start + INSET, start + LONG - INSET];
  const stations = straight(e.place(l, v), e.place(r, v), PANELS);

  for (let i = 0; i < PANELS; i++)
    glass.bay(stations[i], stations[i + 1], {
      bay: i,
      off: 0,
      foot: [FOOT, FOOT],
      head: [EAVE, EAVE],
      sill: FOOT,
      rise: 1.8,
      lookAt: BOX,
    });

  b.use(0x808080, 0xffffff);

  for (let i = 0; i < 9; i++)
    e.face(
      [
        [l + 1.6 + i * 4.5, EAVE - 0.12, v - 1.2],
        [l + 3.4 + i * 4.5, EAVE - 0.12, v - 1.2],
        [l + 3.4 + i * 4.5, EAVE - 0.12, v - 1.45],
        [l + 1.6 + i * 4.5, EAVE - 0.12, v - 1.45],
      ],
      [0, -1, 0]
    );

  // Its ceiling, and the edge of its floor over the glass downstairs.
  b.use(0x9a9a9a, 0x5a5a5a);
  e.face(
    [
      [l, EAVE - 0.08, v],
      [r, EAVE - 0.08, v],
      [r - 12, EAVE - 0.08, v - 12],
      [l + 12, EAVE - 0.08, v - 12],
    ],
    [0, -1, 0]
  );
  b.use(0x5a5a5a, 0x303030);
  e.face(
    [
      [l, FOOT, v],
      [r, FOOT, v],
      [r - 12, FOOT, v - 12],
      [l + 12, FOOT, v - 12],
    ],
    [0, 1, 0]
  );
}

/** Pale round columns under the screen, on a dark stone plinth. */
function downstairs(
  e: Elevation,
  start: number,
  out: number,
  reach: number,
  way?: Span
) {
  const { b } = e;
  b.use(COLUMN, 0x303030);

  // One on the corner, which the next side shares, and four along from it.
  for (const u of [0.75, 9.55, 17.35, 25.15, 32.95]) {
    const [x, z] = e.place(start + u, out - 0.75);

    b.loft(
      [FLOOR - 0.1, FOOT - 0.05].map((y) =>
        Array.from({ length: 10 }, (_, k): Vec => {
          const angle = (k / 10) * Math.PI * 2;

          return [x + Math.cos(angle) * 0.42, y, z + Math.sin(angle) * 0.42];
        })
      ),
      { caps: false }
    );
  }

  // Lamps in the ceiling by the glass.
  b.use(0x808080, 0xffffff);

  for (let i = 0; i < 11; i++)
    e.face(
      [
        [start + 2.2 + i * 3.9, FOOT - 0.08, out - 0.75],
        [start + 3.5 + i * 3.9, FOOT - 0.08, out - 0.75],
        [start + 3.5 + i * 3.9, FOOT - 0.08, out - 1.05],
        [start + 2.2 + i * 3.9, FOOT - 0.08, out - 1.05],
      ],
      [0, -1, 0]
    );

  b.use(PLINTH);

  // The front's goes on round both corners.
  const past = way ? reach : 0.6;
  const [l, r] = [start - past, start + LONG + past];

  const lengths: Span[] = way
    ? [
        [l, way[0]],
        [way[1], r],
      ]
    : [[l, r]];

  for (const span of lengths)
    e.block(span, [GROUND - 0.6, FLOOR], out + reach, out - INSET - 0.1);
}

/** The way in: steps up to a dark frame round the doors, and the arms. */
function entrance(e: Elevation, out: number) {
  const { b } = e;
  const [l, r] = DOORWAY;
  const steps = 8;
  const drop = (FLOOR - GROUND + 0.1) / steps;
  b.use(STEP);
  e.face(
    [
      [l, FLOOR, out - INSET],
      [r, FLOOR, out - INSET],
      [r, FLOOR, out + 0.2],
      [l, FLOOR, out + 0.2],
    ],
    [0, 1, 0]
  );

  for (let i = 0; i < steps; i++) {
    const [near, far] = [out + 0.2 + 0.36 * i, out + 0.56 + 0.36 * i];
    const top = FLOOR - drop * (i + 1);

    e.moulding(
      [l, r],
      [
        [far, top],
        [near, top],
        [near, top + drop],
      ],
      false
    );
  }

  // Walls end the plinth either side of them, with a rail down the middle bays.
  b.use(IRON);

  for (const u of [17.6, 24.6])
    e.b.cylinder(
      e.at([u, FLOOR + 0.95, out + 0.1]),
      e.at([u, GROUND + 0.9, out + 3.1]),
      0.03
    );

  // The dark frame, and its name over the doors.
  const [u, v] = [21.1, out - INSET];

  e.block([u - 3.4, u + 3.4], [3.65, 4.05], v + 0.7, v);
  e.block([u - 3.4, u - 3.05], [FLOOR, 3.65], v + 0.7, v);
  e.block([u + 3.05, u + 3.4], [FLOOR, 3.65], v + 0.7, v);

  b.use(SILVER);
  e.letters("SUPREME COURT OF NEW ZEALAND", [u, 3.76, v + 0.71], 0.17, {
    flat: true,
  });

  arms(e, u, 5.35, out + 0.16);
}

/** The coat of arms, as a likeness: a shield, its crown, and who hold it. */
function arms(e: Elevation, u: number, y: number, v: number) {
  const { b } = e;
  b.use(SILVER, 0x303030);
  e.shape(
    [
      [u, y],
      [u + 0.32, y + 0.25],
      [u + 0.32, y + 0.8],
      [u - 0.32, y + 0.8],
      [u - 0.32, y + 0.25],
    ],
    v + 0.08,
    v
  );
  e.shape(
    [
      [u - 0.2, y + 0.86],
      [u + 0.2, y + 0.86],
      [u + 0.24, y + 1.1],
      [u, y + 1.24],
      [u - 0.24, y + 1.1],
    ],
    v + 0.08,
    v
  );

  for (const edge of [-1, 1]) {
    e.shape(
      [
        [u + edge * 0.42, y + 0.1],
        [u + edge * 0.68, y + 0.1],
        [u + edge * 0.62, y + 0.95],
        [u + edge * 0.44, y + 0.95],
      ],
      v + 0.08,
      v
    );
    e.disc(u + edge * 0.53, y + 1.07, 0.11, v + 0.08, { sides: 6 });
  }
}

/** The oval courtroom through the glass, and its ring of glass and cone on the roof. */
function courtroom(b: ModelBuilder) {
  const [x, z] = [-15, -21.8];
  const [c, s] = [Math.cos(Math.PI / 3), Math.sin(Math.PI / 3)];

  // Longest from north to south and a little west, across the box.
  const at = (long: number, short: number, y: number, t: number): Vec => {
    const [p, q] = [Math.cos(t) * long, Math.sin(t) * short];

    return [x + p * c - q * s, y, z + p * s + q * c];
  };

  const ring = (long: number, short: number, y: number, n: number) =>
    Array.from({ length: n }, (_, i) =>
      at(long, short, y, (i / n) * Math.PI * 2)
    );

  b.use(COPPER, 0x282828);
  b.loft([ring(9.4, 7.6, FOOT, 28), ring(9.4, 7.6, EAVE, 28)], { caps: false });

  const parts = 40;

  const [outer, inner] = [
    ring(11, 9.3, 11.12, parts),
    ring(7.5, 6.1, 11.56, parts),
  ];

  const [shoulder, top] = [
    ring(4.5, 3.3, 13.52, parts),
    ring(4.4, 3.2, 14.1, parts),
  ];

  const under: Vec = [x, 6, z];

  for (let i = 0; i < parts; i++) {
    const j = (i + 1) % parts;
    b.use(0x545454, 0x181818);
    b.quad(under, outer[i], outer[j], inner[j], inner[i]);
    b.use(COPPER);
    b.quad(under, inner[i], inner[j], shoulder[j], shoulder[i]);

    // A pale bar between each pane and the next.
    const [t, half] = [(i / parts) * Math.PI * 2, 0.008];
    b.use(0xa0a0a0);
    b.quad(
      under,
      at(11, 9.3, 11.16, t - half),
      at(11, 9.3, 11.16, t + half),
      at(7.5, 6.1, 11.6, t + half),
      at(7.5, 6.1, 11.6, t - half)
    );

    if (i % 2) continue;
    const k = (i + 2) % parts;
    b.use(0x949494);
    b.quad(under, shoulder[i], shoulder[k], top[k], top[i]);
    b.use(0x4e4e4e, 0x181818);
    b.triangle(under, top[i], top[k], [x, 14.62, z]);
  }
}

/** A front of the old court: its windows' middles, upstairs and down. */
interface Front {
  side: Side;
  wall: readonly [from: number, to: number, out: number];
  upper?: readonly number[];
  lower?: readonly number[];
  /** Pilasters upstairs. */
  orders?: readonly number[];
  /** Its doors' openings. */
  doors?: readonly Opening[];
  /** Whether its ground floor's windows are here, and not the bake's. */
  glazed?: boolean;
  /** Whether the ground floor's in front of this, or stands alone. */
  storeys?: "both" | "upper" | "lower";
}

const FRONTS: readonly Front[] = [
  {
    side: NORTHEAST,
    wall: [21.5, 36.7, 18.42],
    upper: [24, 29.05, 34.3],
    lower: [23.85, 26.55, 31.7, 34.35],
    doors: [{ u: [28.5, 29.85], y: [1.2, 3.82] }],
    glazed: true,
    orders: [22.15, 22.95, 25.2, 26, 27.35, 30.75, 32.15, 32.95, 35.4, 36.15],
  },
  {
    side: NORTHEAST,
    wall: [0, 16.4, 19.42],
    lower: [2.95, 6.6, 8.65, 10.65, 14.5],
    storeys: "lower",
  },
  {
    side: NORTHEAST,
    wall: [16.4, 21.5, 15.22],
    lower: [18, 20.05],
    storeys: "lower",
  },
  {
    side: NORTHEAST,
    wall: [3.4, 21, 7.42],
    upper: [6.5, 10.5, 14.5, 17.95, 20],
    orders: [4, 8.5, 12.5, 16.3],
    storeys: "upper",
  },
  {
    side: NORTHEAST,
    wall: [38.4, 47.4, 14.42],
    lower: [40.5, 42.75, 45],
    storeys: "lower",
  },
  {
    side: SOUTHEAST,
    wall: [18.2, 45.3, 40.47],
    lower: [20, 31.35, 35.2, 37.4, 41.65],
    doors: [
      { u: [23.1, 24], y: [0.6, 3.7] },
      { u: [25, 26.7], y: [0, 3.6] },
      { u: [27.7, 28.6], y: [0.6, 3.7] },
    ],
    storeys: "lower",
  },
  {
    side: SOUTHEAST,
    wall: [18.1, 33.2, 37.05],
    upper: [20.5, 30.95],
    orders: [18.6, 19.2, 32.1, 32.7],
    storeys: "upper",
  },
  {
    side: SOUTHEAST,
    wall: [11.8, 18.1, 36.82],
    lower: [14, 16.1],
    storeys: "lower",
  },
  {
    side: SOUTHEAST,
    wall: [0, 8.1, 19.26],
    lower: [2.85, 5.85],
    storeys: "lower",
  },
  {
    side: SOUTHEAST,
    wall: [7.4, 18.2, 19],
    upper: [9.45, 11.5, 14.8, 16.85],
    orders: [7.85, 13.15, 17.85],
    storeys: "upper",
  },
  {
    side: SOUTHEAST,
    wall: [33.4, 44.2, 19.05],
    upper: [36.55, 39.9, 41.9],
    orders: [34.1, 34.8, 38.1, 38.7, 43.7],
    storeys: "upper",
  },
  {
    side: SOUTHWEST,
    wall: [55.7, 71.2, 26.02],
    lower: [58.05, 60.55, 62.95, 68.2],
    storeys: "lower",
  },
  {
    side: SOUTHWEST,
    wall: [56, 70.9, 18.7],
    upper: [58.5, 63.45, 68.6],
    orders: [56.5, 57.2, 59.8, 60.5, 66.5, 67.2, 69.8, 70.5],
    storeys: "upper",
  },
  {
    side: SOUTHWEST,
    wall: [71.2, 88.8, 14.1],
    lower: [72.6, 74.5, 77.95, 81.85, 85.65],
    storeys: "lower",
  },
  {
    side: SOUTHWEST,
    wall: [71, 89, 7.88],
    upper: [74.55, 77.95, 81.95, 85.85],
    orders: [72.4, 76.25, 79.95, 83.9, 88],
    storeys: "upper",
  },
  {
    side: SOUTHWEST,
    wall: [45.1, 53.8, 13.64],
    lower: [47.3, 49.65, 52],
    storeys: "lower",
  },
  {
    side: NORTHWEST,
    wall: [2.8, 13.2, -3.75],
    storeys: "upper",
    orders: [3.4, 8, 12.6],
  },
  {
    side: NORTHWEST,
    wall: [29.5, 39.7, -3.92],
    storeys: "upper",
    orders: [30.1, 34.6, 39.1],
  },
];

/** A wall's stucco, round its windows, where the council's has none to show. */
function stuccoed(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  holes: readonly Opening[]
) {
  e.b.use(SHADE);

  const levels = [...new Set([low, high, ...holes.flatMap(({ y }) => [...y])])]
    .filter((y) => y >= low && y <= high)
    .toSorted((p, q) => p - q);

  for (let i = 1; i < levels.length; i++) {
    const [foot, top] = [levels[i - 1], levels[i]];

    const cuts = holes
      .flatMap(({ u, y }) =>
        y[0] < top - 0.01 && y[1] > foot + 0.01 ? [u] : []
      )
      .toSorted((p, q) => p[0] - q[0]);

    let from = l;

    for (const [start, end] of [...cuts, [r, r]]) {
      if (start > from)
        e.face(
          [
            [from, foot, v],
            [start, foot, v],
            [start, top, v],
            [from, top, v],
          ],
          [0, 0, 1]
        );

      from = end;
    }
  }
}

/** A window's round head, over the part of it that was read, and its arch. */
function arched(
  e: Elevation,
  u: number,
  v: number,
  radius: number,
  spring: number
) {
  const { b } = e;

  const curve = (by: number) =>
    [0, 1, 2, 3, 4].map((i): Span => {
      const angle = Math.PI - (i / 4) * Math.PI;

      return [u + Math.cos(angle) * by, spring + Math.sin(angle) * by];
    });

  b.use(VOID);
  e.face(
    curve(radius).map(([w, y]) => [w, y, v + 0.045]),
    [0, 0, 1]
  );
  b.use(STUCCO);
  const [near, far] = [curve(radius), curve(radius + 0.26)];

  for (let i = 1; i < near.length; i++)
    e.face(
      [near[i - 1], near[i], far[i], far[i - 1]].map(([w, y]) => [
        w,
        y,
        v + 0.07,
      ]),
      [0, 0, 1]
    );

  e.block(
    [u - 0.13, u + 0.13],
    [spring + radius, spring + radius + 0.5],
    v + 0.16,
    v,
    "hung"
  );
}

function front(
  b: ModelBuilder,
  glass: PaneBuilder,
  {
    side,
    wall,
    upper = [],
    lower = [],
    orders = [],
    doors: ways = [],
    glazed = false,
    storeys = "both",
  }: Front
) {
  const e = along(b, side);
  const [l, r, v] = wall;

  const ledge = ([low, high]: Span, out: number) =>
    e.moulding(
      [l, r],
      [
        [v, low],
        [v + out, low + out * 0.6],
        [v + out, high],
        [v, high + 0.02],
      ]
    );

  b.use(STUCCO);

  if (storeys !== "upper") {
    ledge([5.35, 5.72], 0.3);
    ledge([3.5, 3.66], 0.06);

    const windows = lower.map((u): Opening => ({
      u: [u - 0.5, u + 0.5],
      y: [2.45, 4.1],
    }));

    if (glazed) {
      stuccoed(e, [l, r], [-0.6, 5.62], v + 0.02, [...windows, ...ways]);

      for (const window of windows)
        e.glaze(glass, window, { v: v + 0.07, across: 1, rise: 0.8 });

      b.use(VOID);

      for (const { u, y } of ways)
        e.face(
          [
            [u[0], y[0], v + 0.02],
            [u[1], y[0], v + 0.02],
            [u[1], y[1], v + 0.02],
            [u[0], y[1], v + 0.02],
          ],
          [0, 0, 1]
        );
    }

    const gaps = [
      ...lower.map((u): Span => [u - 0.75, u + 0.75]),
      ...ways.map(({ u }): Span => [u[0] - 0.2, u[1] + 0.2]),
    ].toSorted((p, q) => p[0] - q[0]);

    // The joints between its blocks.
    b.use(JOINT);

    for (const y of [1.6, 2.15, 2.7, 3.2, 4.1, 4.65]) {
      let from = l;

      for (const [start, end] of [...gaps, [r, r] as const]) {
        if (y > 1.9 || end === r)
          e.face(
            [
              [from, y, v + 0.035],
              [start, y, v + 0.035],
              [start, y + 0.05, v + 0.035],
              [from, y + 0.05, v + 0.035],
            ],
            [0, 0, 1]
          );

        from = y > 1.9 ? end : l;
      }
    }

    for (const u of lower) arched(e, u, v, 0.5, 4.08);
  }

  if (storeys === "lower") return;

  ledge([6.55, 6.85], 0.16);
  ledge([11.28, 11.5], 0.12);
  e.row([l, r], [12, 12.26], v + 0.24, 0.66, 0.32);

  for (const u of orders) {
    e.block([u - 0.24, u + 0.24], [6.85, 10.7], v + 0.16, v, "upright");
    e.moulding(
      [u - 0.3, u + 0.3],
      [
        [v + 0.12, 10.65],
        [v + 0.3, 11.1],
        [v + 0.3, 11.28],
      ]
    );
  }

  for (const u of upper) {
    e.block([u - 0.95, u + 0.95], [9.56, 9.72], v + 0.34, v, "hung");
    e.shape(
      [
        [u - 0.95, 9.72],
        [u + 0.95, 9.72],
        [u, 10.22],
      ],
      v + 0.34,
      v
    );

    for (const edge of [-1, 1])
      e.face(
        [
          [u + edge * 0.7 - 0.14, 7.1, v + 0.06],
          [u + edge * 0.7 + 0.14, 7.1, v + 0.06],
          [u + edge * 0.7 + 0.14, 9.56, v + 0.06],
          [u + edge * 0.7 - 0.14, 9.56, v + 0.06],
        ],
        [0, 0, 1]
      );
  }
}

/** A gable over the middle of a front, with carving in it and a shell on top. */
function pediment(
  e: Elevation,
  [l, r]: Span,
  [low, peak]: Span,
  v: number,
  wall: number
) {
  const { b } = e;
  const u = (l + r) / 2;
  b.use(STUCCO);
  e.face(
    [
      [l + 0.5, low, wall],
      [r - 0.5, low, wall],
      [u, peak - 0.2, wall],
    ],
    [0, 0, 1]
  );

  for (const edge of [l, r])
    e.face(
      [
        [edge, low - 0.05, v],
        [u, peak - 0.05, v],
        [u, peak - 0.36, v],
        [edge, low - 0.32, v],
      ],
      [0, 0, 1]
    );

  // Figures lie either side of one that stands.
  for (const [w, y, wide, high] of [
    [0, 0.95, 0.3, 0.62],
    [-0.75, 0.62, 0.55, 0.26],
    [0.75, 0.62, 0.55, 0.26],
    [-1.75, 0.4, 0.5, 0.16],
    [1.75, 0.4, 0.5, 0.16],
  ])
    e.shape(
      Array.from({ length: 6 }, (_, i): Span => {
        const angle = ((i + 0.5) / 6) * Math.PI * 2;

        return [
          u + w + Math.cos(angle) * wide,
          low + y + Math.sin(angle) * high,
        ];
      }),
      wall + 0.16,
      wall
    );

  // The shell, ribbed, on scrolls.
  const rim = Array.from({ length: 8 }, (_, i): Span => {
    const angle = Math.PI * (1.08 - (i / 7) * 1.16);

    return [u + Math.cos(angle) * 0.52, peak + 0.62 + Math.sin(angle) * 0.66];
  });

  rim.slice(1).forEach((q, i) => {
    b.use(i % 2 ? STUCCO : SHADE);
    e.shape([rim[i], q, [u, peak - 0.02]], v - 0.1, v - 0.4);
  });
  b.use(STUCCO);

  for (const edge of [-1, 1])
    e.shape(
      [
        [u + edge * 0.25, peak - 0.12],
        [u + edge * 1.5, peak - 0.62],
        [u + edge * 1.2, peak - 0.2],
        [u + edge * 0.5, peak + 0.3],
      ],
      v - 0.12,
      v - 0.4
    );
}

/** The old court's doors: one toward Lambton Quay, and three on Stout Street. */
function doors(b: ModelBuilder) {
  const quay = along(b, NORTHEAST);
  arched(quay, 29.17, 18.42, 0.68, 3.82);
  b.use(STEP);

  for (let i = 0; i < 6; i++)
    quay.moulding(
      [27.6 - i * 0.12, 30.75 + i * 0.12],
      [
        [18.8 + i * 0.32, 1 - i * 0.2],
        [18.8 + i * 0.32, 1.2 - i * 0.2],
        [18.42, 1.2 - i * 0.2],
      ]
    );

  const street = along(b, SOUTHEAST);
  arched(street, 25.85, 40.47, 0.85, 3.72);
  arched(street, 23.55, 40.47, 0.45, 3.72);
  arched(street, 28.15, 40.47, 0.45, 3.72);

  // The hall's own columns stand behind them, under its gable.
  stuccoed(street, [21.5, 29.9], [5.9, 12.34], 37.8, [
    { u: [24.65, 25.8], y: [8.35, 10.55] },
  ]);
  b.use(STUCCO);
  street.block([21.3, 30], [6.55, 6.85], 38, 37.82);

  for (const u of [21.75, 22.45, 23.6, 24.2, 27.1, 27.7, 28.85, 29.55]) {
    street.block([u - 0.22, u + 0.22], [6.85, 11.5], 38.02, 37.82, "upright");
    street.moulding(
      [u - 0.3, u + 0.3],
      [
        [37.96, 11.4],
        [38.16, 11.85],
        [38.16, 12.05],
      ]
    );
  }
}

/** The parapet's openwork, along the single storeys. */
function balustrades(b: ModelBuilder) {
  for (const [side, l, r, v] of [
    [SOUTHEAST, 18.6, 45, 40.5],
    [SOUTHWEST, 56, 70.9, 26.1],
    [NORTHEAST, 0.4, 16, 19.5],
  ] as const) {
    const e = along(b, side);
    b.use(SHADE);

    for (let u = l + 0.6; u < r - 1.6; u += 2.4)
      e.row([u, u + 1.5], [5.95, 6.4], v, 0.3, 0.15);
  }
}

/** Strips round the box, for the block's solid screen. */
const solid = SCREEN.map(([{ right, from }, start, out]) => {
  const at = (s: number, v: number): Place => [
    right[0] * (s - from) - right[1] * v,
    right[1] * (s - from) + right[0] * v,
  ];

  return {
    outline: [
      at(start - 0.6, out - 0.35),
      at(start + LONG + 0.6, out - 0.35),
      at(start + LONG + 0.6, out + 0.5),
      at(start - 0.6, out + 0.5),
    ],
    high: 14,
  };
});

export const supremeCourt: Civic = {
  id: "supremeCourt",
  name: "Supreme Court of New Zealand",
  osm: 62153142,
  site: [1748819.7, 5428607.1, 2.1],
  gone: solid,
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    for (const [side, start, out] of SCREEN) {
      const e = along(b, side);
      screen(e, start, out);
      upstairs(e, glass, start, out);
      downstairs(
        e,
        start,
        out,
        side === SOUTHEAST ? 0.4 : 2.9,
        side === NORTHWEST ? DOORWAY : undefined
      );
    }

    entrance(along(b, NORTHWEST), SCREEN[0][2]);
    courtroom(b);

    for (const wall of FRONTS) front(b, glass, wall);

    doors(b);
    pediment(along(b, NORTHEAST), [24.2, 33.6], [12.6, 14.8], 19.14, 18.5);
    pediment(along(b, SOUTHEAST), [21, 30.3], [12.6, 14.4], 38.24, 37.86);
    pediment(along(b, SOUTHWEST), [58.8, 68.2], [12.6, 14.85], 19.54, 18.8);
    balustrades(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
