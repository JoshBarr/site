import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { arch, hood, pierced } from "./lowerCubaParts";
import { around, bar, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import {
  clear,
  DOWN,
  FACE,
  GLASS,
  joints,
  leads,
  narrowHead,
  roundHead,
  store,
  type Store,
} from "./wakefieldParts";
import { ledge } from "./warehouseParts";

// The other half of the bond store of 1907, at 272 Wakefield Street, all of it
// painted dark green: brick floors with round-headed windows, a gabled parapet
// with Goldingham and Beckett's name carved in it, and shops under flat arches
// with a picture framer in them. The half on the corner is in allen1.ts.
//
// The council's block has the walls and roof. The front was measured off the
// photos of its sale (Bayleys, 2023), square on, and the council's from the
// air (2022); it was still green in the agent's photo of the corner (OneRoof,
// October 2026).
//
// Guessed: how far things stand out, and what's behind the shops' glass. The
// framer's name and sign over the windows are left off.

const GREEN = 0x646464;
const TRIM = 0x747474;
const JOINT = 0x4e4e4e;
const BOARD = 0x525252;
const PAINT = 0x8c8c8c;

/** How far out the party wall's end is. */
const PARTY = FACE + 0.06;

/** Its right pier laps over the white half's end. */
const SPAN: Span = [0, 12.84];

const FRONT: Store = {
  span: SPAN,
  piers: [
    [0.25, 0.8],
    [4.25, 4.8],
    [8.75, 9.3],
    [12.26, 12.82],
  ],
  round: [
    [1.2, 3.6],
    [9.55, 11.9],
  ],
  narrow: [
    [5.4, 6.4],
    [6.85, 7.85],
  ],
  first: [
    [1.15, 2.2],
    [2.6, 3.65],
    [5.4, 6.45],
    [6.85, 7.9],
    [9.55, 10.6],
    [11.0, 12.0],
  ],
  tones: {
    wall: GREEN,
    ledge: TRIM,
    boss: 0x7e7e7e,
    relief: 0x4c4c4c,
    paint: PAINT,
  },
  bars: {
    up: [0.335, 0.665],
    across: [
      [9.42, 0, 0.335],
      [9.42, 0.665, 1],
      [9.72, 0.335, 0.665],
      [9.15, 0.335, 0.665],
    ],
  },
};

/** A moulded arch with little balls round it, a key and a foot each side. */
function beaded(wall: Elevation, u: Span) {
  const { b } = wall;
  const hole = roundHead(u);
  const half = (u[1] - u[0]) / 2;
  const middle = u[0] + half;

  const ring = (gap: number, wide: number, v: number) =>
    hood(wall, hole, { gap, wide, v, back: FACE });

  b.use(TRIM);
  ring(0.05, 0.4, FACE + 0.07);
  ring(0.36, 0.12, FACE + 0.15);
  ring(0.03, 0.06, FACE + 0.12);

  const line = arch(
    {
      u: [u[0] - 0.24, u[1] + 0.24],
      y: [hole.y[0], hole.y[1] + 0.24],
      rise: half + 0.24,
    },
    12
  );

  for (const [i, [along, y]] of line.entries())
    if (i && i < 12 && i !== 6)
      wall.disc(along, y, 0.075, FACE + 0.14, {
        sides: 6,
        back: FACE + 0.07,
      });

  wall.shape(
    [
      [middle - 0.11, 10.86],
      [middle + 0.11, 10.86],
      [middle + 0.17, 11.36],
      [middle - 0.17, 11.36],
    ],
    FACE + 0.2,
    FACE
  );

  for (const side of [-1, 1])
    ledge(
      wall,
      around(middle + side * (half + 0.27), 0.27),
      [9.5, 9.7],
      FACE + 0.17,
      FACE
    );
}

const flatArch = (u: Span, high: number, foot: number): Opening => ({
  u,
  y: [foot, high],
  rise: Math.min(0.55, (u[1] - u[0]) * 0.2),
});

const SHOPS = [
  flatArch([0.5, 3.3], 3.18, DOWN),
  flatArch([4.1, 7.15], 3.1, DOWN),
  flatArch([8.0, 9.1], 3.18, DOWN),
];

const DOOR = flatArch([10.1, 12.0], 3.18, DOWN);

function foot(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const holes = [...SHOPS, DOOR];

  b.use(GREEN);
  pierced(wall, SPAN, [DOWN, 4.6], FACE, holes, 0.02);
  joints(wall, SPAN, [-0.2, 0.2, 0.6, 1.0, 1.4, 1.8, 2.4, 2.85, 3.3], {
    v: FACE + 0.012,
    holes: holes.map((hole) => ({ ...hole, y: [hole.y[0], hole.y[1] + 0.1] })),
    tone: JOINT,
    thick: 0.045,
  });

  // The stones of each arch, as the joints between them.
  for (const { u, y, rise = 0 } of holes) {
    const middle = (u[0] + u[1]) / 2;
    const count = Math.round((u[1] - u[0]) / 0.42);

    for (let i = 0; i <= count; i++) {
      const share = (i / count) * 2 - 1;
      const at = middle + (share * (u[1] - u[0])) / 2;
      const low = y[1] - rise * share ** 2 + 0.04;
      const lean = share * 0.24;

      sheet(
        wall,
        [
          [at - 0.018, low],
          [at + 0.018, low],
          [at + lean + 0.018, 3.72],
          [at + lean - 0.018, 3.72],
        ],
        FACE + 0.014
      );
    }
  }

  b.use(TRIM);

  for (const span of clear(SPAN, 2.15, holes))
    ledge(wall, span, [2.06, 2.24], FACE + 0.12, FACE);

  for (const hole of holes) {
    const { u } = hole;

    // The arch's own curve, over the few flat lengths it's cut in.
    b.use(TRIM);
    wall.band(
      arch({ ...hole, y: [hole.y[0], hole.y[1] - 0.05] }, 10),
      0.13,
      FACE + 0.03,
      0.1
    );

    // A board fills each arch.
    b.use(BOARD);
    patch(wall, u, [2.15, hole.y[1]], 0.2);
    b.use(TRIM);
    bar(wall, u, [2.1, 2.2], 0.26, 0.04);
  }

  for (const [i, { u }] of SHOPS.entries()) {
    b.use(BOARD);
    wall.block(u, [DOWN, 0.12], 0.2, 0.02);
    b.use(TRIM);
    bar(wall, u, [0.1, 0.18], 0.25, 0.04);
    wall.glaze(
      glass,
      { u, y: [0.18, 2.1] },
      { v: GLASS, across: 1, lit: 1, glow: 0x7a, seed: i + 3 }
    );
    b.use(0x6e6e6e);

    for (const at of [u[0] + 0.05, u[1] - 0.05])
      patch(wall, around(at, 0.05), [0.18, 2.1], GLASS + 0.03);

    // Frames on show against the back of the window.
    const count = Math.round((u[1] - u[0]) / 0.6);

    for (let k = 0; k < count; k++) {
      const at = u[0] + ((k + 0.5) * (u[1] - u[0])) / count;
      const tall = [0.42, 0.62, 0.5][(k + i) % 3];
      const low = 0.75 + ((k * 2 + i) % 3) * 0.12;
      b.use(0x8a8a8a, 0x343434);
      patch(wall, around(at, 0.2), [low, low + tall], 0.045);
      b.use(0x4c4c4c, 0x181818);
      patch(wall, around(at, 0.14), [low + 0.06, low + tall - 0.06], 0.05);
    }
  }

  const [l, r] = DOOR.u;
  wall.glaze(
    glass,
    { u: [l, r], y: [-0.7, 2.1] },
    { v: GLASS, across: 2, lit: 1, glow: 0x60, seed: 9 }
  );
  b.use(0x606060);

  for (const at of [l + 0.06, l + 0.95, r - 0.06])
    patch(wall, around(at, 0.06), [DOWN, 2.1], GLASS + 0.03);
  b.use(0x9a9a9a);
  wall.letters("272", [(l + r) / 2, 2.38, 0.2], 0.27, {
    weight: 0.18,
    flat: true,
  });
}

function parapet(wall: Elevation) {
  const { b } = wall;
  b.use(GREEN);
  wall.block(SPAN, [12.0, 13.1], FACE, -0.22);
  wall.shape(
    [
      [2.35, 13.0],
      [10.8, 13.0],
      [10.8, 13.14],
      [6.5, 13.28],
      [2.35, 13.14],
    ],
    FACE + 0.02,
    -0.22
  );
  b.use(TRIM);
  wall.letters("GOLDINGHAM & BECKETT LTD", [6.55, 12.34, FACE], 0.44, {
    weight: 0.14,
    depth: 0.045,
  });

  // The party wall's end, rounded at its head.
  b.use(GREEN);
  wall.block([12.26, 12.82], [12.0, 13.14], PARTY, FACE);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wall = new Elevation(b, [10.79, -8.35], [-0.34, -13.58]);

  store(wall, glass, FRONT);

  for (const u of FRONT.round) beaded(wall, u);
  b.use(TRIM);

  for (const u of FRONT.narrow)
    hood(wall, narrowHead(u), {
      gap: 0.17,
      wide: 0.09,
      v: FACE + 0.12,
      back: FACE,
    });

  for (const u of FRONT.first)
    leads(
      wall,
      { u, y: [4.95, 6.2] },
      { v: GLASS + 0.036, up: [0.5], across: [[5.85]], wide: 0.03 }
    );

  parapet(wall);
  foot(wall, glass);

  b.use(TRIM);
  wall.moulding(
    [-0.02, SPAN[1]],
    [
      [FACE, 3.76],
      [FACE + 0.14, 3.8],
      [FACE + 0.14, 3.95],
      [FACE + 0.04, 3.98],
      [FACE + 0.04, 4.24],
      [FACE + 0.2, 4.32],
      [FACE + 0.24, 4.46],
      [FACE + 0.46, 4.54],
      [FACE + 0.46, 4.68],
      [FACE, 4.76],
    ]
  );

  return { solid: b.build(), glass: glass.build() };
}

export const wakefield274: Civic = {
  id: "wakefield-274",
  name: "Goldingham and Beckett’s Bond Store, 272 Wakefield Street",
  osm: 256666605,
  site: [1749287.6, 5427212.4, 2.3],
  create,
};
