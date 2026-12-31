import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch } from "./officeFronts";
import { flat, type Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { mullions, shopRow, strip } from "./willisParts";

// Press Hall, up a lane off Willis Street: the newspaper's printing hall of
// 1923, five floors of white concrete frame with great steel windows, done up
// in 2018 with a food hall in the bottom of it.
//
// No photo of the outside from the ground turned up. The frame, the windows,
// the braces behind them and the other walls were measured off the council's
// photos from the air (2022); the skylights, the ducts on the roof and the
// tables in the courtyard are from its aerial photo of 2025; and the tall
// ground floor is from photos inside it by its builders (2018).
//
// Guessed: the glass doors on the courtyard, the windows' small panes, and
// which bays have braces, as only some of them can be seen.

const FRAME = 0xc0c0c0;
const EDGE = 0xcacaca;
const WALL = 0xbababa;
const BRACE = 0x464646;
const STEEL = 0x484848;
const RUST = 0x7c7c7c;
const DUCT = 0x9a9a9a;
const TIMBER = 0x7a7a7a;
const LAMP = 0x808080;

const COURT = -7.5;

/** The middles of the frame's columns, and its beams, along the courtyard. */
const COLUMNS = [0.3, 2.8, 7.65, 12.45, 17.3, 22.05, 26.85, 31.4];
const BEAMS = [11.25, 8.15, 4.95, 1.75, -1.55];

function courtyard(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [11.6, 14.4], [24.3, -14.6]);
  const { length } = e;

  // The frame, over one sheet of steel windows to a bay.
  const bays = COLUMNS.slice(1).map((u, i): Span => [
    COLUMNS[i] + 0.28,
    u - 0.28,
  ]);

  BEAMS.slice(0, -1).forEach((beam, floor) => {
    const y: Span = [BEAMS[floor + 1] + 0.3, beam - 0.3];

    bays.forEach((u, i) => {
      strip(e, glass, u, y, {
        v: 0.08,
        panes: Math.round((u[1] - u[0]) / 0.75),
        rooms: 1,
        rise: 0.86,
        lit: 0.4,
        seed: 11 + floor * 9 + i,
      });

      // Dark steel braces cross behind the glass in every other bay.
      if (i % 2 === 0) return;

      b.use(BRACE);
      const down = (floor + i) % 4 < 2;

      e.band(
        [
          [u[0], down ? y[1] - 0.3 : y[0]],
          [u[1], down ? y[0] : y[1] - 0.3],
        ],
        0.3,
        0.13,
        0.09,
        false
      );
    });
  });

  b.use(EDGE);

  for (const y of BEAMS)
    e.block([0, length], [y - 0.3, y + 0.3], y === BEAMS[0] ? 0.42 : 0.3, 0);

  b.use(FRAME);

  for (const u of COLUMNS)
    e.block(
      [Math.max(0, u - 0.28), Math.min(length, u + 0.28)],
      [COURT - 0.8, 11],
      0.36,
      0,
      "upright"
    );

  // The food hall: tall glass, with doors in the middle bays.
  bays.forEach((u, i) => {
    if (i === 0) return;

    shopRow(e, glass, [u], [COURT + 0.05, -4.75], {
      seed: 61 + i,
      wide: 1.1,
      frame: STEEL,
    });
    strip(e, glass, u, [-4.65, -1.85], {
      v: 0.06,
      panes: 4,
      rooms: 1,
      rise: 0.94,
      lit: 1,
      glow: 0xa8,
      seed: 71 + i,
    });
    b.use(STEEL);
    e.block(u, [-4.8, -4.6], 0.16, 0.02);
  });
  b.use(WALL);
  patch(e, bays[0], [COURT - 0.8, -1.8], 0.06);
  b.use(LAMP, 0xffffff);

  for (const u of COLUMNS.slice(1, -1))
    e.block(around(u, 0.09), [-4.3, -3.95], 0.5, 0.36);

  // The top floor steps back behind a ledge.
  const top = new Elevation(b, [10.2, 15.1], [23.7, -15.4]);

  const wide: Span[] = [
    [14.2, 18.6],
    [19.1, 23.6],
    [24, 28.3],
    [28.8, 33],
  ];

  b.use(FRAME);
  top.skin(
    [13.6, top.length],
    [11.7, 17.14],
    0.12,
    wide.map((u): Opening => ({ u, y: [12.6, 15.35] })),
    0.02
  );
  patch(top, [0, 4.4], [11.7, 17.14], 0.05);
  wide.forEach((u, i) =>
    strip(top, glass, u, [12.6, 15.35], {
      v: 0.07,
      panes: 5,
      rooms: 1,
      rise: 0.92,
      lit: 0.5,
      seed: 91 + i,
    })
  );
  b.use(EDGE);
  bar(top, [13.6, top.length], [16.95, 17.2], 0.2, -0.3);
  bar(top, [13.6, top.length], [12.35, 12.6], 0.2, 0.1);
}

