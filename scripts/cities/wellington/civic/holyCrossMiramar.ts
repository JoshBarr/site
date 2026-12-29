import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { type Aspect, cross, facing, timber } from "./allSaintsHataitai";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Holy Cross Catholic Church on Miramar Avenue: a white church of 1961 under
// two curved roofs, with a square tower open at its top.
//
// The front, the tower and the porch are off J H Fearnley's photo of 1978 in
// Wellington City Recollect; the sides, the back and its cross off the
// council's aerial photos of 2022 and 2025. The parish shut it in 2024, for a
// time they say, so nothing's lit.
//
// The block has the tower as a solid box: `gone` leaves it out for this one.
//
// Guessed: how deep the fins between the windows are, and those on the side
// by the trees, which are taken to be the same as the other side's.

const WHITE = 0x929292;
const TRIM = 0xb0b0b0;
const RIBS = 0x7e7e7e;
const GROOVE = 0x6a6a6a;
const SHADE = 0x505050;
const DARK = 0x3a3a3a;
const FRAME = 0xa8a8a8;
const IRON = 0x565656;
const DOOR = 0x6e6e6e;

const DIM = { tone: 0.05, day: 0.72, night: 0.3, mesh: 0 };

const SOUTHWEST: Aspect = { from: [-12.52, -7.88], right: [0.8463, 0.5327] };
const NORTHWEST: Aspect = { from: [5.23, -9.33], right: [-0.4891, 0.8722] };
const NORTHEAST: Aspect = { from: [16.67, 9.93], right: [-0.8591, -0.5118] };
const SOUTHEAST: Aspect = { from: [-8.63, 16], right: [0.4747, -0.8801] };

/** A curved roof's top edge along a wall, and a deep white board under it. */
function eaves(
  e: Elevation,
  [l, r]: Span,
  { middle, top, bend }: { middle: number; top: number; bend: number },
  v: number,
  deep = 0.28
) {
  const steps = 12;

  e.b.use(TRIM);
  e.band(
    Array.from({ length: steps + 1 }, (_, i): Span => {
      const u = l + ((r - l) * i) / steps;

      return [u, top - bend * (u - middle) ** 2 - deep + 0.03];
    }),
    deep,
    v,
    -0.1
  );
}

/** Concrete cast with ribs down it. */
function ribbed(e: Elevation, [l, r]: Span, [low, high]: Span) {
  e.b.use(RIBS);
  e.block([l, r], [low, high], 0.05, 0, "upright");
  e.b.use(GROOVE);
  e.row([l + 0.08, r - 0.08], [low, high], 0.058, 0.24, 0.07);
}

/** The front: a smooth wall between ribbed ends, with the cross on it. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, NORTHWEST, 14.9);

  ribbed(e, [2.46, 4.3], [-0.5, 6.85]);
  ribbed(e, [11.3, 12.96], [-0.5, 6.95]);
  eaves(e, [2.05, 13.75], { middle: 7.9, top: 8.16, bend: 0.042 }, 0.5);

  b.use(IRON);
  cross(e, [8, 4.95], 2.75, {
    v: 0.16,
    back: 0.08,
    half: 0.035,
    arm: 0.42,
    up: 0.72,
  });

  // Five windows that narrow to their feet, with a pattern of lead in them.
  for (const u of [5.28, 6.63, 8.03, 9.38, 10.73]) {
    const [low, high] = [2.02, 4];
    const [foot, top] = [0.29, 0.43];

    b.use(FRAME);
    e.face(
      [
        [u - foot - 0.07, low - 0.07, 0.04],
        [u + foot + 0.07, low - 0.07, 0.04],
        [u + top + 0.07, high + 0.07, 0.04],
        [u - top - 0.07, high + 0.07, 0.04],
      ],
      [0, 0, 1]
    );
    b.use(DARK);
    e.face(
      [
        [u - foot, low, 0.05],
        [u + foot, low, 0.05],
        [u + top, high, 0.05],
        [u - top, high, 0.05],
      ],
      [0, 0, 1]
    );

    const [p, q] = straight(
      e.place(u - foot, 0.07),
      e.place(u + foot, 0.07),
      1
    );

    glass.bay(p, q, {
      bay: 0,
      off: 0,
      foot: [low, low],
      head: [high, high],
      sill: low,
      rise: 0.66,
      lookAt: DIM,
    });
    b.use(FRAME);
    e.block([u - 0.025, u + 0.025], [low, high], 0.09, 0.05, "upright");

    for (const y of [2.55, 3.1, 3.6])
      e.block([u - foot, u + foot], [y, y + 0.04], 0.085, 0.05, "hung");
  }
}

/** The porch in the corner by the tower: a slab on thin posts, and doors. */
function porch(b: ModelBuilder) {
  const e = facing(b, NORTHEAST, 7.93);

  b.use(TRIM);
  e.block([30.45, 34.5], [3.1, 3.36], 2.15, 0);
  b.use(SHADE);
  e.block([30.45, 34.5], [3.36, 3.4], 2.1, 0);
  b.use(FRAME);
  e.block([30.8, 32.4], [0, 2.75], 0.06, 0);
  b.use(DOOR);

  for (const u of [30.9, 31.63]) {
    e.block([u, u + 0.68], [0.05, 2.62], 0.09, 0.05, "upright");
    b.use(GROOVE);
    e.block([u + 0.12, u + 0.56], [0.3, 1.15], 0.1, 0.08, "all");
    e.block([u + 0.12, u + 0.56], [1.4, 2.4], 0.1, 0.08, "all");
    b.use(DOOR);
  }

  b.use(IRON);

  for (const [u, v] of [
    [34.35, 2.05],
    [33.2, 2.05],
    [34.35, 0.7],
  ])
    e.block([u - 0.04, u + 0.04], [-0.2, 3.1], v, v - 0.08, "upright");

  e.block([33.2, 34.35], [1.45, 1.53], 2.05, 1.97);

  // The three windows over it are cut in the block: this is their sill.
  b.use(TRIM);
  e.block([31.65, 33.55], [5.06, 5.16], 0.1);

  // The step up to the doors, across the corner.
  b.use(RIBS);
  e.block([30.45, 34.2], [-0.4, 0.04], 1.6, 0);
}

