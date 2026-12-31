import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { deck, slab } from "./southCubaParts";
import { Elevation, type Span } from "./elevation";
import { footway, fronts, PROUD } from "./ghuzneeParts";
import { around, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import { lamps, returns, shopRow } from "./upperCubaParts";
import { hangingSign } from "./warehouseParts";
import type { Civic } from "./types";

// The Wellington, the flats at 233 Cuba Street: a tower in dark ribbed metal and
// stone panels, set back over a lower front with a metal box that carries the
// name and a long window under a thin roof, and S&S Patels' superette and the
// textile bookshop Minerva at its foot.
//
// The council's block is all of its bulk. The front is off photos of it on
// realestate.co.nz (2025) and drivers' on KartaView (2018 and 2019); where
// things are, and all of the windows on its other three sides, are from the
// council's aerial photos (2022).
//
// Guessed: the doors at the street, and which flats are lit. The glass room on
// the lower roof isn't here, as the council's survey hasn't got it, nor are the
// words on the long window.

const STONE = 0x848484;
const JOINT = 0x6c6c6c;
const METAL = 0x4a4a4a;
const RIB = 0x3e3e3e;
const FRAME = 0x8a8a8a;
const BLIND = 0xa6a6a6;
const DARK = 0x3c3c3c;
const STEEL = 0x585858;

/** The front on the street, and the tower's over it. */
const LINE: Place[] = [
  [-20.9, -14],
  [-28.6, 3.5],
];

const TOWER: Place[] = [
  [-18.9, -7.3],
  [-24.5, 5.2],
];

const LONG = 19.12;
const ROOF = 12.6;

/** The floors of the tower's balconies. */
const FLOORS = [14, 17.1, 20.2, 23.3];

/** Halfway up the high windows of each floor, on the sides. */
const HIGH = [7.35, 10.5, 13.65, 16.8, 19.95, 23.1, 26.25];

const CLEAR: Look = { tone: 0.05, day: 0.14, night: 0.05, mesh: 0 };

const foot = (u: number) => 0.92 + u * 0.018;

/** Metal in long ribs, lying flat on a wall. */
function ribbed(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  every = 0.34
) {
  const { b } = wall;
  b.use(METAL);
  patch(wall, [l, r], [low, high], v);
  b.use(RIB);

  for (let y = low + every * 0.6; y < high - 0.05; y += every)
    patch(wall, [l, r], [y, y + every * 0.32], v + 0.006);
}

/** Clear glass on its own, with nothing drawn behind it. */
function rail(
  glass: PaneBuilder,
  wall: Elevation,
  from: Span,
  to: Span,
  y: Span
) {
  const [p, q] = straight(wall.place(...from), wall.place(...to), 1);

  glass.bay(p, q, {
    bay: 0,
    off: 0,
    foot: [y[0], y[0]],
    head: [y[1], y[1]],
    lookAt: CLEAR,
  });
}

/** A flat window in a pale frame, for the sides. */
function pane(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  v = 0.08,
  frame = FRAME
) {
  const { b } = wall;
  wall.glaze(glass, { u, y }, { v, across: 1, lit: 0.34, glow: 0x7a });
  b.use(frame);

  for (const [across, up] of [
    [[u[0], u[0] + 0.06], y],
    [[u[1] - 0.06, u[1]], y],
    [u, [y[0], y[0] + 0.07]],
    [u, [y[1] - 0.06, y[1]]],
  ] satisfies [Span, Span][])
    patch(wall, across, up, v + 0.02);
}

/** The metal box on the front, the name on it and a slot of a window. */
function box(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r]: Span = [0.75, 6.85];
  const [low, high]: Span = [7.46, 12.68];
  const v = 0.75;
  b.use(METAL);
  slab(wall, [l, r], [low, high], [-1.2, v]);
  ribbed(wall, [l, r], [low + 0.03, high - 0.06], v + 0.004, 0.21);

  // Its ends, ribbed as well.
  for (const [p, q] of [
    [
      [l, 0],
      [l, v],
    ],
    [
      [r, v],
      [r, 0],
    ],
  ] satisfies [Span, Span][])
    ribbed(
      new Elevation(b, wall.place(...p), wall.place(...q)),
      [0, v],
      [low + 0.03, high - 0.06],
      0.004,
      0.21
    );

  b.use(FRAME);
  wall.block([3.92, 6.6], [8.84, 9.5], v + 0.05, v);
  wall.glaze(
    glass,
    { u: [3.99, 6.53], y: [8.91, 9.43] },
    { v: v + 0.11, across: 1, lit: 1, glow: 0x60 }
  );
  b.use(0xc0c0c0, 0x282828);
  wall.letters("THE WELLINGTON", [2.72, 11.55, v + 0.01], 0.36, {
    depth: 0.05,
    weight: 0.24,
  });
}

