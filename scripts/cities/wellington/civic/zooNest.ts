import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { fill, type Opening } from "./glass";
import { flat, type Place } from "./plan";
import { board, type Look, PaneBuilder, type Station } from "./shapes";
import type { Civic } from "./types";

// The Nest, Te Kōhanga: Wellington Zoo's animal hospital of 2009 (Warren and
// Mahoney). Two wedges with folded metal roofs fall toward each other, and
// people watch the vets at work through the glass from under the taller one.
//
// It's small and nearly all overhang, so this is the whole of it, where the
// council has two blocks that fill what's under its roofs. Their heights and
// edges are the council's (2022). The front is off the Institute of
// Architects' photos of the year it won an award, dusk and day. The back, the
// north end and what's on the roof are off the council's aerial photos of 2022
// and 2025.
//
// Guessed: what's in the rooms, how far the walls stand in under the roof at
// the back, and the back's far end, which is behind a tree. The seats under
// the high end are higher off the floor there than in life, as the ground's
// drawn over them otherwise. The playground's animals aren't here.

const METAL = 0x989898;
const ROOF = 0x5c5c5c;
const RIB = 0x4c4c4c;
const CONCRETE = 0x8a8a8a;
const PALE = 0xb0b0b0;
const TIMBER = 0x4e4e4e;
const LINING = 0x6a6a6a;
const FRAME = 0x3a3a3a;
const RUST = 0x5a5a5a;
const LAMP_OFF = 0x808080;

const PANE: Look = { tone: 0.04, day: 0.55, night: 0.12, mesh: 0 };

/** The building's turned a little off north: it's built square, then turned. */
const TURN = -0.024;

/** The high wedge's edges, and the low one's, south being the greater z. */
const HIGH = { x: [-9.65, 7.85], z: [11, 29.73] } as const;
const LOW = { x: [-9.65, 0.75], z: [-9.25, 10.4] } as const;
const THICK = 0.38;

/** The tops of both roofs, which fall to the gap between them. */
const over = (z: number) => 4.5 + ((z - HIGH.z[0]) * 2.6) / 18.73;
const lower = (z: number) => 4.65 + ((LOW.z[1] - z) * 0.77) / 19.65;

type Pane = Opening["panes"][number];

/** A place along a wall, and how high its top is there. */
type Post = readonly [at: Place, top: number];

/** Under the floor, where the ground's lowest. */
const DEEP = -1.6;

/** Something with the same outline of z and y all the way across. */
const across = (b: ModelBuilder, [l, r]: Span, outline: Span[]) =>
  b.loft([l, r].map((x) => outline.map(([z, y]): Vec => [x, y, z])));

/** A piece of wall whose top goes up with the roof. */
function under(
  side: Elevation,
  [l, r]: Span,
  foot: number,
  top: (u: number) => number,
  v = 0
) {
  side.face(
    [
      [l, foot, v],
      [r, foot, v],
      [r, top(r), v],
      [l, top(l), v],
    ],
    [0, 0, 1]
  );
}

/** Upright boards, their joints as thin shadows. */
function boards(
  side: Elevation,
  span: Span,
  foot: number,
  top: (u: number) => number,
  v = 0
) {
  const { b } = side;
  const count = Math.round((span[1] - span[0]) / 0.45);
  const wide = (span[1] - span[0]) / count;

  b.use(TIMBER, 0x0a0a0a);
  under(side, span, foot, top, v);
  b.use(0x5c5c5c, 0x0c0c0c);

  for (let i = 0; i < count; i++) {
    const u = span[0] + wide * i;
    under(side, [u + 0.05, u + wide - 0.05], foot, top, v + 0.02);
  }
}

