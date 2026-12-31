import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, shops } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, ends, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Plumbers Building at 124 Wakefield Street, a merchants' warehouse of 1923
// with two floors more put on it in 1933 (which the papers of that year tell):
// a pale rendered front, four wide windows one over another between two narrow
// bays, with a great cornice left halfway up where the roof once was. It's a
// front on the council's block, under the set-back floors that has already.
//
// The front is off the council's photos from the air of 2022. The foot, with
// its dark stone, studded steel doors and glass canopy, is off an agent's photos
// of 126 Wakefield Street (2025). Guessed: the bars of the upper windows, how
// far things stand out, and just how the shop windows are spaced.

const WALL = 0x8c8c8c;
const TRIM = 0x9c9c9c;
const LINE = 0x747474;
const SASH = 0x5c5c5c;
const GRANITE = 0x3e3e3e;
const STEEL = 0x9a9a9a;
const DARK = 0x4a4a4a;

const [LONG, TOP] = [14.42, 20.3];
const MIDDLE = LONG / 2;

/** The wall's face, and the piers' in front of it. */
const [FACE, PIER, GLASS] = [0.34, 0.48, 0.16];

const sides = [-1, 1];
const NARROW = 5.78;

/** The feet of the four floors of windows, and their heads. */
const FLOORS: Span[] = [
  [16.95, 18.5],
  [13.72, 15.25],
  [10.12, 11.8],
  [6.92, 8.6],
];

const WIDE = around(MIDDLE, 3.95);

function windows(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const holes = FLOORS.flatMap((y): Opening[] => [
    { u: WIDE, y },
    ...sides.map((side): Opening => ({
      u: around(MIDDLE + side * NARROW, 0.55),
      y,
    })),
  ]);

  b.use(WALL);
  e.skin([0, LONG], [4.9, TOP], FACE, holes, GLASS);

  for (const [i, hole] of holes.entries()) {
    const wide = hole.u[1] - hole.u[0] > 2;

    // The wide ones are lit by the bay, as rooms are.
    for (const [k, u] of (wide
      ? [0, 1, 2, 3].map((n): Span => [
          hole.u[0] + (n * 7.9) / 4,
          hole.u[0] + ((n + 1) * 7.9) / 4,
        ])
      : [hole.u]
    ).entries())
      sashes(
        e,
        glass,
        { u, y: hole.y },
        {
          v: GLASS,
          paint: SASH,
          meet: 0.66,
          across: wide ? 4 : 2,
          lit: 0.4,
          seed: i * 13 + k * 5,
          frame: 0.05,
        }
      );
  }
}

function mouldings(e: Elevation) {
  const { b } = e;
  b.use(WALL);

  // The piers go up past everything but the cornice.
  for (const side of sides) {
    const at = around(MIDDLE + side * 4.55, 0.3);
    e.block(at, [5.2, 12.1], PIER, FACE, "upright");
    e.block(at, [13.1, 18.9], PIER, FACE, "upright");
  }

  for (const u of [0.2, LONG - 0.2])
    e.block(around(u, 0.2), [5.2, 18.9], PIER - 0.04, FACE, "upright");

  // A frame round each wide window.
  b.use(LINE);

  for (const [low, high] of FLOORS) {
    patch(
      e,
      [WIDE[0] - 0.24, WIDE[1] + 0.24],
      [high, high + 0.16],
      FACE + 0.01
    );

    for (const u of [WIDE[0] - 0.14, WIDE[1] + 0.14])
      patch(e, around(u, 0.05), [low, high], FACE + 0.01);
  }

  b.use(TRIM);

  // Ledges under the windows, the lowest of each pair the deepest.
  for (const [foot, head, out] of [
    [15.95, 16.62, 0.42],
    [9.38, 9.98, 0.3],
    [6.08, 6.74, 0.34],
  ] as const)
    for (const span of [
      [WIDE[0] - 0.25, WIDE[1] + 0.25],
      around(MIDDLE - NARROW, 0.98),
      around(MIDDLE + NARROW, 0.98),
    ] as const)
      e.moulding(span, [
        [FACE, foot],
        [FACE + out * 0.6, foot + 0.12],
        [FACE + out, foot + 0.34],
        [FACE + out, foot + 0.5],
        [FACE, head],
      ]);

  // The cornice of 1923: deep over the wide bay, and less over the others.
  e.moulding(around(MIDDLE, 4.9), [
    [FACE, 12.02],
    [FACE + 0.3, 12.14],
    [FACE + 0.42, 12.4],
    [FACE + 0.98, 12.5],
    [FACE + 1.06, 12.82],
    [FACE, 13.25],
  ]);

  for (const side of sides)
    e.moulding(around(MIDDLE + side * 6.05, 1.14), [
      [FACE, 12.02],
      [FACE + 0.3, 12.14],
      [FACE + 0.56, 12.48],
      [FACE + 0.6, 12.8],
      [FACE, 13.25],
    ]);

  e.row(around(MIDDLE, 4.8), [12.24, 12.46], FACE + 0.62, 0.52, 0.24, FACE);

  // The parapet's panel, and its small cornice and coping.
  e.moulding(
    [-0.02, LONG + 0.02],
    [
      [FACE, 18.75],
      [FACE + 0.26, 18.88],
      [FACE + 0.3, 19.06],
      [FACE, 19.12],
    ]
  );
  e.moulding(
    [-0.02, LONG + 0.02],
    [
      [FACE, 20],
      [FACE + 0.12, 20.04],
      [FACE + 0.12, TOP + 0.04],
      [-0.4, TOP + 0.04],
    ]
  );
  e.moulding(
    [-0.02, LONG + 0.02],
    [
      [FACE, 4.86],
      [FACE + 0.22, 4.94],
      [FACE + 0.3, 5.28],
      [FACE, 5.4],
    ]
  );
}