/** The long window, under a thin dark roof that sails out over it. */
function ribbon(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r]: Span = [6.87, 19.02];
  wall.glaze(
    glass,
    { u: [l, r], y: [8.76, 11.35] },
    { v: 0.12, across: 4, lit: 1, glow: 0x5c, behind: 0x4c }
  );
  b.use(0x5a5a5a);
  patch(wall, [l, r], [11.35, 12.2], -0.1);
  wall.glaze(
    glass,
    { u: [l, r], y: [11.42, 12.1] },
    { v: -0.02, across: 6, lit: 1, glow: 0x50 }
  );
  b.use(STEEL);

  for (let i = 0; i <= 4; i++) {
    const u = l + ((r - l) * i) / 4;
    wall.block(around(u, 0.05), [8.7, 11.4], 0.2, 0.05, "upright");
  }

  for (const y of [8.74, 9.26, 9.78, 10.3, 10.82, 11.37])
    wall.block([l, r], around(y, 0.03), 0.17, 0.1);

  for (let i = 1; i < 6; i++)
    patch(wall, around(l + ((r - l) * i) / 6, 0.04), [11.4, 12.1], 0.01);
  b.use(DARK);
  slab(wall, [l - 0.02, r + 0.7], [12.16, 12.34], [-1.4, 1.15]);
}

/** What's between the canopy and those: glass, and a box of stone panels. */
function middle(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const [i, u] of lights([0.9, 6.78], 4, 0.1).entries())
    wall.glaze(
      glass,
      { u, y: [4.98, 7.42] },
      { v: 0.06, across: 1, lit: 0.6, glow: 0x74, seed: i * 3 + 1 }
    );
  b.use(FRAME);

  for (const u of [0.82, 3.84, 6.86])
    wall.block(around(u, 0.11), [4.7, 7.46], 0.2, 0, "upright");

  for (const u of [2.36, 5.32])
    patch(wall, around(u, 0.04), [4.98, 7.42], 0.08);

  // The dark slot between, and the one at the other end.
  for (const u of [
    [6.98, 8.12],
    [17.6, 19.02],
  ] satisfies Span[]) {
    b.use(DARK);
    patch(wall, u, [4.7, 8.76], -0.06);
    wall.glaze(
      glass,
      { u: [u[0] + 0.1, u[1] - 0.1], y: [5, 7.2] },
      { v: 0, across: 1, lit: 0.5, seed: u[0] }
    );
    b.use(STEEL);
    wall.block(u, [7.24, 7.42], 0.2, -0.06);
    wall.block(u, [8.52, 8.74], 0.12, -0.06);
  }

  const [l, r]: Span = [8.16, 17.56];
  const out = 0.32;
  b.use(STONE);
  wall.block([l, r], [4.7, 8.74], out);
  b.use(JOINT);

  for (const y of [5.6, 6.52, 7.46, 8.2])
    patch(wall, [l, r], around(y, 0.014), out + 0.004);

  for (let u = l + 1.55; u < r - 0.4; u += 1.55)
    patch(wall, around(u, 0.012), [4.7, 8.74], out + 0.004);

  // A mesh over the vent in it.
  b.use(DARK);
  patch(wall, [10.16, 12.6], [4.7, 7.46], out + 0.01);
  b.use(0x5c5c5c);

  for (let i = 0; i <= 8; i++)
    patch(
      wall,
      around(10.16 + (2.44 * i) / 8, i % 4 ? 0.014 : 0.04),
      [4.7, 7.46],
      out + 0.018
    );

  for (let y = 5; y < 7.4; y += 0.3)
    patch(wall, [10.16, 12.6], around(y, 0.012), out + 0.016);
}

