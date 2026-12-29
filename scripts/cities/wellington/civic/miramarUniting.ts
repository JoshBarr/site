import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  type Aspect,
  cross,
  facing,
  type Gable,
  lancet,
  pointed,
  slopeAt,
  verge,
} from "./allSaintsHataitai";
import type { Elevation, Opening, Span } from "./elevation";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Miramar Uniting Church on Hobart Street: a brick church with a round end by
// the corner, a white weatherboard hall behind it, and between the two a brick
// gable filled with glass, whose roof is glass as well.
//
// The street front is off the photo on its page at Join My Church. The round
// end, the hall's other sides and the roof are off the council's aerial photos
// of 2022 and 2025. It shut at the end of 2020, so nothing's lit.
//
// The council's block is painted as brick, so the hall's white boards are put
// on here.
//
// Guessed: how the ramp and the steps meet the pavement.

const BRICK = 0x6a6a6a;
const BOARDS = 0xa4a4a4;
const JOINT = 0x888888;
const WHITE = 0xbababa;
const DARK = 0x3a3a3a;
const CROSS = 0x565656;
const CONCRETE = 0x7c7c7c;
const RAIL = 0xb0b0b0;

const DIM = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

const NORTH: Aspect = { from: [23.83, -0.81], right: [-0.9994, 0.034] };
const SOUTH: Aspect = { from: [-7.96, 0.26], right: [0.9995, -0.0326] };
const EAST: Aspect = { from: [0.28, 14.18], right: [-0.0195, -0.9998] };
const WEST: Aspect = { from: [-0.38, -10.3], right: [0.0365, 0.9993] };

const HALL: Gable = { middle: 3.66, top: 6.72, pitch: 0.9, reach: 4 };
const DOORS: Gable = { middle: 10.14, top: 7.68, pitch: 1.17, reach: 3.35 };
const WING: Gable = { middle: 16.25, top: 5.6, pitch: 0.7, reach: 3.2 };
const END: Gable = { middle: 29.75, top: 5.58, pitch: 0.86, reach: 2.25 };

/** White weatherboards over a wall, with the lines between them. */
function boarded(
  e: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  holes: Opening[],
  every = 0.24
) {
  e.b.use(BOARDS);
  e.skin([l, r], [low, high], 0.035, holes);
  e.b.use(JOINT);

  for (let y = low + every; y < high - 0.05; y += every) {
    let from = l;

    const cuts = holes.flatMap((hole) =>
      hole.y[0] < y + 0.02 && hole.y[1] > y ? [hole.u] : []
    );

    for (const [to, next] of [...cuts, [r, r]]) {
      if (to > from)
        e.face(
          [
            [from, y, 0.04],
            [to, y, 0.04],
            [to, y + 0.025, 0.04],
            [from, y + 0.025, 0.04],
          ],
          [0, 0, 1]
        );

      from = next;
    }
  }

  // Each window's frame.
  e.b.use(WHITE);

  for (const hole of holes) {
    e.surround(hole, 0.08, 0.08);
    e.block(
      [hole.u[0] - 0.12, hole.u[1] + 0.12],
      [hole.y[0] - 0.1, hole.y[0]],
      0.13
    );
  }
}