/** The tower's corners, round from its north. */
const TOWER: Place[] = [
  [-4.1, -14.6],
  [-5.5, -12.1],
  [-3.1, -10.7],
  [-1.7, -13.2],
];

/** The tower: four thin walls, each with a tall opening that narrows down. */
function tower(b: ModelBuilder) {
  const thick = 0.32;
  const foot = 10.5;
  const [corner, peak, tip] = [15.1, 15.78, 16.25];

  const middle: Vec = [
    TOWER.reduce((sum, p) => sum + p[0] / 4, 0),
    0,
    TOWER.reduce((sum, p) => sum + p[1] / 4, 0),
  ];

  TOWER.forEach((from, i) => {
    const e = new Elevation(b, from, TOWER[(i + 1) % 4]);
    const [half, wide] = [e.length / 2, e.length];

    b.use(WHITE);
    e.face(
      [
        [0, -0.6, 0],
        [wide, -0.6, 0],
        [wide, foot, 0],
        [0, foot, 0],
      ],
      [0, 0, 1]
    );

    // Its four edges, from the foot up to the point, on one side.
    const [low, high, top] = [0.24, 0.74, 15.42];
    const shoulder = 14.78;

    for (const side of [-1, 1]) {
      const at = (k: number, y: number, v: number): Vec => [
        half + side * k,
        y,
        v,
      ];

      for (const [v, facingOut] of [
        [0, 1],
        [-thick, -1],
      ]) {
        b.use(facingOut > 0 ? WHITE : RIBS);
        e.face(
          [
            at(half, foot, v),
            at(low, foot, v),
            at(high, shoulder, v),
            at(half, corner, v),
          ],
          [0, 0, facingOut]
        );
        e.face(
          [
            at(half, corner, v),
            at(high, shoulder, v),
            at(0, top, v),
            at(0, peak, v),
          ],
          [0, 0, facingOut]
        );
      }

      b.use(TRIM);
      e.face(
        [
          at(low, foot, 0),
          at(high, shoulder, 0),
          at(high, shoulder, -thick),
          at(low, foot, -thick),
        ],
        [-side, 0, 0]
      );
      b.use(SHADE);
      e.face(
        [
          at(high, shoulder, 0),
          at(0, top, 0),
          at(0, top, -thick),
          at(high, shoulder, -thick),
        ],
        [0, -1, 0]
      );

      // The roof folds up from the corners to each side's point and the middle.
      for (const [drop, up] of [
        [0, 1],
        [0.3, -1],
      ]) {
        const [p, q] = [e.at(at(half, corner, 0)), e.at(at(0, peak, 0))];

        b.use(up > 0 ? TRIM : SHADE);
        b.triangle(
          [middle[0], corner - up * 20, middle[2]],
          [p[0], p[1] - drop, p[2]],
          [q[0], q[1] - drop, q[2]],
          [middle[0], tip - drop, middle[2]]
        );
      }
    }
  });

  // The floor of its open top.
  b.use(RIBS);
  b.polygon(
    [middle[0], 0, middle[2]],
    TOWER.map(([x, z]): Vec => [x, foot, z])
  );

  // The thin cross, with a ring where its arms meet.
  const e = new Elevation(b, TOWER[0], TOWER[1]);
  const [u, v] = [e.length / 2, -1.4];

  b.use(IRON);
  b.loft(
    [
      [16.1, 0.2],
      [16.42, 0.05],
    ].map(([y, r]) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([m, n]) => e.at([u + m * r, y, v + n * r]))
    )
  );
  timber(b, e.at([u, 16.3, v]), e.at([u, 18.15, v]), 0.03);
  timber(b, e.at([u - 0.32, 17.6, v]), e.at([u + 0.32, 17.6, v]), 0.03);
  e.band(
    Array.from({ length: 11 }, (_, i): Span => {
      const angle = (i / 10) * Math.PI * 2;

      return [u + Math.cos(angle) * 0.2, 17.6 + Math.sin(angle) * 0.2];
    }),
    -0.035,
    v + 0.02,
    v - 0.02
  );

  // Four small windows up the side by the trees, and the plaque.
  const side = new Elevation(b, TOWER[3], TOWER[0]);

  for (const y of [0.8, 2.1, 3.4, 4.7]) {
    b.use(DARK);
    side.block([1.2, 1.5], [y, y + 0.5], 0.02, 0, "upright");
    b.use(TRIM);
    side.block([1.13, 1.57], [y - 0.07, y], 0.07);
  }

  b.use(SHADE);
  e.block([0.75, 1.4], [0.55, 1.2], 0.04);
  b.use(GROOVE);
  e.row([0.82, 1.33], [0.62, 1.13], 0.045, 0.51, 0.5);
}

