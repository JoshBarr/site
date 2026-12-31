import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import { BRICK, laps, METAL, paned, WHITE } from "./collegeParts";
import type { Elevation, Span } from "./elevation";
import { spar } from "./masseyParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// Wellington College's Pavilion, opened in December 1924: two storeys of brick
// to the field below and one to the road, with banded brick piers, a white
// porch of three bays under a balcony, and a hipped roof.
//
// The front to the field and what shows of the south-west end are from So
// technical restrictions' photo of September 2025 on Wikimedia Commons. The
// other end is behind trees, and the side to the road is off the council's
// textured model of 2022, which is blurred there: its windows and doors are
// partly guessed, and so is how deep the porch and balconies go.

const frame = axes(35.93);
const { at, side } = frame;

type B = ModelBuilder;

const [WEST, EAST]: Span = [-7.35, 8.9];
const [FRONT, BACK]: Span = [-6.6, 2.6];
const FOOT = -4.6;
const EAVES = 4.25;
const FLOOR = 1.72;
const TERRACE = -2.35;
const MORTAR = 0x6e6e6e;

/** A brick wall, with its courses. */
function brick(wall: Elevation, span: Span, height: Span, v = 0) {
  wall.b.use(BRICK);
  patch(wall, span, height, v);
  laps(wall, span, height, 0.3, { v: v + 0.008, tone: MORTAR, wide: 0.022 });
}

/** A pier whose bricks stand out in bands. */
function pier(wall: Elevation, [l, r]: Span, foot = FOOT, v = 0.16) {
  const { b } = wall;
  b.use(0x525252);
  wall.block([l + 0.03, r - 0.03], [foot, EAVES], v - 0.05, -0.4, "upright");
  b.use(0x686868);

  for (let y = EAVES - 0.42; y > Math.max(foot, TERRACE - 0.4); y -= 0.46)
    wall.block([l, r], [y, y + 0.36], v, v - 0.05);
}

/** White rails with uprights between. */
function balustrade(wall: Elevation, [l, r]: Span, v: number) {
  const { b } = wall;
  b.use(WHITE);
  wall.block([l, r], [FLOOR + 0.72, FLOOR + 0.82], v + 0.05, v - 0.05);
  wall.block([l, r], [FLOOR + 0.02, FLOOR + 0.12], v + 0.04, v - 0.04);
  wall.row([l + 0.06, r - 0.06], [FLOOR + 0.12, FLOOR + 0.72], v, 0.19, 0.08);
}

/** Dark glass under the eaves, behind a balcony. */
function glazed(wall: Elevation, [l, r]: Span, v: number, seed: number) {
  paned(wall, [l, r], [FLOOR, 4.02], {
    v,
    across: 2,
    frame: METAL,
    seed,
    lit: 0.6,
  });
}