/** The hall's gable on the street: boards each side of a brick panel. */
function hall(b: ModelBuilder) {
  const e = facing(b, NORTH, 10.36);
  const [l, r] = [2.86, 4.6];
  const top = 3.42;

  boarded(e, [0, l], [-0.5, top], [{ u: [1.5, 2.45], y: [1.7, 3.3] }]);
  boarded(e, [r, 7.44], [-0.5, top], [{ u: [4.85, 5.8], y: [1.7, 3.3] }]);

  // The boards over them, cut to the roof's slope.
  for (const [from, to] of [
    [0.05, l],
    [r, 7.4],
  ] satisfies Span[]) {
    b.use(BOARDS);
    e.face(
      [
        [from, top, 0.035],
        [to, top, 0.035],
        [to, slopeAt(HALL, to) - 0.05, 0.035],
        [from, slopeAt(HALL, from) - 0.05, 0.035],
      ],
      [0, 0, 1]
    );
    b.use(JOINT);

    for (let y = top; y < 6; y += 0.24) {
      const half = (HALL.top - 0.1 - y) / HALL.pitch;
      const p = Math.max(from, HALL.middle - half);
      const q = Math.min(to, HALL.middle + half);

      if (q > p + 0.05)
        e.face(
          [
            [p, y, 0.04],
            [q, y, 0.04],
            [q, y + 0.025, 0.04],
            [p, y + 0.025, 0.04],
          ],
          [0, 0, 1]
        );
    }
  }

  b.use(BRICK);
  e.shape(
    [
      [l, -0.5],
      [r, -0.5],
      [r, slopeAt(HALL, r) - 0.1],
      [HALL.middle, HALL.top - 0.1],
      [l, slopeAt(HALL, l) - 0.1],
    ],
    0.12
  );
  b.use(CROSS);
  cross(e, [3.73, 3.45], 2.15, {
    v: 0.22,
    back: 0.1,
    half: 0.11,
    arm: 0.68,
    up: 0.72,
  });
  b.use(WHITE);
  verge(e, HALL, { down: 0.24, wide: 0.24, v: 0.42, back: 0.05 });

  for (const u of [0.06, 7.38])
    e.block([u - 0.06, u + 0.06], [-0.5, 3.4], 0.07, 0, "upright");
}

/** Glass that fills a gable down to `foot`, in panes. */
function filled(
  e: Elevation,
  glass: PaneBuilder,
  gable: Gable,
  half: number,
  foot: number,
  across: number,
  rows: number[]
) {
  const { b } = e;
  const { middle } = gable;
  const at = (u: number) => slopeAt(gable, u);

  b.use(DARK);
  e.face(
    [
      [middle - half, foot, 0.04],
      [middle + half, foot, 0.04],
      [middle + half, at(middle + half), 0.04],
      [middle, gable.top, 0.04],
      [middle - half, at(middle - half), 0.04],
    ],
    [0, 0, 1]
  );

  const stations = straight(
    e.place(middle - half, 0.07),
    e.place(middle + half, 0.07),
    across
  );

  const step = (half * 2) / across;

  for (let i = 0; i < across; i++) {
    const u = middle - half + i * step;

    glass.bay(stations[i], stations[i + 1], {
      bay: 0,
      off: 0,
      foot: [foot, foot],
      head: [at(u), at(u + step)],
      lookAt: DIM,
    });
  }

  b.use(WHITE);

  for (let i = 0; i <= across; i++) {
    const u = middle - half + i * step;

    e.block([u - 0.035, u + 0.035], [foot, at(u)], 0.12, 0.05, "upright");
  }

  for (const y of rows) {
    const reach = Math.min(half, (gable.top - y) / gable.pitch);

    e.block([middle - reach, middle + reach], [y - 0.03, y + 0.03], 0.11, 0.05);
  }

  e.block(
    [middle - half - 0.05, middle + half + 0.05],
    [foot - 0.09, foot],
    0.14
  );
}