/** The side over the car park: white walls, and a tall panel of old steel. */
function carPark(b: ModelBuilder, glass: PaneBuilder) {
  // It's in two parts, one a little further out, either side of the panel.
  for (const [p, q, windows] of [
    [[23.8, -15.4], [15.8, -18.9], [{ u: [1.75, 3.4], y: [13.9, 15.9] }]],
    [
      [8.4, -21.7],
      [0.4, -25.3],
      [
        { u: [2.25, 7.25], y: [13.3, 15.2] },
        { u: [0.3, 4.75], y: [9.9, 11.25] },
      ],
    ],
  ] satisfies [Place, Place, Opening[]][]) {
    const e = new Elevation(b, p, q);
    b.use(WALL);
    e.skin([0, e.length], [2, 17.12], 0.08, windows, -0.04);
    ends(e, [0, e.length], [2, 17.12], 0.08, -0.6);

    windows.forEach(({ u, y }, i) =>
      strip(e, glass, u, y, {
        v: 0.03,
        panes: Math.round((u[1] - u[0]) / 0.85),
        rooms: 1,
        lit: 0.5,
        seed: 111 + i + p[0],
      })
    );
    b.use(EDGE);

    for (const { u, y } of windows)
      bar(e, [u[0] - 0.1, u[1] + 0.1], [y[0] - 0.14, y[0]], 0.18, 0);

    bar(e, [0, e.length], [16.95, 17.2], 0.16, -0.3);
  }

  const panel = new Elevation(b, [15.2, -17.5], [7.9, -20.8]);
  const { length } = panel;

  strip(panel, glass, [0.1, length - 0.1], [14.3, 17.5], {
    v: 0.08,
    panes: 7,
    rooms: 2,
    rise: 1.6,
    lit: 0.6,
    seed: 121,
  });
  b.use(RUST);
  patch(panel, [0, length], [2, 14.3], 0.05);
  b.use(STEEL);
  mullions(panel, [0, length], [2, 14.3], 7, 0.08, 0.09);
  bar(panel, [0, length], [14.2, 14.4], 0.16, 0);
  bar(panel, [0, length], [17.5, 17.95], 0.2, -0.3);
}

/**
 * A glass lantern on the roof, `high` m up at its first side and `low` at the
 * one across from it: a kerb, and dark panes in pale bars.
 */
function skylight(
  b: ModelBuilder,
  [p, q, r, s]: readonly [Place, Place, Place, Place],
  high: number,
  low: number
) {
  const at = (from: Place, to: Place, t: number): Place => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
  ];

  // How far each corner is from the first side says how high it is.
  const way: Place = [s[0] - p[0], s[1] - p[1]];
  const deep = way[0] ** 2 + way[1] ** 2;

  const height =
    (over = 0) =>
    (x: number, z: number) =>
      high +
      ((low - high) * ((x - p[0]) * way[0] + (z - p[1]) * way[1])) / deep +
      over;

  b.use(STEEL);

  for (const [from, to] of [
    [q, p],
    [r, q],
    [s, r],
    [p, s],
  ] satisfies [Place, Place][]) {
    const e = new Elevation(b, from, to);
    e.face(
      [
        [0, 16.55, 0],
        [e.length, 16.55, 0],
        [e.length, height()(...to), 0],
        [0, height()(...from), 0],
      ],
      [0, 0, 1]
    );
  }

  b.use(0x3a3a3a);
  flat(b, [p, q, r, s], height());
  b.use(0x8a8a8a);

  for (const [a, c, d, f, parts] of [
    [p, q, s, r, 7],
    [p, s, q, r, 4],
  ] satisfies [Place, Place, Place, Place, number][])
    for (let i = 0; i <= parts; i++) {
      const t = (i / parts) * 0.985;

      flat(
        b,
        [at(a, c, t), at(a, c, t + 0.015), at(d, f, t + 0.015), at(d, f, t)],
        height(0.03)
      );
    }
}

