import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { lettersOn, wallFrom } from "./faces";
import { flat, type Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Te Ara Hihiko, Massey's creative arts building of 2012 (Athfield
// Architects): a long glass-ended box on timber legs, over an open stair, with
// a stair wrapped in mesh at its uphill end and a low wing behind timber fins
// at the other.
//
// The council's 2022 model has the box, the undercroft, a ramp for the steps, the
// curved concrete wall and the wing, which is a block of its own next door. The long
// sides' windows were read off the council's aerial photos (2022), and so was
// where their coloured strips go. The ends, the fins, the legs, the mesh and
// the lettering are off Athfield's and the Institute of Architects' photos,
// all of them taken at dusk.
//
// Guessed: how thick things are, the mesh's own stair, which is only a wall
// behind it here with the lamps on, and the wing's end that faces away from
// the photos. The strips are greens and blues in life.

const PALE = 0xb0b0b0;
const WHITE = 0xc4c4c4;
const DARK = 0x444444;
const FRAME = 0x3a3a3a;
const TIMBER = 0x767676;
const PLY = 0x8c8c8c;
const CONCRETE = 0x7c7c7c;
const ORANGE = 0x969696;
const LAMP_OFF = 0x808080;

/** The strips' colours, and how brightly each is lit from behind at night. */
const STRIPS = [
  [0x5a5a5a, 0x3c3c3c],
  [0x707070, 0x585858],
  [0x626262, 0x484848],
  [0x808080, 0x6a6a6a],
] as const;

const MESH: Look = { tone: 0.5, day: 0.9, night: 0.5, mesh: 1 };
const MESH_THIN: Look = { tone: 0.45, day: 0.7, night: 0.3, mesh: 1 };

/** The box's floors: each one's window sill and head. */
const UPPER: Span = [10.75, 14.35];
const LOWER: Span = [6.85, 10.4];
const TOP = 14.5;

const around = (u: number, half: number): Span => [u - half, u + half];

const patch = (side: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  side.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** A small window in a thick black frame. */
function vent(
  side: Elevation,
  u: Span,
  y: Span,
  v: number,
  [hex, glow]: readonly [number, number] = [0x606060, 0x707070]
) {
  const { b } = side;
  const edge = 0.07;

  b.use(FRAME);
  side.block(u, y, v, 0.02);
  b.use(hex, glow);
  patch(side, [u[0] + edge, u[1] - edge], [y[0] + edge, y[1] - edge], v + 0.01);
}

/** The coloured strips down a long side, one or two to a group of windows. */
function strips(side: Elevation, places: readonly number[], [low, high]: Span) {
  places.forEach((u, i) => {
    const colour = STRIPS[(i * 7 + Math.round(low)) % STRIPS.length];
    const span = around(u, 0.17);

    side.b.use(colour[0], colour[1]);
    side.block(span, [low, high], 0.05, 0.01, "upright");

    for (const [from, to] of [
      [0.28, 0.5],
      [0.56, 0.78],
    ])
      vent(
        side,
        span,
        [low + (high - low) * from, low + (high - low) * to],
        0.09,
        colour
      );
  });
}

/** An end wall's upright frames, from its foot to its head. */
function mullions(side: Elevation, span: Span, count: number, y: Span) {
  side.b.use(PALE);

  for (let i = 0; i <= count; i++) {
    const u = span[0] + ((span[1] - span[0]) * i) / count;
    side.block(around(u, 0.04), y, 0.16, 0, "upright");
  }
}

/** Timber fins that stand out from a wall. */
function fins(
  side: Elevation,
  places: readonly number[],
  rise: Span,
  out = 0.36
) {
  side.b.use(TIMBER, 0x080808);

  for (const u of places) side.block(around(u, 0.055), rise, out);
}

/** Evenly spaced, `every` m from `from` to no more than `to`. */
const steps = (from: number, to: number, every: number) =>
  Array.from(
    { length: Math.floor((to - from) / every + 1e-6) + 1 },
    (_, i) => from + every * i
  );

/** The long box: bands, strips and glass ends in deep frames. */
function box(b: ModelBuilder) {
  const south = new Elevation(b, [-3.2, 27.7], [18.4, -20.8]);
  const uphill = new Elevation(b, [18.4, -20.8], [9.6, -24.7]);
  const downhill = new Elevation(b, [-12, 23.8], [-3.2, 27.7]);
  const north = new Elevation(b, [1.7, -22.3], [-17.4, 20.5]);

  // Its places down the photo of that side, which starts 3.1 m before it.
  const off = (places: number[]) => places.map((p) => p - 3.1);

  strips(
    south,
    off([
      5.65, 7.8, 10.5, 12.85, 14.4, 18.35, 20.3, 22.45, 26.3, 27.7, 30, 32.5,
      33.9, 36, 37.4, 39.6, 41.2, 43, 45.7, 47.2, 49.5, 52.8, 54.5,
    ]),
    UPPER
  );
  strips(
    south,
    off([
      5.2, 7.65, 10, 12.5, 15, 18.35, 19.95, 22.5, 26, 27.3, 29.6, 32.2, 33.65,
      36.9, 39.2, 41.2, 43.1, 45.5, 46.9, 49.2, 52.5, 54,
    ]),
    LOWER
  );

  for (const side of [south, north]) {
    b.use(PALE);
    side.block([0, side.length], [10.5, 10.66], 0.08);
    b.use(DARK);
    side.block([-0.1, side.length + 0.1], [TOP - 0.12, TOP + 0.1], 0.18, -0.2);
    side.block([0, side.length], [6.3, 6.62], 0.1);
  }

  // The downhill end, over the way in.
  b.use(DARK);
  downhill.block([-0.1, 9.75], [TOP - 0.12, TOP + 0.1], 0.18, -0.2);
  downhill.block([0, 9.63], [5.62, 6.62], 0.06);
  south.block([0, 15.5], [5.62, 6.35], 0.05);
  b.use(PALE);
  downhill.block([0, 9.63], [10.45, 10.75], 0.12);

  for (const rise of [LOWER, UPPER]) {
    mullions(downhill, [0.1, 9.5], 8, rise);

    for (const [i, u] of [1.28, 3.62, 5.98, 8.32].entries())
      for (const [low, high] of [
        [0.12, 0.42],
        [0.5, 0.8],
      ])
        vent(
          downhill,
          around(u + (i % 2 ? 0.2 : -0.2), 0.17),
          [
            rise[0] + (rise[1] - rise[0]) * low,
            rise[0] + (rise[1] - rise[0]) * high,
          ],
          0.12
        );
  }

  // The uphill one is set back in a frame of the floors, walls and roof.
  const { length } = uphill;
  b.use(DARK);
  uphill.block([-0.2, length + 0.1], [TOP - 0.1, TOP + 0.14], 1.15, -0.2);
  uphill.block([0, length], [6.15, 6.5], 0.9);
  b.use(PALE);
  uphill.block([-0.12, 0.08], [6.5, TOP - 0.1], 1);
  uphill.block([length - 0.1, length + 0.08], [6.5, TOP - 0.1], 1);
  uphill.block([0.08, length - 0.1], [10.45, 10.7], 0.6, 0.03);
  b.use(PLY, 0x181818);
  uphill.block([0.08, length - 0.1], [TOP - 0.16, TOP - 0.1], 1.1, 0.05);

  for (const rise of [LOWER, UPPER]) {
    mullions(uphill, [0.15, length - 0.2], 8, rise);

    for (const u of [1.3, 3.6, 5.9, 8.2])
      vent(
        uphill,
        around(u, 0.5),
        [rise[0] + 1.25 + u * 0.04, rise[0] + 1.75 + u * 0.04],
        0.14
      );
  }

  // Legs along the uphill half, in the shade under it.
  b.use(TIMBER);

  for (const u of [30.4, 37.7, 45.1, 52.4])
    south.block(around(u, 0.2), [1, 6.3], 0.03, -0.35);
}

/** Under the downhill end: legs, beams, a timber ceiling and the way in. */
function undercroft(b: ModelBuilder, glass: PaneBuilder) {
  const south = new Elevation(b, [-3.2, 27.7], [18.4, -20.8]);
  const inner = new Elevation(b, [-10, 27.8], [-1.6, 11.3]);

  b.use(PLY, 0x1e1e1e);
  flat(
    b,
    [
      [-8.6, 25.25],
      [-3.3, 27.55],
      [3, 13.45],
      [-1.7, 11.4],
    ],
    5.56,
    false
  );

  // Pale boards hung from it, with a pattern cut in them.
  b.use(PALE, 0x202020);

  for (const u of [3, 5.1, 7.2]) {
    const corners = [
      [-0.35, -1],
      [0.35, -1],
      [0.75, -4.2],
      [0.05, -4.2],
    ].map(([along, v]) => south.place(u + along, v));

    flat(b, corners, 5.4, false);
  }

  for (const u of [1.3, 8.35, 15.4]) {
    b.use(TIMBER, 0x0c0c0c);
    south.block(around(u, 0.27), [u < 2 ? -2.4 : 0.05, 5.5], -2.5, -2.95);

    // The beam on its head, deepest there, out to the box's edge.
    for (const outline of [
      [
        [-2.75, 4.5],
        [-0.3, 5.25],
        [-0.3, 5.55],
        [-2.75, 5.55],
      ],
      [
        [-2.75, 5.55],
        [-6.1, 5.55],
        [-6.1, 5.1],
        [-2.75, 4.5],
      ],
    ])
      b.loft(
        [u - 0.16, u + 0.16].map((along) =>
          outline.map(([v, y]): Vec => south.at([along, y, v]))
        )
      );
  }

  // The white wall by the steps, with the building's number and name.
  b.use(WHITE, 0x101010);
  inner.block([5.2, 10.7], [-3.4, 3.05], 0.24);
  b.use(ORANGE, 0x0c0c0c);
  inner.letters("12", [9.3, 1.1, 0.25], 1.6, { flat: true, weight: 0.2 });
  lettersOn(
    b,
    wallFrom([-10, 27.8], [-1.6, 11.3]),
    "TE ARA HIHIKO",
    { left: 5.4, y: 2.9, off: 0.26 },
    { size: 0.46, turn: -90, weight: 0.2 }
  );

  // Glass doors past it in a deep white frame, and windows over them all.
  inner.glaze(
    glass,
    { u: [11.1, 14.5], y: [0.12, 2.75] },
    { v: 0.24, across: 3, lit: 1, glow: 0xb4, behind: 0x40 }
  );
  b.use(WHITE, 0x101010);
  inner.block([10.8, 11.1], [0, 3.05], 0.6);
  inner.block([14.5, 14.8], [0, 3.05], 0.6);
  inner.block([11.1, 14.5], [2.75, 3.05], 0.6);

  inner.glaze(
    glass,
    { u: [4.8, 17.4], y: [3.35, 5.5] },
    { v: 0.24, across: 14, lit: 1, glow: 0xa0, behind: 0x40 }
  );
  fins(inner, steps(4.8, 17.4, 0.9), [3.2, 5.55], 0.5);
}

/** Where the council's wall outside the steps stands, as it bends. */
function outside(u: number) {
  const bends = [
    [0, 0.13],
    [1.78, 0.13],
    [8.85, 0.23],
    [11.45, -0.2],
    [15.5, 0.16],
  ];

  const i = Math.max(
    1,
    bends.findIndex(([at]) => at >= u)
  );

  const [[l, from], [r, to]] = [bends[i - 1], bends[i]];

  return from + ((to - from) * (u - l)) / (r - l);
}

/** The steps up under it, with a wall down the middle and one outside. */
function flights(b: ModelBuilder) {
  const south = new Elevation(b, [-3.2, 27.7], [18.4, -20.8]);

  const outer = new Elevation(
    b,
    south.place(-2.5, -0.3),
    south.place(13, -1.2)
  );

  // A little over the council's ramp, and on down to the ground as drawn.
  const [first, last] = [-2.9, 6.4];
  const count = 30;
  const going = (last - first) / count;

  for (let i = 0; i < count; i++) {
    const u = first + going * i;
    const y = 0.14 - (count - 1 - i) * 0.178;

    const spans: Span[] =
      u < 2
        ? [
            [-5.95, -3.12],
            [-2.38, -0.5],
          ]
        : [[-5.95, -0.6]];

    for (const [far, near] of spans) {
      b.use(0x8e8e8e, 0x0c0c0c);
      flat(
        b,
        [
          [u, near],
          [u + going, near],
          [u + going, far],
          [u, far],
        ].map(([along, v]) => south.place(along, v)),
        y,
        true
      );
      b.use(0x6c6c6c, 0x080808);
      b.quad(
        south.at([u + 1, y, near]),
        south.at([u, y - 0.18, near]),
        south.at([u, y, near]),
        south.at([u, y, far]),
        south.at([u, y - 0.18, far])
      );
    }
  }

  b.use(0x9a9a9a, 0x141414);
  south.block([-1.5, 2.05], [-5.5, -2.36], -2.36, -3.14);

  b.use(0xa0a0a0, 0x202020);

  // Outside, its top climbs with the steps between level lengths. The far end
  // hangs over a door.
  for (const [[l, r], [from, to], foot, out] of [
    [[0, 3.2], [-4, -1.6], -6, 0.04],
    [[3.2, 5.8], [-1.05, -1.05], -6, 0.12],
    [[5.8, 8.75], [-0.4, 1], -6, 0.04],
    [[8.75, 11.3], [1, 1], -6, 0.1],
    [[11.3, 15.5], [1, 1], -2.4, 0.3],
  ] as const)
    b.loft(
      [-0.2, out].map((v) => [
        outer.at([l, foot, outside(l) + v]),
        outer.at([r, foot, outside(r) + v]),
        outer.at([r, to, outside(r) + v]),
        outer.at([l, from, outside(l) + v]),
      ])
    );

  for (const [l, r, hex, low, high] of [
    [11.35, 13.5, 0x4a4a4a, -5.4, -2.45],
    [13.6, 14.7, DARK, -3.7, -2.5],
  ]) {
    b.use(hex);
    b.loft(
      [0, 0.06].map((v) => [
        outer.at([l, low, outside(l) + v]),
        outer.at([r, low, outside(r) + v]),
        outer.at([r, high, outside(r) + v]),
        outer.at([l, high, outside(l) + v]),
      ])
    );
  }

  // Handrails up one side of each flight.
  b.use(DARK);

  for (const v of [-5.75, -2.2]) {
    const rail = (u: number) => -4.12 + ((u - first) * 5.22) / (last - first);

    b.cylinder(
      south.at([first, rail(first), v]),
      south.at([last, rail(last), v]),
      0.035
    );

    for (let u = first + 0.1; u < last; u += 1.5)
      south.block(
        [u - 0.03, u + 0.03],
        [rail(u) - 0.95, rail(u)],
        v + 0.03,
        v - 0.03
      );
  }
}

/** The low wing beyond: dark panels with corner windows, behind the fins. */
function wing(b: ModelBuilder, glass: PaneBuilder) {
  const [corner, bend]: Place[] = [
    [-10.22, 37.02],
    [-10.03, 28.3],
  ];

  const east = new Elevation(b, corner, bend);
  const south = new Elevation(b, [-22.35, 37.33], corner);
  const inner = new Elevation(b, [-10, 27.8], [-1.6, 11.3]);
  const [floor, roof] = [-1.15, 6.9];
  const lit = { lit: 1, glow: 0xb0, behind: 0x40 };

  b.use(DARK);
  east.block([0, east.length], [floor, roof], 0.06);
  south.block([0, south.length], [floor, roof], 0.06);
  inner.block([0, 2.3], [-0.7, roof - 0.35], 0.12);
  b.use(0x9c9c9c, 0x0c0c0c);
  inner.block([0, 5.15], [-5.6, -0.72], 0.14);

  // A thin dark roof edge, over all three.
  for (const [side, to] of [
    [east, east.length],
    [south, south.length],
    [inner, 2.4],
  ] as const)
    side.block([-0.1, to + 0.1], [roof - 0.1, roof + 0.12], 0.42, -0.3);

  // Upstairs, windows round the corner and along. Below, it's darker glass.
  for (const [side, u, y, across, bright] of [
    [east, [0.2, 0.9], [2.8, 6.3], 1, true],
    [east, [1.9, 5.9], [2.8, 6.3], 4, true],
    [east, [6.9, 8.5], [2.8, 6.3], 2, true],
    [east, [0.3, 5.3], [-0.9, 2.3], 5, false],
    [east, [6.6, 8.5], [-0.9, 2.3], 2, false],
    [inner, [0.4, 2.2], [2.8, 6.3], 2, true],
    [inner, [0.4, 4.6], [-0.7, 2.7], 4, true],
    [south, [7.4, 8.7], [2.8, 6.3], 1, true],
    [south, [8.9, 11.9], [2.8, 6.3], 3, true],
    [south, [9.8, 11.9], [-0.9, 2.3], 2, false],
    [south, [3.2, 7], [0.3, 1], 1, false],
  ] as const) {
    side.glaze(
      glass,
      { u, y },
      {
        v: side === inner ? 0.2 : 0.14,
        across,
        ...(bright ? lit : { lit: 0 }),
      }
    );

    if (u[1] - u[0] < 1.8 || y[1] - y[0] < 2) continue;

    // An opening light in a black frame, as its long black line shows.
    b.use(FRAME);

    for (const line of [0.95, 1.5])
      side.block(
        u,
        [y[0] + line, y[0] + line + 0.08],
        side === inner ? 0.24 : 0.18,
        0.1
      );
  }

  fins(east, [0.05, 0.6, 1.15, 1.7, 6.1, 6.5], [floor, roof - 0.1]);
  fins(east, [2.6, 3.4, 4.2, 5, 5.6, 7.3, 8.1], [floor, 2.55]);
  fins(east, [3.2, 4.6, 7.7, 8.55], [2.7, roof - 0.1]);
  fins(inner, [0.3, 1, 1.7, 2.4], [floor, roof - 0.4], 0.42);
  fins(inner, [3.1, 3.8, 4.5], [floor, 5.5], 0.42);
  fins(south, steps(8.9, 11.9, 0.6), [floor, 2.55]);

  // The ground floor's set back under it, with a glass door that rolls up.
  b.use(PALE);
  east.block([0.7, 1.9], [-5.6, floor], 0.05);
  b.use(DARK);
  east.block([0, 8.7], [floor - 0.3, floor], 0.36);
  east.glaze(
    glass,
    { u: [2, 5.6], y: [-5.05, -2.5] },
    { v: 0.1, across: 1, lit: 1, glow: 0x70 }
  );
  b.use(PALE);

  for (const y of [-5, -4.38, -3.76, -3.14, -2.52])
    east.block([2, 5.6], [y - 0.05, y + 0.05], 0.14, 0.06);

  east.glaze(
    glass,
    { u: [6.7, 8.6], y: [-5.05, -2.5] },
    { v: 0.1, across: 2, lit: 1, glow: 0xa0 }
  );
}

/** The outside stair at the uphill end, in a curtain of mesh. */
function stair(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, [8.4, -26.4], [5.2, -27.8]);
  const side = new Elevation(b, [5.2, -27.8], [2.6, -21.9]);
  const back = new Elevation(b, [7.3, -24.1], [8.4, -26.4]);
  const [foot, head] = [5.55, 13.95];
  const out = 0.4;

  for (const [wall, [l, r], bays] of [
    [north, [0, north.length], 3],
    [side, [0, 2.4], 2],
    [back, [0, back.length], 2],
  ] as const) {
    // What's behind it is lit all the way up.
    for (const [low, high, glow] of [
      [foot, 8, 0x646464],
      [8, 11, 0x4c4c4c],
      [11, head, 0x5a5a5a],
    ] as const) {
      b.use(0x747474, glow);
      patch(wall, [l, r], [low, high], 0.05);
    }

    b.use(FRAME);
    patch(wall, [l, r], [3, 5], 0.04);
    b.use(DARK);
    wall.block([l - out, r + out], [4.98, 5.14], out);
    b.use(PALE);
    wall.row([l - out, r + out], [5.14, foot], out - 0.05, 0.16, 0.03);

    const stations = straight(
      wall.place(l - (wall === back ? 0 : out), out),
      wall.place(r + (wall === side ? 0 : out), out),
      bays
    );

    for (let i = 0; i < bays; i++)
      glass.bay(stations[i], stations[i + 1], {
        bay: i,
        off: 0,
        foot: [foot, foot],
        head: [head, head],
        cuts: [
          [9.5, 9.5],
          [10.4, 10.4],
          [13.1, 13.1],
        ],
        lookAt: (_, y) =>
          (y > 9.5 && y < 10.4) || y > 13.1 ? MESH_THIN : MESH,
      });

    // Rails it's hung from.
    b.use(0x686868);

    for (const y of [9.5, 10.4, 13.1])
      wall.block(
        [l - out, r + out],
        [y - 0.04, y + 0.04],
        out - 0.04,
        out - 0.1
      );
  }

  b.use(DARK);

  const lid: Place[] = [
    back.place(0, out + 0.05),
    north.place(-out - 0.05, out + 0.05),
    north.place(north.length + out + 0.05, out + 0.05),
    side.place(2.5, out + 0.05),
  ];

  b.loft([head, head + 0.12].map((y) => lid.map(([x, z]): Vec => [x, y, z])));

  // Lamps that climb with the stair.
  b.use(LAMP_OFF, 0xffffff);

  for (const [wall, from, to] of [
    [north, [1.1, 12.5], [2, 12.1]],
    [north, [2.3, 11.9], [3.1, 11.5]],
    [side, [0.2, 8.7], [0.8, 7.9]],
    [side, [1, 7.6], [1.7, 6.7]],
  ] as const)
    wall.face(
      [
        [from[0], from[1] - 0.06, 0.08],
        [to[0], to[1] - 0.06, 0.08],
        [to[0], to[1] + 0.06, 0.08],
        [from[0], from[1] + 0.06, 0.08],
      ],
      [0, 0, 1]
    );

  // The tall concrete wall beside it, and the number on that.
  b.use(CONCRETE);
  side.block([2.45, side.length + 0.05], [2.5, 14.75], 0.5, 0);
  b.use(ORANGE + 0x202020);
  side.letters("12", [4.6, 4.5, 0.51], 1.5, { flat: true, weight: 0.2 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  box(b);
  undercroft(b, glass);
  flights(b);
  wing(b, glass);
  stair(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const teAraHihiko: Civic = {
  id: "teAraHihiko",
  name: "Te Ara Hihiko",
  osm: 839522177,
  site: [1748661.1, 5426198.3, 34.8],
  create,
};