/** The fins that stand out between the windows down both sides. */
function fins(b: ModelBuilder) {
  for (const [aspect, out, foot, spots] of [
    [SOUTHWEST, 5.24, 3.5, [14.45, 18.6, 22.75, 26.75]],
    [SOUTHWEST, 5.4, -0.3, [10.65]],
    [NORTHEAST, 10.18, -0.4, [23.6, 19.85, 15.7, 11.55, 7.55]],
  ] satisfies [Aspect, number, number, number[]][]) {
    const e = facing(b, aspect, out);
    const turn = aspect === SOUTHWEST ? 1 : -1;

    for (const u of spots) {
      const [near, far] = [u + turn * 0.1, u - turn * 0.42];
      const top = 7.75;

      b.use(TRIM);
      e.face(
        [
          [near, foot, 0],
          [near, foot, 0.72],
          [near, top, 0.72],
          [near, top, 0],
        ],
        [turn, 0, 0]
      );
      b.use(WHITE);
      e.face(
        [
          [near, foot, 0.72],
          [far, foot, 0],
          [far, top, 0],
          [near, top, 0.72],
        ],
        [-turn, 0, 0.7]
      );
    }
  }
}

/** The wall behind the altar, with the tall cross on it. */
function back(b: ModelBuilder) {
  const e = facing(b, SOUTHEAST, 19.85);

  // Its line turns a little, as the block's does.
  b.use(TRIM);

  for (const u of [17.2, 22.3])
    e.block([u - 0.14, u + 0.14], [-0.3, 9.4], 0.16, -0.7, "upright");

  b.use(IRON);
  cross(e, [20, 2.2], 6.2, {
    v: 0.14,
    back: 0.02,
    half: 0.07,
    arm: 0.92,
    up: 0.72,
  });

  eaves(e, [11.6, 28], { middle: 19.75, top: 10.56, bend: 0.0335 }, 0.3, 0.32);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  front(b, glass);
  porch(b);
  tower(b);
  fins(b);
  back(b);

  // The front edge of the church's own roof, over the lower one.
  eaves(
    facing(b, NORTHWEST, 9),
    [2.6, 15.7],
    { middle: 8.35, top: 10.56, bend: 0.0375 },
    0.4,
    0.32
  );

  return { solid: b.build(), glass: glass.build() };
}

export const holyCrossMiramar: Civic = {
  id: "holyCrossMiramar",
  name: "Holy Cross Catholic Church, Miramar",
  osm: 431499653,
  site: [1752064.2, 5424476.6, 2.4],
  gone: [
    {
      outline: [
        [-4.2, -14.8],
        [-5.75, -12.1],
        [-3.05, -10.5],
        [-1.5, -13.2],
      ],
      high: 17,
    },
  ],
  create,
};