/** Both roofs, each folded down at its high end to make the wall there. */
function roofs(b: ModelBuilder) {
  const [near, far] = HIGH.z;
  const foot: Span = [30.75, 2.3];
  const inside: Span = [far - 0.33, over(far - 0.33) - THICK];

  for (const [span, hex] of [
    [HIGH.x, ROOF],
    [[HIGH.x[1], HIGH.x[1] + 0.05], METAL],
    [[HIGH.x[0] - 0.05, HIGH.x[0]], METAL],
  ] as const) {
    b.use(hex);
    across(b, span, [
      [near, over(near) - THICK],
      [near, over(near)],
      [far, over(far)],
      inside,
    ]);
    across(b, span, [
      [far, over(far)],
      foot,
      [foot[0] - 0.36, foot[1]],
      inside,
    ]);
  }

  const [north, south] = LOW.z;
  const down: Span = [north - 0.5, DEEP];
  const back: Span = [north + 0.36, lower(north) - THICK];

  for (const [span, hex] of [
    [LOW.x, ROOF],
    [[LOW.x[1], LOW.x[1] + 0.05], METAL],
    [[LOW.x[0] - 0.05, LOW.x[0]], METAL],
  ] as const) {
    b.use(hex);
    across(b, span, [
      [south, lower(south) - THICK],
      [south, lower(south)],
      [north, lower(north)],
      back,
    ]);
    across(b, span, [
      [north, lower(north)],
      down,
      [down[0] + 0.36, DEEP],
      back,
    ]);
  }

  // The gap between them, lower down.
  b.use(ROOF);
  b.box([HIGH.x[0] + 0.5, DEEP, south - 0.4], [0.7, 3.75, near + 0.2]);

  // Seams in the metal where it's folded down.
  b.use(RIB);

  for (let x = -9.2; x < 7.8; x += 0.9)
    across(
      b,
      [x, x + 0.05],
      [
        [far, over(far) - 0.03],
        [far + 0.05, over(far)],
        [foot[0] + 0.04, foot[1]],
        [foot[0], foot[1]],
      ]
    );

  for (let x = -9.4; x < 0.7; x += 0.6) {
    if (x > -7.7 && x < -4.2) continue;
    across(
      b,
      [x, x + 0.06],
      [
        [north, lower(north) - 0.03],
        [north - 0.05, lower(north)],
        [down[0] - 0.05, DEEP],
        [down[0], DEEP],
      ]
    );
  }

  // The two tall lights in the north one, which start in the roof.
  const slope = (y: number, out: number) =>
    north - out - (0.5 * (lower(north) - y)) / (lower(north) - DEEP);

  for (const [l, r, low, high, out, hex, glow] of [
    [-7.65, -4.2, 0.7, 5, 0.06, PALE, 0],
    [-7.5, -5.98, 0.85, 4.9, 0.08, 0x3c3c3c, 0x707070],
    [-5.86, -4.34, 0.85, 4.9, 0.08, 0x404040, 0x646464],
  ]) {
    b.use(hex, glow);
    b.quad(
      [-6, 2, 0],
      [l, low, slope(low, out)],
      [r, low, slope(low, out)],
      [r, high, slope(high, out)],
      [l, high, slope(high, out)]
    );
  }
}