/** The skylights, the ducts and coolers, and the courtyard's tables. */
function outside(b: ModelBuilder) {
  // The nearer one goes on up from the glass over the car park.
  skylight(
    b,
    [
      [7.6, -20.9],
      [15.48, -17.43],
      [13.46, -12.85],
      [5.58, -16.33],
    ],
    18,
    17.64
  );
  skylight(
    b,
    [
      [-0.11, -3.55],
      [7.77, -0.07],
      [5.6, 4.83],
      [-2.27, 1.36],
    ],
    17.79,
    17.4
  );

  b.use(DUCT);

  for (const [p, q, wide, high] of [
    [[-14.5, 9.2], [-6, 13], 0.5, 0.9],
    [[-6, 13], [-5, 10.6], 0.5, 0.9],
    [[-0.5, 14.6], [6.2, 17.6], 0.45, 0.7],
    [[-11.5, 2.4], [-7.6, 0.4], 0.8, 1.3],
    [[-13.2, 6.4], [-11.6, 3.2], 0.5, 1],
  ] satisfies [Place, Place, number, number][]) {
    const e = new Elevation(b, p, q);
    e.block([0, e.length], [16.6, 16.6 + high], wide, -wide);
    e.face(
      [
        [0, 16.6, -wide],
        [e.length, 16.6, -wide],
        [e.length, 16.6 + high, -wide],
        [0, 16.6 + high, -wide],
      ],
      [0, 0, -1]
    );
  }

  // Long tables with benches, where the lane widens under the frame.
  for (const [x, z] of [
    [18.6, 4.6],
    [16.9, 7.4],
    [15.9, 10],
  ]) {
    const e = new Elevation(b, [x - 0.4, z + 0.9], [x + 0.4, z - 0.9]);
    const { length } = e;
    b.use(TIMBER);

    for (const [v, y, half] of [
      [0, COURT + 0.75, 0.36],
      [0.75, COURT + 0.45, 0.13],
      [-0.75, COURT + 0.45, 0.13],
    ])
      e.block([0, length], [y - 0.06, y], v + half, v - half);

    b.use(STEEL);

    for (const u of [0.3, length - 0.3])
      e.block(around(u, 0.04), [COURT, COURT + 0.7], 0.8, -0.8, "upright");
  }
}

/** The windows over the next roof to the south-west, and on the other side. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-17, 11], [10.5, 23]);

  const windows = [
    [7.1, 9.7],
    [11.2, 13.4],
    [14.6, 16.6],
    [18.2, 20.6],
  ].map(([l, r]): Opening => ({ u: [l, r], y: [13.1, 15] }));

  b.use(WALL);
  e.skin([0, e.length], [9.5, 17.12], 0.08, windows, -0.04);
  windows.forEach(({ u, y }, i) =>
    strip(e, glass, u, y, { v: 0.03, panes: 3, rooms: 1, seed: 131 + i })
  );
  b.use(EDGE);
  bar(e, [0, e.length], [16.95, 17.2], 0.16, -0.3);
  ends(e, [0, e.length], [9.5, 17.12], 0.08);

  // The low wing behind, whose wall is over the car park too.
  const wing = new Elevation(b, [0.3, -25.1], [-9.5, -29.6]);
  b.use(WALL);
  patch(wing, [0, wing.length], [1, 12.2], 0.05);
  b.use(EDGE);
  bar(wing, [0, wing.length], [12, 12.3], 0.16, -0.3);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  courtyard(b, glass);
  carPark(b, glass);
  back(b, glass);
  outside(b);

  return { solid: b.build(), glass: glass.build() };
}

export const pressHall: Civic = {
  id: "press-hall",
  name: "Press Hall",
  osm: 1147208193,
  site: [1748595, 5427743.8, 11.6],
  create,
};