/** The way in: glass up to the point of its gable, over a row of doors. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, NORTH, 8.22);
  const { middle } = DOORS;

  // White between the glass and the roof.
  b.use(WHITE);
  e.face(
    [
      [middle - 1.95, 5.2, 0.02],
      [middle + 1.95, 5.2, 0.02],
      [middle, 7.45, 0.02],
    ],
    [0, 0, 1]
  );
  filled(
    e,
    glass,
    { middle, top: 6.95, pitch: 1, reach: 0 },
    1.82,
    3.85,
    5,
    [4.62, 5.4, 6.18]
  );
  verge(e, DOORS, { down: 0.28, wide: 0.28, v: 0.55, back: 0 });

  // The doors' frames: the block has their glass.
  for (let i = 0; i <= 6; i++) {
    const u = 8.25 + i * 0.6;

    e.block([u - 0.05, u + 0.05], [0.95, 3.1], 0.09, 0, "upright");
  }

  e.block([8.2, 11.9], [3.05, 3.15], 0.1);
  e.block([8.2, 11.9], [0.95, 1.08], 0.08);
  e.block([12.25, 12.85], [2, 2.5], 0.06);

  // White bars over its glass roof.
  for (const side of [-1, 1]) {
    b.use(WHITE);

    for (let i = 0; i < 6; i++) {
      const v = -0.3 - i * 0.85;

      e.face(
        [
          [middle, 7.74, v],
          [middle + side * 3.2, 7.74 - 3.2 * DOORS.pitch, v],
          [middle + side * 3.2, 7.74 - 3.2 * DOORS.pitch, v - 0.08],
          [middle, 7.74, v - 0.08],
        ],
        [side, 1, 0]
      );
    }

    for (const k of [0.02, 1.1, 2.15, 3.15]) {
      const [p, q] = [middle + side * k, middle + side * (k + 0.08)];

      // The far end comes to where the roof meets the church's.
      const back = -6.2 + k * 0.95;

      e.face(
        [
          [p, 7.75 - k * DOORS.pitch, 0.3],
          [q, 7.75 - (k + 0.08) * DOORS.pitch, 0.3],
          [q, 7.75 - (k + 0.08) * DOORS.pitch, back],
          [p, 7.75 - k * DOORS.pitch, back],
        ],
        [side, 1, 0]
      );
    }
  }

  // The landing before the doors, its steps and their rails, and the ramp.
  b.use(CONCRETE);
  e.block([7.5, 13.5], [-1, 0.95], 1.75, 0);

  for (let i = 0; i < 4; i++)
    e.block([8.7, 13.1], [-1, 0.64 - i * 0.31], 2.07 + i * 0.32, 1.7);

  e.moulding(
    [13.5, 13.52],
    [
      [0, -1],
      [1.75, -1],
      [1.75, 0.95],
      [0, 0.95],
    ]
  );
  e.face(
    [
      [13.5, 0.95, 0],
      [13.5, 0.95, 1.75],
      [20.5, -0.45, 1.75],
      [20.5, -0.45, 0],
    ],
    [0, 1, 0]
  );
  e.face(
    [
      [13.5, 0.95, 1.75],
      [13.5, -1, 1.75],
      [20.5, -1, 1.75],
      [20.5, -0.45, 1.75],
    ],
    [0, 0, 1]
  );
  b.use(RAIL);

  for (const u of [8.72, 13.08]) {
    const posts: Vec[] = [
      [u, 0.95, 1.6],
      [u, -0.3, 3.05],
    ];

    for (const [at, y, v] of posts)
      e.block([at - 0.025, at + 0.025], [y - 0.1, y + 0.95], v, v - 0.05);

    e.face(
      [
        [u - 0.03, 1.9, 1.55],
        [u + 0.03, 1.9, 1.55],
        [u + 0.03, 0.65, 3.05],
        [u - 0.03, 0.65, 3.05],
      ],
      [0, 1, 0.8]
    );
    e.face(
      [
        [u, 1.9, 1.55],
        [u, 1.84, 1.55],
        [u, 0.59, 3.05],
        [u, 0.65, 3.05],
      ],
      [u < 10 ? -1 : 1, 0, 0]
    );
  }
}

/** The church's own side: two more gables, and the gutter between them. */
function church(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, NORTH, 7.45);
  const { middle } = WING;
  const line = 3.22;
  const reach = (WING.top - line) / WING.pitch;

  // Boards over brick, round one tall window that goes up to the point.
  b.use(BOARDS);
  e.face(
    [
      [Math.max(middle - reach, 13.58), line, 0.03],
      [Math.min(middle + reach, 19.3), line, 0.03],
      [middle, WING.top - 0.05, 0.03],
    ],
    [0, 0, 1]
  );
  b.use(WHITE);
  e.block([middle - 0.94, middle + 0.94], [1.85, 4.3], 0.06);
  filled(
    e,
    glass,
    { middle, top: 5.12, pitch: 0.78, reach: 0 },
    0.84,
    1.98,
    3,
    [3.05, 4.2]
  );
  verge(e, WING, { down: 0.26, wide: 0.26, v: 0.5, back: 0 });

  const end = facing(b, NORTH, 6.69);

  verge(end, END, { down: 0.24, wide: 0.22, v: 0.4, back: 0 });
  end.block([28.95, 30.95], [2.3, 2.42], 0.12);

  for (const u of [29.1, 29.65, 30.18, 30.8])
    end.block([u - 0.05, u + 0.05], [2.4, 3.72], 0.07, 0, "upright");

  const side = facing(b, NORTH, 5.45);

  side.block([19.4, 27.8], [3.36, 3.52], 0.44, 0.1);

  for (const u of [20.8, 23.72, 26.6]) {
    side.block([u - 0.9, u + 0.9], [2.08, 2.18], 0.1);
    side.block([u - 0.95, u - 0.85], [2.18, 3.14], 0.06, 0, "upright");
    side.block([u + 0.85, u + 0.95], [2.18, 3.14], 0.06, 0, "upright");
  }

  // The windows round the altar, one to each side of the round end.
  for (const [aspect, out, u] of [
    [{ from: [-5.12, -4.44], right: [0.7556, 0.655] }, 8.24, 1.1],
    [WEST, 10.95, 7.42],
    [WEST, 11.24, 9.3],
    [WEST, 10.95, 10.95],
    [{ from: [-2.65, 1.93], right: [-0.8076, 0.5898] }, 9.02, 2.85],
    [{ from: [-2.65, 1.93], right: [-0.8076, 0.5898] }, 9.02, 0.75],
  ] satisfies [Aspect, number, number][])
    pointed(facing(b, aspect, out), glass, lancet(u, 0.46, [2.45, 3.5], 0.42), {
      frame: WHITE,
      wide: 0.08,
      v: 0.1,
      sill: 0.1,
    });
}