/** What's on the roofs: lights, the plant's well, a flue and a solar panel. */
function onTop(b: ModelBuilder) {
  const lay = (
    [x0, x1]: Span,
    [z0, z1]: Span,
    top: (z: number) => number,
    up: number
  ) =>
    flat(
      b,
      [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
      (_, z) => top(z) + up
    );

  const flush = () => 3.8;

  for (const [x, z, top, lights] of [
    [[-9.2, -7.2], [12.2, 16.4], over, 2],
    [[-9.1, -7.1], [4.2, 6.7], lower, 1],
    [[-9.1, -7.1], [8.4, 9.9], lower, 1],
    [[1.2, 3.6], [-6, -1.2], flush, 3],
  ] as const) {
    b.use(PALE);
    const [y0, y1] = [top(z[0]), top(z[1])];
    across(b, x, [
      [z[0], y0 - 0.1],
      [z[0], y0 + 0.14],
      [z[1], y1 + 0.14],
      [z[1], y1 - 0.1],
    ]);

    b.use(0x4a4a4a, 0x303030);
    const each = (z[1] - z[0]) / lights;

    for (let i = 0; i < lights; i++)
      lay(
        [x[0] + 0.12, x[1] - 0.12],
        [z[0] + each * i + 0.1, z[0] + each * (i + 1) - 0.1],
        top,
        0.16
      );
  }

  // Ribbed clear sheet beside it.
  b.use(PALE, 0x141414);
  lay([1.1, 3.8], [0.4, 5.3], flush, 0.05);

  // The plant's in a well in the high roof, which is only dark paint here.
  b.use(METAL);
  lay([-8.8, -4.3], [23.2, 26.2], over, 0.03);
  b.use(FRAME);
  lay([-8.6, -4.5], [23.4, 26], over, 0.05);
  b.use(PALE);

  for (const [x, z] of [
    [-7.9, 24.1],
    [-6.3, 24.3],
    [-6.2, 25.3],
  ])
    b.box([x, over(z), z - 0.35], [x + 0.9, over(z) + 0.22, z + 0.35]);

  b.box([-1.6, over(22.5) - 0.1, 22.1], [-0.8, over(22.5) + 0.45, 22.9]);
  b.box([-8.6, lower(3) - 0.1, 2.7], [-8.1, lower(3) + 0.4, 3.2]);
  b.use(METAL);
  b.cylinder([-5.6, lower(8) - 0.1, 8], [-5.6, lower(8) + 1.9, 8], 0.07);

  // The panel leans back to face north, on a frame.
  const [low, high]: Span[] = [
    [22.2, over(22.2) + 0.3],
    [23.8, over(23.8) + 1.9],
  ];

  b.use(0x3e3e3e);
  across(
    b,
    [2.6, 5.2],
    [
      low,
      high,
      [high[0] + 0.05, high[1] - 0.05],
      [low[0] + 0.05, low[1] - 0.05],
    ]
  );
  b.use(METAL);

  for (const x of [2.9, 4.9]) {
    b.cylinder([x, over(23.6) - 0.05, 23.7], [x, high[1] - 0.15, 23.7], 0.04);
    b.cylinder([x, over(22.3) - 0.05, 22.35], [x, low[1] + 0.1, 22.35], 0.04);
  }
}

/** The high wedge's front, with the room upstairs. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const east = new Elevation(b, [7, HIGH.z[1]], [7, HIGH.z[0]]);
  const soffit = (u: number) => over(HIGH.z[1] - u) - THICK - 0.01;

  // Under the eaves it's lined with timber.
  b.use(LINING, 0x141414);
  flat(
    b,
    [
      [6.6, 11],
      [7.85, 11],
      [7.85, 29.4],
      [6.6, 29.4],
    ],
    (_, z) => over(z) - THICK - 0.02,
    false
  );

  b.use(CONCRETE, 0x0a0a0a);
  under(east, [5.5, 9.1], DEEP, soffit);
  under(east, [15, 18.7], DEEP, soffit);
  east.block([3.2, 5.5], [DEEP, 0.45], 0.02, -0.1);
  east.block([9.1, 15], [DEEP, 0.15], 0.02, -0.1);
  boards(east, [9.1, 15], 3.2, soffit, -0.06);
  b.use(METAL, 0x0c0c0c);
  east.block([-0.25, 5.5], [2.72, 3.38], 0.05, -0.2);
  east.block([9.1, 15], [2.72, 3.2], 0.05, -0.2);

  // Joints in the concrete.
  b.use(0x787878, 0x080808);

  for (const u of [7.3, 16.85]) under(east, [u, u + 0.03], DEEP, soffit, 0.01);

  b.use(RUST, 0x141414);
  east.block([5.52, 9.12], [2.72, 3.72], 0.07);
  b.use(0xd0d0d0, 0x585858);
  east.letters("The Nest", [7.3, 3.17, 0.08], 0.42, {
    font: "slab",
    flat: true,
    weight: 0.15,
  });
  east.letters("- Te Kōhanga -", [7.3, 2.87, 0.08], 0.16, {
    font: "slab",
    flat: true,
    weight: 0.13,
  });

  // Upstairs: three narrow bays with a window that opens in each.
  const stops = [0, 1.15, 1.55, 2.25, 2.65, 3.3, 3.7, 4.65, 5.5];

  const station = (u: number): Station => ({
    at: [7, HIGH.z[1] - u],
    out: [1, 0],
  });

  for (let i = 1; i < stops.length; i++) {
    const [l, r] = [stops[i - 1], stops[i]];

    glass.bay(station(l), station(r), {
      bay: i,
      off: -0.03,
      foot: [3.38, 3.38],
      head: [soffit(l), soffit(r)],
      lookAt: PANE,
    });

    if (r - l > 0.5) continue;
    b.use(FRAME);

    for (const u of [l, r])
      east.block([u - 0.035, u + 0.035], [3.38, soffit(u)], 0.03, -0.06);

    for (const y of [4.05, 5.35])
      east.block([l, r], [y, y + 0.09], 0.03, -0.06);
  }

  b.use(FRAME);
  east.block([-0.3, 0.05], [3.38, 6.2], 0, -0.06);
  east.block([5.43, 5.52], [3.38, soffit(5.5)], 0.03, -0.06);

  upstairs(b);

  // Downstairs, with a corner of glass to watch through.
  const room: Pick<Opening, "foot" | "roof" | "doors"> = {
    foot: 0.43,
    roof: [3, 3],
    doors: [],
  };

  const row = (from: number, to: number, count: number, y: Span) =>
    Array.from({ length: count }, (_, i): Pane => [
      from + ((to - from) * i) / count,
      from + ((to - from) * (i + 1)) / count,
      y[0],
      y[1],
    ]);

  fill(
    b,
    glass,
    {
      ...room,
      at: [7, HIGH.z[1]],
      right: [0, -1],
      width: 5.6,
      deep: 5.6,
      panes: row(3.2, 5.5, 2, [0.45, 2.72]),
    },
    { open: [true, false], seed: 11 }
  );
  fill(
    b,
    glass,
    {
      ...room,
      at: [1.4, 26.53],
      right: [1, 0],
      width: 5.62,
      deep: 2.42,
      panes: row(0, 5.6, 6, [0.45, 2.72]),
    },
    { open: [false, true], seed: 23 }
  );
  fill(
    b,
    glass,
    {
      ...room,
      foot: 0.13,
      at: [7, HIGH.z[1]],
      right: [0, -1],
      width: 15.3,
      deep: 5,
      panes: row(9.1, 15, 5, [0.15, 2.72]),
    },
    { seed: 37 }
  );
  b.use(FRAME);
  b.box([6.93, 0.45, 26.47], [7.03, 2.72, 26.57]);
}

/** The room behind the big window: pale, with a long table and pictures. */
function upstairs(b: ModelBuilder) {
  const [x0, x1] = [2.2, 6.94];
  const [z0, z1] = [24.2, 30.05];
  const top = (z: number) => over(z) - THICK - 0.03;

  b.use(0x6a6a6a, 0x3c3c3c);
  flat(
    b,
    [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ],
    3.36
  );
  b.use(0xb8b8b8, 0x8c8c8c);
  flat(
    b,
    [
      [x0, z0],
      [x1, z0],
      [x1, 29.4],
      [x0, 29.4],
    ],
    (_, z) => top(z),
    false
  );
  b.use(0xb0b0b0, 0x7c7c7c);
  b.quad(
    [x0 - 5, 4, 27],
    [x0, 3.36, z0],
    [x0, 3.36, z1],
    [x0, top(29.4), 29.4],
    [x0, top(z0), z0]
  );
  b.quad(
    [4, 4, z0 - 5],
    [x0, 3.36, z0],
    [x1, 3.36, z0],
    [x1, top(z0), z0],
    [x0, top(z0), z0]
  );
  b.use(LINING, 0x404040);
  b.quad(
    [4, 4, z1 + 5],
    [x0, 3.36, 30.12],
    [x1, 3.36, 30.12],
    [x1, top(29.4), 29.42],
    [x0, top(29.4), 29.42]
  );

  b.use(0x484848, 0x242424);
  b.box([3.6, 4.02, 26], [5, 4.1, 29]);
  b.box([4.1, 3.36, 26.4], [4.5, 4.02, 28.6]);
  b.box([5.6, 3.36, 24.25], [6.7, 5, 24.6]);

  for (const z of [26.3, 27.2, 28.1])
    b.box([5.25, 3.36, z], [5.65, 4.25, z + 0.45]);

  for (const z of [25, 27, 28.6])
    b.box([x0, 4.6, z], [x0 + 0.04, 5.2, z + 0.5]);

  b.use(LAMP_OFF, 0xffffff);

  for (const x of [3.2, 4.5, 5.8])
    across(
      b,
      [x, x + 0.12],
      [
        [25.2, top(25.2) - 0.1],
        [25.2, top(25.2) - 0.16],
        [28.4, top(28.4) - 0.16],
        [28.4, top(28.4) - 0.1],
      ]
    );
}

/** The deep porch under it, with seats down its south side. */
function porch(b: ModelBuilder) {
  // The floor's tipped up to the back, to stay over the ground as it's drawn.
  const floor = (x: number, up = 0) => 0.14 + (7.85 - x) * 0.1 + up;
  const [back, edge] = [-2, 7.85];

  for (const [z0, z1, up, hex] of [
    [26.4, 27.4, 0, 0x7a7a7a],
    [27.4, 28.9, 0.42, PALE],
    [28.9, 30.45, 0.85, PALE],
  ]) {
    b.use(hex, 0x161616);
    b.loft(
      [back, edge].map((x): Vec[] => [
        [x, DEEP, z0],
        [x, floor(x, up), z0],
        [x, floor(x, up), z1],
        [x, DEEP, z1],
      ])
    );
  }

  // The concrete the south side's folded metal stands over, with a slot between.
  b.use(PALE, 0x0c0c0c);
  b.box([-9.65, DEEP, 30.36], [7.9, 1.98, 30.72]);
  b.use(0x3e3e3e, 0x303030);
  b.box([-9.6, 1.98, 30.45], [7.8, 2.32, 30.6]);

  // Timber lines the fold, the ceiling and the back wall.
  b.use(LINING, 0x282828);
  b.quad(
    [2, 2.5, 34],
    [back, 2.3, 30.38],
    [edge, 2.3, 30.38],
    [edge, 2.74, 30.29],
    [back, 2.74, 30.29]
  );
  flat(
    b,
    [
      [back, 26.4],
      [7, 26.4],
      [7, 30.4],
      [back, 30.4],
    ],
    2.71,
    false
  );
  b.quad(
    [3, 5, 36],
    [7, 2.74, 30.28],
    [edge, 2.74, 30.28],
    [edge, over(29.4) - THICK - 0.03, 29.38],
    [7, over(29.4) - THICK - 0.03, 29.38]
  );

  const end = new Elevation(b, [back, 30.4], [back, 26.4]);
  boards(end, [0, 4], DEEP, () => 2.72);

  const side = new Elevation(b, [back, 26.53], [1.4, 26.53]);
  b.use(CONCRETE, 0x1c1c1c);
  side.block([1.9, 3.4], [DEEP, 2.72], 0.02, -0.1);
  boards(side, [0, 1.9], DEEP, () => 2.72);
  b.use(FRAME, 0x242424);
  side.block([0.5, 1.5], [1, 2.6], 0.05);

  b.use(CONCRETE, 0x141414);
  const sill = new Elevation(b, [1.4, 26.53], [7, 26.53]);
  sill.block([0, 5.6], [DEEP, 0.45], 0.03, -0.1);

  b.use(LAMP_OFF, 0xffffff);

  for (const x of [-0.6, 1.8, 4.2, 6.2])
    b.box([x - 0.11, 2.68, 27.6], [x + 0.11, 2.71, 27.82]);
}

/** The low wing: a clerestory over a flat roof, and a yard set into it. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const [near, far] = [11, -6.65];
  const high = new Elevation(b, [0.4, 10.3], [0.4, -9.2]);
  const east = new Elevation(b, [4.9, near], [4.9, far]);
  const soffit = (u: number) => lower(10.3 - u) - THICK - 0.01;

  // Pale boards with light behind them, then concrete.
  b.use(0x808080, 0x4a4a4a);
  under(high, [0, 11.6], 3.7, soffit);
  b.use(0x969696, 0x6a6a6a);

  for (let u = 0; u < 11.5; u += 0.97)
    under(high, [u + 0.05, u + 0.92], 3.7, soffit, 0.03);

  b.use(CONCRETE);
  under(high, [11.6, 19.6], DEEP, soffit);

  // The flat roof, and clear sheet on rafters beyond the wall.
  b.use(ROOF);
  b.box([0.3, 3.35, far - 0.05], [4.95, 3.8, near + 0.1]);
  b.use(0xa8a8a8, 0x101010);
  b.box([4.95, 3.78, far - 0.05], [6.2, 3.83, near]);
  b.use(0x4a4a4a, 0x080808);
  b.box([6.06, 3.42, far - 0.05], [6.16, 3.76, near]);

  for (let i = 0; i <= 16; i++) {
    const z = far + 0.1 + ((near - far - 0.3) * i) / 16;
    b.box([4.95, 3.5, z], [6.06, 3.76, z + 0.07]);
  }

  b.use(CONCRETE, 0x0c0c0c);
  east.block([0, 3.3], [DEEP, 3.35], 0, -0.3);
  east.block([3.3, 5.7], [DEEP, 0.08], 0, -0.3);
  east.block([12.6, 15.2], [DEEP, 0.08], 0, -0.3);
  boards(east, [15.2, 17.65], DEEP, () => 3.35);

  const north = new Elevation(b, [4.9, far], [0.4, far]);
  b.use(CONCRETE);
  north.block([0, 4.5], [DEEP, 3.35], 0, -0.3);

  // The yard's walls, and its ceiling.
  const [open, shut] = [near - 5.7, near - 12.6];
  const back = new Elevation(b, [2.4, open], [2.4, shut]);
  const south = new Elevation(b, [4.9, open], [2.4, open]);
  const other = new Elevation(b, [2.4, shut], [4.9, shut]);

  boards(back, [0, 2.3], DEEP, () => 3.35);
  boards(back, [4.6, 5.3], DEEP, () => 3.35);
  boards(other, [0, 2.5], DEEP, () => 3.35);
  boards(south, [1.2, 2.5], DEEP, () => 3.35);
  b.use(LINING, 0x202020);
  flat(
    b,
    [
      [2.4, open],
      [4.95, open],
      [4.95, shut],
      [2.4, shut],
    ],
    3.34,
    false
  );
  b.use(LAMP_OFF, 0xffffff);

  for (const z of [open - 1.5, open - 3.5, open - 5.5])
    b.box([3.7, 3.3, z], [3.92, 3.33, z + 0.22]);

  const room: Pick<Opening, "foot" | "roof" | "doors"> = {
    foot: 0.06,
    roof: [3.5, 3.5],
    doors: [],
  };

  for (const [at, right, width, deep, panes, seed, corner] of [
    [
      [4.9, near],
      [0, -1],
      5.72,
      3.4,
      [
        [3.3, 4.5],
        [4.5, 5.7],
      ],
      41,
      true,
    ],
    [
      [4.9, near],
      [0, -1],
      15.4,
      3,
      [
        [12.6, 13.9],
        [13.9, 15.2],
      ],
      53,
      false,
    ],
    [
      [2.4, open],
      [0, -1],
      4.7,
      1.6,
      [
        [2.3, 3.45],
        [3.45, 4.6],
      ],
      61,
      false,
    ],
    [
      [2.4, open],
      [0, -1],
      6.9,
      1.6,
      [
        [5.3, 6.1],
        [6.1, 6.88],
      ],
      67,
      false,
    ],
    [[4.9, open], [-1, 0], 1.3, 2.3, [[0, 1.2]], 71, true],
  ] as const)
    fill(
      b,
      glass,
      {
        ...room,
        at: [at[0], at[1]],
        right: [right[0], right[1]],
        width,
        deep,
        panes: panes.map(([l, r]): Pane => [l, r, 0.08, 3.3]),
      },
      { open: right[0] ? [corner, false] : [false, corner], seed }
    );
}

/** The back, where vans come, and the north side of the high wedge. */
function rear(b: ModelBuilder) {
  const x = -9.2;
  const west = new Elevation(b, [x, -9.2], [x, 29.9]);
  const soffit = (u: number) => lower(u - 9.2) - THICK - 0.01;
  const tall = (u: number) => over(u - 9.2) - THICK - 0.01;

  b.use(CONCRETE);
  under(west, [0, 7], DEEP, soffit);
  boards(west, [7, 12.6], DEEP, soffit);
  b.use(CONCRETE);
  under(west, [12.6, 15.8], DEEP, soffit);
  boards(west, [15.8, 17.8], DEEP, soffit);
  b.use(CONCRETE);
  under(west, [17.8, 19.6], DEEP, soffit);
  under(west, [20.2, 25], DEEP, tall);
  under(west, [25, 27.9], DEEP, () => 2.72);
  boards(west, [27.9, 31], DEEP, () => 2.72);
  b.use(CONCRETE);
  under(west, [31, 39.4], DEEP, () => 2.72);
  boards(west, [25, 38.7], 3.1, tall);
  b.use(METAL);
  west.block([25, 39.3], [2.7, 3.12], 0.05);

  b.use(FRAME, 0x141414);
  west.block([7.1, 8.4], [-0.35, 2.3], 0.05);
  west.block([28.9, 30.5], [-0.05, 2.4], 0.05);
  b.use(0x404040, 0x484848);
  west.block([14.2, 15.6], [0.2, 2.6], 0.04);
  b.use(PALE);
  west.block([14.14, 15.66], [0.12, 0.2], 0.1);

  const north = new Elevation(b, [7, 11.05], [x, 11.05]);
  b.use(CONCRETE);
  north.block([0, 16.2], [DEEP, over(11) - THICK], 0, -0.1);
}

/** Paving, benches and the low walls round it. */
function terrace(b: ModelBuilder) {
  b.use(0x808080);

  for (const [x, z, y] of [
    [
      [6.9, 10.4],
      [11, 25.7],
      [0.1, 0.1],
    ],
    [
      [6.9, 10.4],
      [25.7, 30.4],
      [0.1, 0.95],
    ],
    [
      [2.4, 9.4],
      [-6.6, 11],
      [0.03, 0.03],
    ],
  ] as const)
    across(b, x, [
      [z[0], DEEP],
      [z[0], y[0]],
      [z[1], y[1]],
      [z[1], DEEP],
    ]);

  // Benches: a slab on two uprights.
  b.use(PALE, 0x101010);

  for (const [x, z] of [
    [7.9, 25.3],
    [7.9, 18.2],
    [6.6, 6.4],
    [6.6, -3.2],
  ]) {
    b.box([x, 0.48, z - 0.95], [x + 0.55, 0.56, z + 0.95]);
    b.box([x, 0, z - 0.95], [x + 0.55, 0.48, z - 0.75]);
    b.box([x, 0, z + 0.75], [x + 0.55, 0.48, z + 0.95]);
  }

  /** A low wall between two places, with its top at each. */
  const kerb = ([p, y]: Post, [q, z]: Post) => {
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const dx = (-(q[1] - p[1]) / long) * 0.2;
    const dz = ((q[0] - p[0]) / long) * 0.2;

    const section = ([at, top]: Post): Vec[] => [
      [at[0] - dx, top - 2.2, at[1] - dz],
      [at[0] + dx, top - 2.2, at[1] + dz],
      [at[0] + dx, top, at[1] + dz],
      [at[0] - dx, top, at[1] - dz],
    ];

    b.loft([section([p, y]), section([q, z])]);
  };

  b.use(0xb8b8b8, 0x0c0c0c);
  b.box([10.4, DEEP, 16.4], [11.2, 0.55, 25.7]);
  b.box([9.4, DEEP, 0.6], [10.3, 0.5, 6.7]);

  const lines: Post[][] = [
    [
      [[10.6, 25.7], 0.55],
      [[13.1, 28.3], 0.85],
      [[15.8, 31.3], 1.35],
      [[17.8, 33.9], 1.8],
    ],
    [
      [[7.9, 30.5], 1.98],
      [[11.8, 31.8], 1.7],
      [[14.5, 32.4], 1.65],
      [[16.8, 34.4], 1.95],
    ],
  ];

  for (const line of lines)
    line.slice(1).forEach((post, i) => kerb(line[i], post));

  // The handrail beside the path.
  b.use(METAL);

  const rail: Vec[] = [
    [10.4, 0.95, 26.2],
    [12.9, 1.25, 28.7],
    [15.6, 1.75, 31.7],
  ];

  rail.slice(1).forEach((q, i) => b.cylinder(rail[i], q, 0.03));

  for (const [x, y, z] of rail)
    board(b, [x, z], [x + 0.05, z], [y - 1, y], 0.05);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  roofs(b);
  onTop(b);
  front(b, glass);
  porch(b);
  wing(b, glass);
  rear(b);
  terrace(b);

  return {
    solid: b.build().rotateY(TURN),
    glass: glass.build().rotateY(TURN),
  };
}

export const zooNest: Civic = {
  id: "zooNest",
  name: "The Nest",
  osm: 795454620,
  site: [1749319.9, 5424161.3, 51.6],
  instead: "building",
  create,
};