/** The dark stone foot, its steel doors and its shop windows. */
function street(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const door: Span = [1.85, 3.45];

  shops(
    e,
    glass,
    [
      { span: [3.95, 6.6], over: 4, seed: 37 },
      { span: [7.05, 13.7], door: [9.45, 10.75], over: 9, seed: 41 },
    ],
    {
      foot: () => 0.42,
      top: 3.3,
      v: FACE,
      tone: GRANITE,
      frame: STEEL,
      riser: 0.75,
      transom: 0.6,
      back: -0.26,
    }
  );

  // Plain steel panels over the glass, and the render over those.
  b.use(DARK);
  patch(e, [3.7, 13.95], [3.32, 3.72], FACE + 0.02);
  b.use(WALL);
  patch(e, [0, LONG], [3.65, 4.9], FACE);
  e.block([13.95, LONG], [0.1, 3.65], FACE + 0.03, FACE, "upright");
  b.use(STEEL);

  for (const u of [3.83, 6.83, 13.82])
    e.block(around(u, 0.06), [0.42, 3.32], FACE + 0.05, FACE, "upright");

  // Two studded steel doors in a frame of the same.
  patch(e, [door[0] - 0.08, door[1] + 0.08], [0.4, 3.2], FACE + 0.015);
  const half = (door[1] - door[0]) / 4;

  for (const side of sides) {
    const u = (door[0] + door[1]) / 2 + side * (half + 0.01);
    b.use(LINE);
    patch(e, around(u, half), [0.46, 2.72], FACE + 0.025);
    b.use(0xb8b8b8);

    for (const y of [0.72, 1.06, 1.4, 1.74, 2.08, 2.42])
      for (const k of [-0.28, 0, 0.28])
        patch(e, around(u + k, 0.02), around(y, 0.02), FACE + 0.04);
  }

  b.use(0xc4c4c4);
  e.letters("126", [0.92, 2.5, FACE + 0.02], 0.2, { flat: true, depth: 0.02 });
  e.letters("WAKEFIELD", [0.92, 2.2, FACE + 0.02], 0.17, {
    flat: true,
    depth: 0.02,
  });

  canopy(e);
}

/** Glass on steel arms that lean up from the wall, with a low gable in it. */
function canopy(e: Elevation) {
  const { b } = e;
  const [l, r, out] = [2, LONG - 0.5, 2.55];

  // How high its glass is, along it and out from the wall.
  const gable = (u: number) => Math.max(0, 0.9 * (1 - Math.abs(u - 7) / 1.6));

  const at = (u: number, v: number, down = 0) =>
    [u, 3.86 + gable(u) + (v - FACE) * 0.17 - down, v] as const;

  const lines = [l, 3.7, 5.4, 7, 8.6, 10.35, 12.1, r];

  for (const [i, u] of lines.entries()) {
    b.use(DARK);
    e.face(
      [
        at(u - 0.05, FACE, 0.5),
        at(u + 0.05, FACE, 0.5),
        at(u + 0.05, out, 0.1),
        at(u - 0.05, out, 0.1),
      ],
      [0, -1, 0.2]
    );

    for (const side of sides)
      e.face(
        [
          at(u + side * 0.05, FACE, 0.5),
          at(u + side * 0.05, FACE),
          at(u + side * 0.05, out),
          at(u + side * 0.05, out, 0.1),
        ],
        [side, 0, 0]
      );

    if (i === 0) continue;

    const from = lines[i - 1];

    for (const up of sides) {
      b.use(up > 0 ? 0x767676 : 0x666666);
      e.face(
        [at(from, FACE), at(u, FACE), at(u, out), at(from, out)],
        [0, up, 0]
      );
    }

    // The bars under the glass, and the gutter at its edge.
    b.use(DARK);

    for (const v of [FACE + 0.75, FACE + 1.45])
      e.face(
        [
          at(from, v, 0.02),
          at(u, v, 0.02),
          at(u, v + 0.08, 0.02),
          at(from, v + 0.08, 0.02),
        ],
        [0, -1, 0]
      );

    e.face(
      [
        at(from, out + 0.02, 0.14),
        at(u, out + 0.02, 0.14),
        at(u, out + 0.02, -0.04),
        at(from, out + 0.02, -0.04),
      ],
      [0, 0, 1]
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [12.5, -14.5], [2.3, -24.7]);

  windows(front, glass);
  mouldings(front);
  street(front, glass);
  b.use(WALL);
  ends(front, [0, LONG], [-0.1, TOP], FACE, -0.4);

  return { solid: b.build(), glass: glass.build() };
}

export const plumbers: Civic = {
  id: "plumbers",
  name: "Plumbers Building",
  osm: 256928898,
  site: [1748796.3, 5427534.5, 1.2],
  // The council's canopy, which the model makes again.
  gone: [
    {
      outline: [
        [11.12, -15.67],
        [3.83, -22.95],
        [6, -25.1],
        [13.28, -17.82],
      ],
      high: 5.6,
    },
  ],
  create,
};
