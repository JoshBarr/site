import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Paramount on Courtenay Place, a theatre of 1917 that showed films until
// 2017 and has been offices since. The front is from the photos of its sale by
// OneRoof, square on and from the air, and street photos of April 2025, set out
// with the council's aerial photos of 2022, which its windows were read off.
// Its walls are dark blue and its letters thin red ones, which are paler here
// than their brightness or they'd be lost. The brackets' depths are guessed.

const BLUE = 0x4c4c4c;
const SHADE = 0x424242;
const RED = 0x6e6e6e;
const PALE = 0xb8b8b8;

const EAST: Place = [25, -20.4];
const WEST: Place = [4.4, -29.6];

const WALL = 0.16;

/** The parapet stands back this far. */
const PARAPET = -0.42;

const WINDOWS: Span[] = [
  [1.34, 2.54],
  [2.94, 4.14],
  [4.49, 5.69],
  [7.06, 8.26],
  [8.66, 9.86],
  [10.26, 11.46],
  [11.81, 13.01],
  [13.36, 14.56],
  [14.96, 16.16],
  [17.44, 18.64],
  [18.99, 20.19],
  [20.54, 21.74],
];

/** The piers between windows, which carry brackets under the ledge. */
const PIERS = [
  0.98, 2.74, 4.32, 6.38, 8.46, 10.06, 11.64, 13.18, 14.76, 16.8, 18.82, 20.36,
  22.08,
];