/** The steel and glass canopy, with the superette's board along its edge. */
function canopy(wall: Elevation) {
  const { b } = wall;
  const line = [wall.place(0.1, 0), wall.place(LONG, 0)];
  const edge = [wall.place(0.1, 2.4), wall.place(LONG, 2.4)];
  b.use(0x747474);
  deck(b, line, edge, [4.72, 4.6]);
  b.use(0x666666);
  deck(b, line, edge, [4.66, 4.54], false);
  b.use(DARK);
  wall.block([0.1, LONG], [4.4, 4.66], 2.46, 2.36);

  for (let i = 0; i <= 8; i++) {
    const u = 0.16 + ((LONG - 0.28) * i) / 8;
    wall.block(around(u, 0.05), [4.4, 4.56], 2.36, 0);
  }

  for (const v of [0.8, 1.6])
    wall.block([0.1, LONG], [4.48, 4.56], v + 0.03, v);
  const front = 2.52;
  b.use(0x606060);
  slab(wall, [0.3, 7.6], [4.12, 4.78], [front - 0.08, front]);
  hangingSign(wall, [15.6, 3.42], {
    from: 0.5,
    wide: 1.7,
    tall: 0.46,
    board: 0xb4b4b4,
  });
}

/** One balcony: its floor, and clear glass round the sides that are open. */
function balcony(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  y: number,
  out: number,
  open: boolean
) {
  const { b } = wall;
  b.use(STEEL);
  wall.block([l, r], [y - 0.24, y - 0.04], out, 0);
  rail(glass, wall, [l, out - 0.04], [r, out - 0.04], [y, y + 1.05]);

  if (open) {
    rail(glass, wall, [l, 0], [l, out - 0.04], [y, y + 1.05]);
    rail(glass, wall, [r, out - 0.04], [r, 0], [y, y + 1.05]);
  }

  b.use(FRAME);

  for (let i = 0; i <= 3; i++)
    wall.block(
      around(l + 0.03 + ((r - l - 0.06) * i) / 3, 0.022),
      [y - 0.1, y + 1.05],
      out - 0.05,
      out - 0.09,
      "upright"
    );
}