/** The front, to the field. */
function front(b: B) {
  const wall = side(b, [EAST, FRONT], [WEST, FRONT]);
  const { length } = wall;

  // At each end, a window under a balcony.
  for (const [l, r, seed] of [
    [0.9, 3.4, 21],
    [12.9, 15.35, 22],
  ]) {
    brick(wall, [l, r], [FOOT, 1.25], -0.12);
    b.use(WHITE);
    bar(wall, [l, r], [1.25, FLOOR], 0.02, -0.4);
    glazed(wall, [l, r], -0.42, seed);
    balustrade(wall, [l, r], -0.08);

    const middle = (l + r) / 2;
    b.use(0x5a5a5a);
    patch(wall, around(middle, 0.92), [-0.62, 1.1], -0.1);
    paned(wall, around(middle, 0.76), [-0.5, 1.02], {
      v: -0.09,
      across: 2,
      bars: [0.5],
      wide: 0.13,
      seed: seed + 40,
    });
  }

  pier(wall, [0, 0.9]);
  pier(wall, [3.4, 4.3]);
  pier(wall, [12, 12.9]);
  pier(wall, [15.35, length]);

  // Between them the porch, white, on four columns.
  const lines = [4.58, 7.05, 9.25, 11.72];
  const porch = -1.75;
  const deep = -2.3;
  b.use(WHITE);
  bar(wall, [4.3, 12], [1.15, FLOOR], 0.08, deep);
  bar(wall, [4.3, 12], [4.02, EAVES], 0.05, -0.4);

  lines.forEach((s, k) => {
    const half = k % 3 ? 0.15 : 0.24;
    b.use(WHITE);
    wall.block(around(s, half), [porch - 0.4, 1.15], 0.05, -0.32, "upright");
    wall.block(around(s, half), [FLOOR, 4.02], 0.05, -0.32, "upright");

    if (!k) return;

    const before = lines[k - 1] + ((k - 1) % 3 ? 0.15 : 0.24);
    glazed(wall, [before, s - half], -0.45, k + 30);
    balustrade(wall, [before, s - half], -0.1);
  });

  brick(wall, [4.3, 12], [porch, 1.15], deep);
  b.use(0x8c8c8c);
  sheet(b, [
    wall.at([4.3, porch, 0.05]),
    wall.at([12, porch, 0.05]),
    wall.at([12, porch, deep]),
    wall.at([4.3, porch, deep]),
  ]);

  for (const [from, to] of [
    [
      [4.3, deep],
      [4.3, 0],
    ],
    [
      [12, 0],
      [12, deep],
    ],
  ] as const) {
    const cheek = side(
      b,
      [EAST - from[0], FRONT - from[1]],
      [EAST - to[0], FRONT - to[1]]
    );

    brick(cheek, [0, cheek.length], [porch, 1.15]);
  }

  b.use(0x3e3e3e);
  patch(wall, [5, 5.95], [porch, 0.55], deep + 0.03);
  b.use(WHITE);

  for (const s of [4.96, 5.99])
    patch(wall, around(s, 0.05), [porch, 0.6], deep + 0.04);

  paned(wall, [6.3, 6.75], [-0.6, 0.95], {
    v: deep + 0.03,
    bars: [0.5],
    seed: 71,
  });

  for (const s of [8.1, 10.6])
    paned(wall, around(s, 0.72), [-0.5, 0.95], {
      v: deep + 0.03,
      across: 2,
      bars: [0.5],
      wide: 0.12,
      seed: s * 9,
    });

  b.use(0x949494);

  for (const [k, y] of [porch - 0.02, porch - 0.21, porch - 0.4].entries())
    wall.block([4.35, 11.95], [FOOT, y], 0.06 + k * 0.33, -0.3);

  // A pipe that wanders down the last pier.
  b.use(WHITE);

  const pipe: Vec[] = [
    [15.42, 4.1],
    [15.42, 0.1],
    [14.95, -0.55],
    [14.95, -1.05],
    [14.3, -1.05],
  ].map(([s, y]) => wall.at([s, y, 0.24]));

  for (let k = 1; k < pipe.length; k++) spar(b, pipe[k - 1], pipe[k], 0.05, 4);

  terrace(b, wall);
}

/** The brick terrace in front, down two steps to the grass. */
function terrace(b: B, wall: Elevation) {
  const out = 2.6;
  const { length } = wall;
  b.use(0x7e7e7e);
  sheet(b, [
    wall.at([-0.4, TERRACE, 0]),
    wall.at([length + 0.6, TERRACE, 0]),
    wall.at([length + 0.6, TERRACE, out]),
    wall.at([-0.4, TERRACE, out]),
  ]);

  b.use(BRICK);
  wall.block([-0.4, length + 0.6], [FOOT, TERRACE], out, out - 0.1);

  for (const s of [-0.4, length + 0.6]) {
    const west = s > 0;

    b.quad(
      wall.at([length / 2, -3, out / 2]),
      wall.at([s, FOOT, 0]),
      wall.at([s, FOOT, out]),
      wall.at([s, TERRACE, out]),
      wall.at([s, TERRACE, 0])
    );

    if (west)
      for (const k of [1, 2])
        wall.block(
          [s, s + k * 0.35],
          [FOOT, TERRACE - k * 0.17],
          out - 0.4,
          out - 1.7
        );
  }

  for (const k of [1, 2, 3, 4])
    wall.block(
      [4.2, 11.4],
      [FOOT, TERRACE - k * 0.19],
      out + k * 0.34,
      out - 0.05
    );

  const posts = [
    [-0.2, 2, 4.4],
    [11.1, 13.4, 15.9],
  ];

  b.use(WHITE);

  for (const row of posts) {
    for (const s of row)
      wall.block(
        around(s, 0.13),
        [TERRACE, TERRACE + 0.9],
        out - 0.1,
        out - 0.36
      );

    for (const y of [0.35, 0.72])
      spar(
        b,
        wall.at([row[0], TERRACE + y, out - 0.23]),
        wall.at([row[2], TERRACE + y, out - 0.23]),
        0.04,
        4
      );
  }

  wall.block(
    [length + 0.35, length + 0.6],
    [TERRACE, TERRACE + 0.9],
    out - 0.1,
    out - 0.36
  );
}