const panel = (e: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

function upstairs(e: Elevation) {
  const holes = WINDOWS.map((u, i): Opening => ({
    u,
    y: [i > 2 && i < 9 ? 2.8 : 2.98, 4.98],
  }));

  e.b.use(BLUE);
  e.skin([0.42, 22.5], [2.65, 5.9], WALL, holes);

  for (const { u, y } of holes) {
    // The reveals are red, and the top lights are small panes.
    e.b.use(RED);
    e.block([u[0], u[0] + 0.07], y, WALL + 0.02, 0, "upright");
    e.block([u[1] - 0.07, u[1]], y, WALL + 0.02, 0, "upright");
    panel(e, [u[0], u[1]], [y[1] - 0.07, y[1]], WALL + 0.02);

    e.b.use(SHADE);
    panel(e, u, [4.4, 4.48], 0.07);

    const middle = (u[0] + u[1]) / 2;

    panel(e, [middle - 0.04, middle + 0.04], [y[0], 4.4], 0.07);

    for (const off of [-0.3, 0, 0.3])
      panel(e, [middle + off - 0.02, middle + off + 0.02], [4.48, y[1]], 0.07);
  }

  for (const u of PIERS) {
    e.b.use(0x565656);
    e.moulding(
      [u - 0.15, u + 0.15],
      [
        [WALL, 5.02],
        [WALL + 0.14, 5.06],
        [WALL + 0.1, 5.35],
        [WALL + 0.3, 5.62],
        [WALL + 0.32, 5.9],
        [WALL, 5.95],
      ]
    );

    // A drop of fruit hangs under each.
    for (const [i, y] of [4.88, 4.66, 4.45, 4.27].entries())
      e.disc(u, y, 0.13 - i * 0.018, WALL + 0.07, { sides: 6 });
  }

  // The ledge over them, whose top slopes back to the parapet.
  e.b.use(BLUE);
  e.moulding(
    [0.35, 22.62],
    [
      [0, 5.88],
      [0.55, 5.95],
      [0.62, 6.25],
      [PARAPET, 6.72],
    ]
  );
}

function parapet(e: Elevation) {
  e.b.use(BLUE);

  for (const [u, y] of [
    [[0.8, 5.9], 9.2],
    [[17.9, 22.64], 9.2],
    [[5.75, 18.03], 9.95],
  ] as const)
    e.moulding(
      [u[0], u[1]],
      [
        [PARAPET, y - 0.24],
        [PARAPET + 0.22, y - 0.16],
        [PARAPET + 0.24, y + 0.06],
        [PARAPET - 0.86, y + 0.07],
      ]
    );

  // At each end: a pair of pierced squares over a ledge. The tenant's sign
  // under each ledge is left off. The east end's wall is further out.
  for (const [ledge, squares, out] of [
    [[1.65, 5.85], 3.75, PARAPET + 0.08],
    [[18.05, 21.85], 20.0, PARAPET],
  ] as const) {
    e.b.use(BLUE);
    e.moulding(
      [ledge[0], ledge[1]],
      [
        [PARAPET, 7.72],
        [PARAPET + 0.3, 7.82],
        [PARAPET + 0.34, 7.98],
        [PARAPET, 8.05],
      ]
    );

    for (const off of [-0.41, 0.41]) {
      e.b.use(SHADE);
      panel(
        e,
        [squares + off - 0.33, squares + off + 0.33],
        [8.15, 8.81],
        out + 0.03
      );
      e.b.use(RED);

      for (let k = 0; k < 8; k++) {
        const angle = ((k + 0.5) * Math.PI) / 4;
        const [across, up] = [Math.cos(angle), Math.sin(angle)];

        e.face(
          [
            [squares + off, 8.48, out + 0.06],
            [
              squares + off + across * 0.3 - up * 0.075,
              8.48 + up * 0.3 + across * 0.075,
              out + 0.06,
            ],
            [
              squares + off + across * 0.3 + up * 0.075,
              8.48 + up * 0.3 - across * 0.075,
              out + 0.06,
            ],
          ],
          [0, 0, 1]
        );
      }
    }
  }

  e.b.use(PALE);
  e.letters("PARAMOVNT", [11.75, 7.92, PARAPET], 0.98, {
    weight: 0.085,
    depth: 0.07,
  });

  // The lamps on the ledge that light them.
  for (const u of [8.35, 11.6, 14.65]) {
    e.b.use(0x909090);
    e.block([u - 0.14, u + 0.14], [6.42, 6.66], 0.34, 0.1);
  }
}

function canopies(e: Elevation) {
  // A red line runs along each fascia.
  e.b.use(SHADE);
  e.block([0.66, 6.9], [3.02, 3.74], 3.5, 3.3);
  e.block([6.42, 22.4], [2.18, 2.64], 3.58, 3.2);
  e.b.use(RED);
  panel(e, [0.7, 6.86], [3.2, 3.66], 3.52);
  panel(e, [6.46, 22.36], [2.42, 2.58], 3.6);

  // The balcony's floor, over what's open where the council's rail stood.
  e.b.use(SHADE);
  e.block([6.78, 17.27], [2.56, 2.78], 2.27, 0.02);

  // The balcony's rail.
  e.b.use(0x8c8c8c);

  for (const [low, high] of [
    [3.68, 3.76],
    [2.84, 2.9],
  ])
    e.block([6.86, 17.05], [low, high], 2.12, 2.04);

  e.row([6.88, 17.03], [2.9, 3.68], 2.08, 0.19, 0.045);

  for (const u of [6.86, 17.0])
    for (const y of [3.68, 2.84])
      e.block([u, u + 0.05], [y, y + 0.07], 2.1, 0.05);

  // Rods hold the canopies up.
  e.b.use(0x707070);

  for (const u of [1.0, 6.4])
    e.b.cylinder(e.at([u, 5.2, 0.2]), e.at([u, 3.7, 3.1]), 0.025);

  for (const u of [17.4, 18.9, 20.4, 22.0])
    e.b.cylinder(e.at([u, 5.2, 0.2]), e.at([u, 2.6, 3.2]), 0.025);
}

function create() {
  const b = new ModelBuilder();
  const front = new Elevation(b, EAST, WEST);

  upstairs(front);
  parapet(front);
  canopies(front);

  // Piers between the shops, under the canopy.
  b.use(BLUE);

  for (const [l, r] of [
    [0.45, 1.5],
    [6.0, 7.2],
    [10.4, 11.0],
    [14.2, 14.8],
    [17.4, 18],
    [21.8, 22.5],
  ])
    front.block([l, r], [-1.6, 2.3], WALL, 0, "upright");

  return { solid: b.build() };
}

export const paramount: Civic = {
  id: "paramount",
  name: "Paramount Theatre",
  osm: 293943241,
  site: [1749205.9, 5427061.1, 4],
  // The balcony's rail and its ends, which the council has as solid walls.
  gone: [
    {
      outline: [
        [19.57, -24.91],
        [19.69, -25.18],
        [10.15, -29.44],
        [10.02, -29.17],
      ],
      high: 3.9,
    },
    {
      outline: [
        [18.79, -23.17],
        [19.69, -25.18],
        [19.55, -25.24],
        [18.65, -23.23],
      ],
      high: 3.9,
    },
    {
      outline: [
        [9.48, -27.33],
        [10.37, -29.34],
        [10.15, -29.44],
        [9.25, -27.43],
      ],
      high: 3.9,
    },
  ],
  create,
};