/** The tower's front: balconies between two fins, stone, and windows. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const [wall] = fronts(b, TOWER, 0.06);
  const top = 28.5;
  const reach = 1.62;

  // Behind the balconies, a wall of dark glass; at the roof, louvres.
  b.use(DARK);
  patch(wall, [0, 4.3], [ROOF, 28.4], 0.01);

  for (const [i, y] of [10.9, ...FLOORS].entries()) {
    const sill = Math.max(y, ROOF);

    for (const [k, u] of lights([0.2, 4.08], 3, 0.08).entries())
      wall.glaze(
        glass,
        { u, y: [sill + 0.04, y + 2.6] },
        { v: 0.09, across: 1, lit: 0.45, glow: 0x84, seed: i * 7 + k }
      );
    b.use(FRAME);
    patch(wall, [0.2, 4.08], [y + 2.6, y + 2.72], 0.1);

    if (i) balcony(wall, glass, [0.12, 4.12], y, reach - 0.1, false);
  }

  b.use(STEEL);

  for (let i = 0; i < 7; i++)
    slab(
      wall,
      [0.12, 4.12],
      [26.5 + i * 0.27, 26.62 + i * 0.27],
      [reach - 0.34 - i * 0.02, reach - 0.3 - i * 0.02]
    );

  for (const [l, r, high] of [
    [-0.3, 0.12, top + 0.35],
    [4.12, 4.72, top + 0.2],
  ]) {
    b.use(METAL);
    slab(wall, [l, r], [ROOF, high], [-0.3, reach]);
    ribbed(wall, [l, r], [ROOF, high], reach + 0.004, 0.42);

    for (const [p, q] of [
      [
        [l, -0.3],
        [l, reach],
      ],
      [
        [r, reach],
        [r, -0.3],
      ],
    ] satisfies [Span, Span][])
      ribbed(
        new Elevation(b, wall.place(...p), wall.place(...q)),
        [0, reach + 0.3],
        [ROOF, high],
        0.004,
        0.42
      );
  }

  // The stair's green glass, a pane to each half floor.
  const stair: Span[] = Array.from({ length: 10 }, (_, i): Span => [
    ROOF + 0.05 + i * 1.57,
    ROOF + 1.57 + i * 1.57,
  ]);

  for (const [i, y] of stair.entries())
    wall.glaze(
      glass,
      { u: [4.78, 5.92], y },
      { v: 0.1, across: 1, lit: 1, glow: 0x50, behind: 0x40, seed: i }
    );
  b.use(FRAME);
  patch(wall, [4.72, 5.98], [ROOF, 28.4], 0.045);

  b.use(STONE);
  wall.block([5.98, 8.44], [ROOF, 28.4], 0.2);
  b.use(JOINT);

  for (let y = ROOF + 1.02; y < 28; y += 1.02)
    patch(wall, [5.98, 8.44], around(y, 0.016), 0.204);

  // The windows at the right, three with a balcony that hangs past the wall.
  for (const [i, y] of [10.9, ...FLOORS, 26.4].entries()) {
    const sill = Math.max(i === 4 ? y + 0.5 : y, ROOF);
    const head = Math.min(y + 2.62, 28.1);

    if (head - sill < 0.8) continue;

    for (const [k, u] of lights([8.5, 11.24], 2, 0.08).entries())
      wall.glaze(
        glass,
        { u, y: [sill + 0.05, head] },
        { v: 0.1, across: 1, lit: 0.5, glow: 0x84, seed: i * 5 + k + 40 }
      );

    if (i > 0 && i < 4) balcony(wall, glass, [8.5, 12.3], y, 1.4, true);
  }

  b.use(STONE);
  patch(wall, [8.44, 11.3], [ROOF, 28.4], 0.03);
  b.use(METAL);
  slab(wall, [11.3, 13.2], [ROOF, top + 0.4], [-0.3, 0.3]);
  ribbed(wall, [11.3, 13.2], [ROOF, top + 0.4], 0.304, 0.42);
}

interface Side {
  from: Place;
  to: Place;
  /** Runs of dark ribbed metal, from the ground or a roof up to the top. */
  dark?: readonly (readonly [Span, foot: number])[];
  /** A high window on each floor. */
  slots?: readonly (readonly [Span, floors: readonly number[]])[];
  /** A tall one, with a pale panel under it if it's `panelled`. */
  tall?: readonly (readonly [
    Span,
    floors: readonly number[],
    panelled: boolean,
  ])[];
}

const ALL = [0, 1, 2, 3, 4, 5, 6];
const UP = ALL.slice(1);

