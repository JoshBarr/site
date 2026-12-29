import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { bar, light, oblong, ruled, spanOf, strip } from "./chapelParts";
import { type Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Ngaio Union Church: a low square church under a wide ribbed roof that comes
// up from all four sides to a steep glass pyramid, with a timber cross in
// front of the painted wall that faces the street.
//
// The street side, its letters, the cross and the pyramid's bars are off the
// photo in the Methodist Church's directory. The side with the windows and its
// sign, and all of the sizes, are off the council's aerial photos of 2022.
//
// Guessed: how far the cross stands from the wall. The painting of birds and
// flowers is left as its sky, hills and grass.

const WHITE = 0xc4c4c4;
const BROWN = 0x4a4a4a;
const GROOVE = 0x3c3c3c;
const STONE = 0x868686;
const FRAME = 0xa8a8a8;
const BOARDS = 0x7e7e7e;
const JOINT = 0x686868;
const BLIND = 0xa8a8a8;
const TIMBER = 0x8c8c8c;
const INK = 0x444444;
const TIP = 0x9a9a9a;
const PANE = 0x747474;

/** Boards of brown along the edge of a roof, out past the gutter it has. */
function fascia(e: Elevation, [l, r]: Span, [low, high]: Span, v = 0.46) {
  const { b } = e;

  b.use(BROWN);
  e.block([l, r], [low, high], v, -0.05);
  b.use(GROOVE);

  for (let y = low + 0.14; y < high - 0.05; y += 0.14)
    strip(e, [l, r], [y, y + 0.02], v + 0.006);
}

/** The pyramid of glass on top. */
function lantern(b: ModelBuilder) {
  const top: Vec = [-0.37, 9.16, -0.04];

  const base: Vec[] = [
    [-3.12, 5.44, 0.46],
    [-0.73, 5.44, -2.89],
    [2.69, 5.43, -0.45],
    [0.31, 5.43, 2.9],
  ];

  const inside: Vec = [-0.2, 6, 0];

  for (const [i, p] of base.entries()) {
    const q = base[(i + 1) % 4];

    // Out from the middle of this side, and a little up.
    const [mx, mz] = [(p[0] + q[0]) / 2 - top[0], (p[2] + q[2]) / 2 - top[2]];
    const far = Math.hypot(mx, mz);

    /** `t` along its foot and `f` of the way up, `v` m out from the slope. */
    const at = (t: number, f: number, v: number): Vec => {
      const [x, y, z] = [0, 1, 2].map((k) => {
        const foot = p[k] + (q[k] - p[k]) * t;

        return foot + (top[k] - foot) * f;
      });

      return [
        x + (mx / far) * v * 0.88,
        y + v * 0.47,
        z + (mz / far) * v * 0.88,
      ];
    };

    const sheet = ([a, c]: Span, [low, high]: Span, v: number) =>
      b.polygon(inside, [
        at(a, low, v),
        at(c, low, v),
        at(c, high, v),
        at(a, high, v),
      ]);

    const [foot, head] = [0.11, 0.77];

    b.use(PANE, 0x909090);
    sheet([0, 1], [foot, head], 0.03);
    b.use(TIP);
    sheet([0, 1], [head, 0.995], 0.05);
    b.use(BROWN);
    sheet([0, 1], [foot - 0.012, foot + 0.012], 0.06);
    sheet([0, 1], [head - 0.012, head + 0.004], 0.06);

    // Bars straight up the slope, as far as its edges let them.
    for (const k of [-3, -2, -1, 0, 1, 2, 3]) {
      const u = k / 8;
      const end = Math.min(head, 1 - Math.abs(u) * 2 - 0.02);
      const half = 0.007;

      const spot = (side: number, f: number) =>
        at(0.5 + (u + side * half) / (1 - f), f, 0.05);

      if (end > foot)
        b.polygon(inside, [
          spot(-1, foot),
          spot(1, foot),
          spot(1, end),
          spot(-1, end),
        ]);
    }

    for (const f of [0.33, 0.55]) sheet([0, 1], [f - 0.005, f + 0.005], 0.05);

    bar(b, at(0, 0.02, 0.02), at(0, 0.97, 0.02), 0.075, [1, 0]);
  }
}

/** The side to the drive: white panels between slots of glass. */
function drive(b: ModelBuilder, glass: PaneBuilder) {
  const e = ruled(b, [-1.98, -9.88], [-10.2, 1.66]);
  const [l, r] = [-6.9, 7.27];

  b.use(STONE);
  strip(e, [l, r], [-1.4, 0.36], 0.04);
  b.use(BROWN);
  strip(e, [l, r], [0.36, 2.8], 0.02);
  b.use(WHITE);

  for (const [p, q] of [
    [-6.75, -6.34],
    [-2.16, -1.5],
    [-0.95, 1.05],
    [1.65, 3.66],
    [4.28, 6.28],
    [6.84, 7.27],
  ])
    e.block([p, q], [0.33, 2.8], 0.1);

  // The slots: glass above a grey panel.
  for (const [p, q] of [
    [-1.5, -0.95],
    [1.05, 1.65],
    [3.66, 4.28],
    [6.28, 6.84],
  ]) {
    light(e, glass, oblong([p, q], [1.42, 2.8]), {
      across: 1,
      v: 0.055,
      glow: 0x70,
    });
    b.use(BOARDS);
    strip(e, [p, q], [0.36, 1.34], 0.04);
    b.use(FRAME);
    e.block([p, q], [1.32, 1.42], 0.08);
    strip(e, [p, q], [2.42, 2.47], 0.07);
  }

  // The wide window, its blinds down, over boards.
  const [p, q] = [-6.3, -2.2];

  light(e, glass, oblong([p, q], [1.32, 2.7]), {
    across: 4,
    v: 0.06,
    glow: 0x60,
  });
  b.use(BLIND, 0x303030);
  strip(e, [-5.66, -2.84], [1.38, 2.64], 0.045);
  b.use(FRAME);

  for (const u of [p, -5.72, -4.26, -2.8, q])
    e.block([u - 0.035, u + 0.035], [1.3, 2.72], 0.1, 0.03, "upright");

  e.block([p, q], [1.2, 1.32], 0.12);
  e.block([p, q], [2.68, 2.8], 0.09);
  b.use(BOARDS);
  strip(e, [p, q], [0.33, 1.2], 0.05);
  b.use(JOINT);

  for (let u = p + 0.51; u < q - 0.1; u += 0.51)
    strip(e, [u - 0.015, u + 0.015], [0.33, 1.2], 0.056);

  fascia(e, [l - 0.46, r + 0.46], [2.76, 3.42]);
  b.use(0xd0d0d0, 0x181818);
  e.letters("Ngaio Union Church", [-4.86, 2.96, 0.48], 0.3, {
    flat: true,
    depth: 0.01,
    weight: 0.17,
  });
}

/** The side to the street: the painted wall between two white ones. */
function street(b: ModelBuilder) {
  const left = ruled(b, [9.5, -1.71], [6.91, -3.55]);
  const right = ruled(b, [0.6, -8.04], [-1.98, -9.88]);
  const middle = ruled(b, [7.54, -4.49], [1.23, -8.98]);

  for (const [e, l, r, from, to] of [
    [left, -6.75, -3.57, -7.21, -3.57],
    [right, 4.18, 7.34, 4.18, 7.8],
  ] as const) {
    b.use(STONE);
    strip(e, [l, r], [-1.6, 0.14], 0.03);
    b.use(WHITE);
    e.block([l + 0.06, r - 0.06], [0.14, 2.8], 0.07);
    fascia(e, [from, to], [2.76, 3.42]);
  }

  b.use(0xa0a0a0);
  strip(right, [5.72, 5.76], [0.14, 2.8], 0.076);
  b.use(INK);

  for (const [i, text] of ["Ngaio", "Union", "Church"].entries())
    left.letters(
      text,
      [-6.42 + [0.36, 0.36, 0.45][i], 2.02 - i * 0.32, 0.09],
      0.26,
      { flat: true, depth: 0.01, weight: 0.13 }
    );

  left.letters("Entrance", [-5.98, 1.1, 0.09], 0.13, {
    flat: true,
    depth: 0.01,
    weight: 0.12,
  });

  // The painting: sky, far hills and grass.
  const [l, r] = [-3.54, 4.2];

  b.use(STONE);
  strip(middle, [l, r], [-1.6, 0.26], 0.03);
  b.use(JOINT);

  for (let u = l + 0.7; u < r; u += 0.7)
    strip(middle, [u - 0.012, u + 0.012], [-1.6, 0.26], 0.036);

  b.use(0x8a8a8a);
  strip(middle, [l, r], [0.26, 2.36], 0.03);
  b.use(0x787878);

  const hills = [0.98, 1.3, 1.12, 1.42, 1.2, 1.32, 1.04];

  hills.slice(1).forEach((y, i) => {
    const [p, q] = [i, i + 1].map((k) => l + ((r - l) * k) / 6);

    middle.face(
      [
        [p, 0.26, 0.036],
        [q, 0.26, 0.036],
        [q, y, 0.036],
        [p, hills[i], 0.036],
      ],
      [0, 0, 1]
    );
  });

  b.use(0x5e5e5e);
  strip(middle, [l, r], [0.26, 0.66], 0.042);

  // The strip of glass that slopes up behind its fascia to the main roof.
  const slope = (u: number, f: number, up: number): Vec =>
    middle.at([u, 2.95 + f * 0.42 + up, -f * 1.12]);

  b.use(PANE, 0x505050);
  b.polygon(middle.at([0, -9, -0.5]), [
    slope(l, 0, 0),
    slope(r, 0, 0),
    slope(r, 1, 0),
    slope(l, 1, 0),
  ]);
  b.use(BROWN);

  for (let i = 0; i <= 8; i++) {
    const u = l + 0.03 + ((r - l - 0.06) * i) / 8;

    b.polygon(middle.at([u, -9, -0.5]), [
      slope(u - 0.035, 0, 0.02),
      slope(u + 0.035, 0, 0.02),
      slope(u + 0.035, 1, 0.02),
      slope(u - 0.035, 1, 0.02),
    ]);
  }

  fascia(middle, [l - 0.05, r + 0.05], [2.36, 2.96], 0.2);

  // A pipe at each end of it.
  b.use(WHITE);

  for (const u of [l + 0.02, r - 0.12])
    middle.block([u, u + 0.1], [-1.2, 2.4], 0.2, 0.08);

  // The cross on its tall post, carved across its arms.
  const [u, v] = [0.35, 0.72];

  b.use(TIMBER);
  middle.block([u - 0.12, u + 0.12], [-1.8, 3.5], v + 0.1, v - 0.1);
  middle.block([u - 1.02, u + 1.02], [2.28, 2.6], v + 0.09, v - 0.09);
  b.use(JOINT);

  for (const y of [2.36, 2.5])
    strip(middle, [u - 0.94, u + 0.94], [y - 0.015, y + 0.015], v + 0.096);

  for (let k = -0.84; k < 0.9; k += 0.24)
    if (Math.abs(k) > 0.14)
      strip(middle, [u + k - 0.015, u + k + 0.015], [2.32, 2.56], v + 0.096);
}

/** The two sides away from the street, and the flat-roofed way in. */
function rest(b: ModelBuilder, glass: PaneBuilder) {
  const south = ruled(b, [-10.2, 1.66], [1.28, 9.84]);

  b.use(WHITE);
  strip(south, [-7.2, -4.6], [0.24, 2.76], 0.05);
  strip(south, [-3.9, -2.8], [0.6, 2.76], 0.05);
  light(south, glass, oblong([-4.5, -3.95], [0.74, 2.7]), {
    across: 1,
    v: 0.06,
    glow: 0x68,
  });
  b.use(FRAME);
  south.surround(oblong([-4.5, -3.95], [0.74, 2.7]), 0.05, 0.08);
  fascia(south, [-7.8, 6.75], [2.76, 3.42]);

  const link = ruled(b, [12.33, 2.17], [9.13, -0.11]);
  const [l, r] = [-11.3, -7.38];
  const windows = oblong([l + 0.3, r - 0.5], [0.78, 2.46]);

  b.use(BROWN);
  strip(link, [l, r], [-1, 0.78], 0.02);
  light(link, glass, windows, { across: 4, v: 0.05, glow: 0x88 });
  b.use(WHITE);
  link.block([windows.u[0], windows.u[1]], [0.7, 0.8], 0.1);
  link.block([windows.u[0], windows.u[1]], [1.1, 1.16], 0.07);
  b.use(FRAME);

  for (let i = 0; i <= 4; i++) {
    const u = windows.u[0] + ((windows.u[1] - windows.u[0]) * i) / 4;

    link.block([u - 0.03, u + 0.03], [0.78, 2.46], 0.08, 0.02, "upright");
  }

  for (const [p, q] of [
    [
      [12.33, 2.17],
      [9.13, -0.11],
    ],
    [
      [9, 6.85],
      [12.33, 2.17],
    ],
  ] satisfies [Place, Place][]) {
    const [from, to] = spanOf(p, q);

    fascia(ruled(b, p, q), [from - 0.05, to + 0.05], [2.48, 3.18], 0.24);
  }

  b.use(BROWN);
  link.block([r - 0.34, r - 0.1], [-1, 2.5], 0.14);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  lantern(b);
  drive(b, glass);
  street(b);
  rest(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const ngaioUnion: Civic = {
  id: "ngaioUnion",
  name: "Ngaio Union Church",
  osm: 397049911,
  site: [1748592.6, 5431731.5, 90.5],
  create,
};