/** The ends: a bay with a window over another, and an open corner beyond. */
function ends(b: B) {
  const west = side(b, [WEST, FRONT], [WEST, BACK]);
  const east = side(b, [EAST, BACK], [EAST, FRONT]);

  for (const [wall, flip] of [
    [west, false],
    [east, true],
  ] as const) {
    const { length } = wall;

    const span = (l: number, r: number): Span =>
      flip ? [length - r, length - l] : [l, r];

    brick(wall, span(0, length), [FOOT, 1.25]);
    pier(wall, span(0, 0.9));
    pier(wall, span(3.3, 4), 0.2, 0.1);
    pier(wall, span(length - 0.7, length), 0.8, 0.1);
    brick(wall, span(4, 8.6), [1.25, FLOOR], 0.02);

    b.use(WHITE);
    bar(wall, span(0.9, 3.3), [1.2, 1.5], 0.06, 0);
    patch(wall, span(0.9, 3.3), [1.5, 2.55], 0);
    b.use(0xa8a8a8);
    patch(wall, span(1.1, 3.1), [1.7, 2.4], 0.012);
    paned(wall, span(0.95, 3.25), [2.55, 4.05], {
      across: 4,
      bars: [0.5],
      seed: flip ? 81 : 82,
    });
    paned(wall, span(1.4, 2.8), [-0.55, 1], {
      across: 2,
      bars: [0.5],
      wide: 0.12,
      seed: flip ? 83 : 84,
    });

    // The open corner: a rail, and the brick of the room behind it.
    balustrade(wall, span(4, length - 0.7), -0.06);
    b.use(0x747474);
    const [l, r] = span(4, length);
    sheet(b, [
      wall.at([l, FLOOR, 0]),
      wall.at([r, FLOOR, 0]),
      wall.at([r, FLOOR, -1.7]),
      wall.at([l, FLOOR, -1.7]),
    ]);
    brick(wall, [l, r], [FLOOR, EAVES], -1.7);
    const near = flip ? r : l;
    b.use(BRICK);
    wall.face(
      [
        [near, FLOOR, -1.7],
        [near, FLOOR, 0],
        [near, EAVES, 0],
        [near, EAVES, -1.7],
      ],
      [flip ? -1 : 1, 0, 0]
    );
    b.use(0x3e3e3e);
    patch(wall, span(5.4, 6.3), [FLOOR, 3.75], -1.67);
    b.use(WHITE);
    bar(wall, span(4, length - 0.7), [4.02, EAVES], 0.02, -0.2);
  }
}