/** The other sides, by their walls in the council's block. */
const SIDES: readonly Side[] = [
  {
    // Towards the south-west: the near part of it.
    from: [-24.3, 4.7],
    to: [-7.3, 12.3],
    dark: [[[11.8, 12.9], 5]],
    slots: [
      [
        [0.6, 6.6],
        [1, 2, 3, 4],
      ],
    ],
    tall: [
      [[0.5, 3.6], [5, 6], false],
      [[3.8, 6.8], [5, 6], false],
      [[7.4, 10.2], UP, false],
      [[10.5, 11.7], UP, false],
      [[13.1, 15.5], UP, false],
      [[15.7, 18.3], ALL, true],
    ],
  },
  {
    // The part that stands out.
    from: [-7.5, 13.6],
    to: [-1.4, 16.3],
    slots: [
      [[0.35, 3.3], ALL],
      [[3.5, 6.2], ALL],
    ],
  },
  {
    // The far part.
    from: [-0.4, 14.1],
    to: [17.6, 22.1],
    dark: [
      [[3.5, 4.1], 6],
      [[6.2, 7.3], 6],
      [[13.2, 13.7], 6],
    ],
    tall: [
      [[0.3, 3.3], ALL, true],
      [[4.3, 6], UP, false],
      [[7.5, 9.9], UP, false],
      [[10.1, 13], ALL, true],
      [[13.9, 16.5], ALL, false],
    ],
  },
  {
    // The back.
    from: [18.5, 22.6],
    to: [24.7, 8.7],
    dark: [[[3.9, 7.8], 6.6]],
    slots: [
      [[0.9, 1.6], UP],
      [
        [3, 3.85],
        [0, 1, 2, 3, 4],
      ],
      [
        [3.95, 5.2],
        [0, 1, 2, 3, 4],
      ],
      [
        [5.7, 6.8],
        [5, 6],
      ],
      [
        [10.1, 11],
        [2, 3, 4, 5, 6],
      ],
    ],
    tall: [[[13.2, 14.7], ALL, false]],
  },
  {
    // Towards Vivian Street, from its far end.
    from: [16.9, 7.9],
    to: [-15.3, -6.5],
    dark: [[[7, 8.1], 6.6]],
    slots: [
      [
        [30.4, 33],
        [1, 2, 3, 4],
      ],
      [
        [33.2, 35],
        [1, 2, 3, 4],
      ],
    ],
    tall: [
      [[0.9, 3.8], ALL, true],
      [[4.1, 6.8], ALL, false],
      [[8.3, 10.4], ALL, false],
      [[30.4, 33], [5, 6], false],
      [[33.2, 35], [5, 6], false],
      [[28.2, 30.2], UP, false],
    ],
  },
  {
    from: [6, 0.1],
    to: [-0.4, -2.7],
    slots: [
      [
        [0.6, 3.6],
        [3, 4, 5, 6],
      ],
      [
        [3.8, 6.6],
        [3, 4, 5, 6],
      ],
    ],
  },
  {
    from: [-4.2, -4.3],
    to: [-6.7, -5.5],
    tall: [[[0.3, 2.4], UP, false]],
  },
  {
    from: [-15.6, -5.8],
    to: [-18.9, -7.3],
    slots: [
      [
        [0.3, 3.1],
        [2, 3, 4, 5],
      ],
    ],
    tall: [[[0.3, 3.1], [6], false]],
  },
];

function sides(b: ModelBuilder, glass: PaneBuilder) {
  for (const { from, to, dark = [], slots = [], tall = [] } of SIDES) {
    const wall = new Elevation(b, from, to);

    for (const [u, low] of dark) ribbed(wall, u, [low, 28.35], 0.04, 0.6);

    for (const [u, floors] of slots)
      for (const k of floors)
        pane(wall, glass, u, [HIGH[k] - 0.34, HIGH[k] + 0.34]);

    for (const [u, floors, panelled] of tall)
      for (const k of floors) {
        const low = HIGH[k] - 1.6;
        pane(wall, glass, u, [low, HIGH[k] + 0.62]);

        if (!panelled) continue;
        b.use(BLIND);
        patch(wall, u, [low - 0.86, low - 0.02], 0.06);
      }
  }
}

export const cuba237: Civic = {
  id: "cuba-237",
  name: "The Wellington, 233 Cuba Street",
  osm: 254945189,
  site: [1748598.4, 5426901.4, 14.3],
  joined: true,
  // The council's own canopy.
  gone: [{ outline: footway(LINE, 3.6), high: 5.6 }],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const [wall] = fronts(b, LINE);
    box(wall, glass);
    ribbon(wall, glass);
    middle(wall, glass);
    canopy(wall);
    returns(wall, STONE, [0, ROOF]);
    b.use(DARK);
    wall.block([0, 0.72], [4.7, ROOF - 0.2], 0, -PROUD);
    shopRow(
      wall,
      glass,
      [
        { u: [0.5, 3], across: 2, show: "goods" },
        { u: [3.3, 4.7], door: true, across: 2 },
        { u: [5, 7.6], across: 2, show: "goods" },
        { u: [8.3, 10.5], door: true, across: 2 },
        { u: [10.9, 13.3], across: 2, show: "nothing" },
        { u: [13.7, 14.8], door: true, across: 1 },
        { u: [15.1, 18.7], across: 3, show: "goods" },
      ],
      {
        foot,
        top: 3.95,
        up: 4.72,
        tone: 0x565656,
        frame: 0x747474,
        riser: 0.3,
        seed: 233,
      }
    );
    lamps(wall, [0.6, LONG - 0.6], 4.52, 1.2, 2.6);
    tower(b, glass);
    sides(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