/** The hall's other sides, in the same boards. */
function sides(b: ModelBuilder) {
  const hole = (l: number, r: number, low: number, high: number): Opening => ({
    u: [l, r],
    y: [low, high],
  });

  boarded(
    facing(b, EAST, 23.78),
    [0.1, 24.8],
    [-0.5, 3.4],
    [
      hole(2.3, 3.3, 2.3, 3.6),
      hole(3.6, 4.6, 2.3, 3.6),
      hole(8.45, 9.45, 2.25, 2.95),
      hole(11.55, 12.5, 2.25, 2.95),
      hole(14.5, 15.4, 2.25, 2.95),
      hole(17.55, 18.5, 2.25, 2.95),
    ],
    0.4
  );
  boarded(
    facing(b, SOUTH, 14.5),
    [13.7, 31.6],
    [-0.5, 3.8],
    [
      hole(18.05, 19.05, 2.09, 3.34),
      hole(20.8, 21.4, 2.24, 3.04),
      hole(21.7, 22.35, 2.24, 3.04),
      hole(22.8, 23.4, 2.24, 3.04),
      hole(24.85, 25.75, 2.34, 3.39),
      hole(27.5, 28.45, 2.34, 3.39),
      hole(30.5, 31.15, 2.39, 2.99),
    ],
    0.4
  );
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  hall(b);
  entrance(b, glass);
  church(b, glass);
  sides(b);

  return { solid: b.build(), glass: glass.build() };
}

export const miramarUniting: Civic = {
  id: "miramarUniting",
  name: "Miramar Uniting Church",
  osm: 398998459,
  site: [1751778.2, 5423935.1, 2.8],
  create,
};