/** One storey, to the road. */
function back(b: B) {
  const wall = side(b, [WEST, BACK], [EAST, BACK]);
  const { length } = wall;
  brick(wall, [0, length], [FOOT, FLOOR]);
  brick(wall, [1.75, length - 1.75], [FLOOR, EAVES]);
  pier(wall, [0, 0.55], 0.8, 0.08);
  pier(wall, [length - 0.55, length], 0.8, 0.08);
  b.use(WHITE);
  bar(wall, [0, length], [4.02, EAVES], 0.03, -0.2);

  for (const [k, s] of [3.1, 4.9, 10.9, 13.1].entries())
    paned(wall, around(s, 0.62), [2.95, 3.95], {
      across: 2,
      bars: [0.5],
      seed: k + 91,
    });

  // Its door, up a step in the middle.
  b.use(0x949494);
  wall.block([6.9, 9.4], [FOOT, 1.95], 0.7, 0);
  paned(wall, [7.3, 9], [1.95, 4], {
    across: [0.18, 0.5, 0.82],
    bars: [0.78],
    seed: 97,
    lit: 1,
  });
  b.use(METAL);
  patch(wall, [7.68, 8.62], [2, 3.5], 0.08);
}

/** The hipped roof, in long sheets. */
function roof(b: B) {
  const [w, e] = [WEST - 0.55, EAST + 0.35];
  const [n, s] = [FRONT - 0.55, BACK + 0.45];
  const [low, high] = [EAVES + 0.22, 8.1];
  const [r0, r1] = [-2.6, 4.17];
  const middle = -2.05;

  const corners: Place[] = [
    [w, n],
    [w, s],
    [e, s],
    [e, n],
  ];

  const foot = (y: number) => corners.map(([u, v]) => at(u, v, y));
  const tips = [at(r0, middle, high), at(r1, middle, high)];
  const [nw, sw, se, ne] = foot(low);
  b.use(0x747474);
  sheet(b, [nw, sw, tips[0]]);
  sheet(b, [sw, se, tips[1], tips[0]]);
  sheet(b, [se, ne, tips[1]]);
  sheet(b, [ne, nw, tips[0], tips[1]]);

  b.use(WHITE);
  b.loft([foot(EAVES), foot(low)], { caps: false });
  b.use(0xa8a8a8);
  sheet(b, foot(EAVES), false);

  // Its ribs, each as far up as the hip.
  b.use(0x626262);
  const lift = 0.03;

  for (let u = w + 0.8; u < e; u += 0.8) {
    const t = Math.min((u - w) / (r0 - w), (e - u) / (e - r1), 1);

    for (const edge of [n, s]) {
      const to = edge + (middle - edge) * t;
      const top = low + (high - low) * t + lift;

      sheet(b, [
        at(u - 0.035, edge, low + lift),
        at(u + 0.035, edge, low + lift),
        at(u + 0.035, to, top),
        at(u - 0.035, to, top),
      ]);
    }
  }

  for (let v = n + 0.8; v < s; v += 0.8) {
    const t = Math.min((v - n) / (middle - n), (s - v) / (s - middle), 1);

    for (const [edge, tip] of [
      [w, r0],
      [e, r1],
    ]) {
      const to = edge + (tip - edge) * t;
      const top = low + (high - low) * t + lift;

      sheet(b, [
        at(edge, v - 0.035, low + lift),
        at(edge, v + 0.035, low + lift),
        at(to, v + 0.035, top),
        at(to, v - 0.035, top),
      ]);
    }
  }

  // Caps along the ridge and the hips.
  b.use(0x808080);

  for (const [p, q] of [
    [tips[0], tips[1]],
    [nw, tips[0]],
    [sw, tips[0]],
    [se, tips[1]],
    [ne, tips[1]],
  ])
    spar(b, p, q, 0.09, 4);

  // Rafters' ends, under the eaves.
  b.use(0x8c8c8c);

  for (const [from, to] of [
    [
      [EAST, FRONT],
      [WEST, FRONT],
    ],
    [
      [WEST, BACK],
      [EAST, BACK],
    ],
  ] as const) {
    const wall = side(b, from, to);
    wall.row(
      [0.2, wall.length - 0.2],
      [EAVES - 0.14, EAVES],
      0.42,
      0.8,
      0.09,
      0
    );
  }
}

export const collegePavilion: Civic = {
  id: "college-pavilion",
  name: "Wellington College Pavilion",
  osm: 221801378,
  site: [1749249.4, 5426088.9, 19.6],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    front(b);
    ends(b);
    back(b);
    roof(b);

    return { solid: b.build() };
  },
};
