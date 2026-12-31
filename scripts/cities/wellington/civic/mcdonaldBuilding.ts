import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, shops, verandah } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, rim, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The McDonald Building at 132 Willis Street, of 1919: dark red brick with
// eight windows a floor in broad cream surrounds, stone ledges between the
// floors, and a round gable in the middle of its balustrade. It's a front on
// the council's block.
//
// What it's made of, the windows' bars, the brackets, the banded piers and the
// gridded doors are off the left end of it that shows in Tom Ackroyd's photo of
// the shop next door (2023, on Wikimedia Commons). The rest of the front is off
// the council's photos from the air of 2022, which stop at the verandah. So the
// shops past that first bay are guessed from it, as are the parapet's end piers,
// and what the gable may say is left off.

const BRICK = 0x545454;
const CREAM = 0xa0a0a0;
const SHADE = 0x8a8a8a;
const JOINT = 0x6e6e6e;
const SASH = 0x444444;
const BOARD = 0x424242;

const LONG = 17.73;
const MIDDLE = 8.72;

const [FACE, GLASS] = [0.35, 0.12];

const WINDOWS = [1.05, 3.38, 5.62, 7.82, 9.68, 12.0, 14.28, 16.6];

/** The street, which falls away to the right. */
const ground = (u: number) => -3.78 - u * 0.052;

function floors(e: Elevation, glass: PaneBuilder) {
  const { b } = e;

  const holes = WINDOWS.flatMap((u) =>
    [
      [4.98, 7.3],
      [1.42, 3.62],
    ].map(([low, high]): Opening => ({ u: around(u, 0.6), y: [low, high] }))
  );

  b.use(BRICK);
  e.skin([0, LONG], [0.85, 8.3], FACE, holes, GLASS);

  for (const hole of holes) {
    sashes(e, glass, hole, {
      v: GLASS,
      paint: SASH,
      meet: 0.7,
      across: 3,
      frame: 0.055,
      lit: 0.4,
    });
    b.use(CREAM);
    e.surround(hole, 0.24, FACE + 0.07, FACE);
    e.block(
      [hole.u[0] - 0.3, hole.u[1] + 0.3],
      [hole.y[0] - 0.18, hole.y[0]],
      FACE + 0.14,
      FACE
    );
  }

  // Two stone courses across the piers, and deep ledges under two pairs.
  b.use(CREAM);

  for (const y of [4.02, 4.62])
    e.moulding(
      [0, LONG],
      [
        [FACE, y - 0.09],
        [FACE + 0.1, y - 0.05],
        [FACE + 0.14, y + 0.07],
        [FACE, y + 0.12],
      ],
      false
    );

  for (const u of [4.35, 13.05]) {
    const span = around(u, 2.45);
    e.moulding(span, [
      [FACE, 4.36],
      [FACE + 0.5, 4.42],
      [FACE + 0.62, 4.52],
      [FACE + 0.62, 4.72],
      [FACE, 4.76],
    ]);

    // Its brackets, cut back to the wall below.
    for (const at of [span[0] + 0.3, u, span[1] - 0.3])
      b.loft(
        [at - 0.13, at + 0.13].map((x) => [
          e.at([x, 4.38, FACE - 0.02]),
          e.at([x, 4.38, FACE + 0.46]),
          e.at([x, 4.24, FACE + 0.46]),
          e.at([x, 3.86, FACE + 0.12]),
          e.at([x, 3.86, FACE - 0.02]),
        ])
      );
  }
}

/** The cornice, the balustrade over it, and the round gable in the middle. */
function crown(e: Elevation) {
  const { b } = e;
  const back = FACE - 0.35;
  b.use(CREAM);
  bar(e, [0, LONG], [7.74, 8], FACE + 0.06, FACE);
  e.moulding(
    [-0.06, LONG + 0.04],
    [
      [FACE, 8.12],
      [FACE + 0.12, 8.18],
      [FACE + 0.2, 8.34],
      [FACE + 0.6, 8.4],
      [FACE + 0.66, 8.62],
      [back, 8.72],
    ]
  );
  e.row([0.1, LONG - 0.1], [8.18, 8.39], FACE + 0.46, 0.55, 0.2, FACE);

  const slots: Opening[] = [
    { u: [2.9, 6.25], y: [9.1, 9.8] },
    { u: [11.2, 14.7], y: [9.1, 9.8] },
  ];

  // Both sides of the parapet, as its back shows from the air.
  e.skin([0, LONG], [8.7, 10.05], FACE, slots, back);

  for (const [l, r] of [
    [0, 2.9],
    [6.25, 11.2],
    [14.7, LONG],
  ])
    e.face(
      [
        [l, 8.7, back],
        [r, 8.7, back],
        [r, 10.05, back],
        [l, 10.05, back],
      ],
      [0, 0, -1]
    );

  for (const { u, y } of slots)
    for (const [low, high] of [
      [8.7, y[0]],
      [y[1], 10.05],
    ])
      e.face(
        [
          [u[0], low, back],
          [u[1], low, back],
          [u[1], high, back],
          [u[0], high, back],
        ],
        [0, 0, -1]
      );

  for (const { u, y } of slots)
    e.row(u, y, FACE - 0.08, 0.3, 0.13, FACE - 0.24);

  e.moulding(
    [-0.04, LONG + 0.04],
    [
      [FACE, 10.02],
      [FACE + 0.12, 10.08],
      [FACE + 0.12, 10.24],
      [back - 0.06, 10.24],
      [back - 0.06, 10.02],
    ]
  );

  // Pedestals either end of each length of balusters.
  for (const u of [0.45, 2.3, 6.8, 10.65, 15.25, 17.25])
    e.block(around(u, 0.42), [8.7, 10.04], FACE + 0.1, FACE, "upright");

  // The council's walls stand higher at both ends, so a pier hides each.
  for (const u of [
    [-0.02, 0.62],
    [LONG - 0.6, LONG + 0.04],
  ] as const) {
    e.block([...u], [8.7, 11.24], FACE + 0.13, -0.48, "upright");
    e.block([u[0] - 0.06, u[1] + 0.06], [11.24, 11.4], FACE + 0.2, -0.54);
  }

  const gable: Opening = { u: around(MIDDLE, 1.5), y: [8.72, 11.1], rise: 0.8 };
  const line = head(gable);

  const outline: Span[] = [
    [gable.u[0], 8.72],
    [gable.u[1], 8.72],
  ];

  for (const [v, way] of [
    [FACE + 0.2, 1],
    [back, -1],
  ])
    e.face(
      [...outline, ...line.toReversed()].map(([u, y]) => [u, y, v] as const),
      [0, 0, way]
    );

  ends(e, gable.u, [8.72, line[0][1]], FACE + 0.2, back);
  e.band(line, 0.16, FACE + 0.36, back - 0.04);
  b.use(SHADE);
  rim(e, line, -0.16, FACE + 0.215);
  sheet(
    e,
    [
      [MIDDLE - 1.02, 9.2],
      [MIDDLE + 1.02, 9.2],
      [MIDDLE + 1.02, 10.1],
      [MIDDLE - 1.02, 10.1],
    ],
    FACE + 0.215
  );
  b.use(CREAM);

  for (const side of [-1, 1])
    e.disc(MIDDLE + side * 1.72, 10.42, 0.24, FACE + 0.26, {
      sides: 8,
      back,
    });
}

function street(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const piers = [0.42, 4.6, MIDDLE, 12.9, LONG - 0.42];

  shops(
    e,
    glass,
    piers.slice(1).map((r, i) => {
      const l = piers[i];

      return {
        span: [l + 0.5, r - 0.5],
        // The first has its doors by the pier, as the photo shows.
        door: i % 2 ? around((l + r) / 2, 0.6) : [l + 0.55, l + 1.75],
        over: 5,
        seed: 61 + i * 3,
      };
    }),
    {
      foot: ground,
      top: -0.55,
      v: FACE,
      tone: SHADE,
      frame: 0xa4a4a4,
      riser: 0.5,
    }
  );

  b.use(CREAM);
  patch(e, [0, LONG], [-0.25, 0.9], FACE);

  for (const u of piers) {
    const foot = ground(u) - 0.3;
    b.use(CREAM);
    e.block(around(u, 0.42), [foot, 0], FACE + 0.14, FACE, "upright");
    b.use(JOINT);

    for (let y = foot + 0.85; y < -0.3; y += 0.56)
      patch(e, around(u, 0.42), around(y, 0.025), FACE + 0.152);
  }

  // A cream cornice sits on the verandah, which is slung from round plates.
  b.use(CREAM);
  e.moulding(
    [0, LONG],
    [
      [FACE, 1],
      [FACE + 0.16, 1.03],
      [FACE + 0.2, 1.16],
      [FACE, 1.2],
    ]
  );
  const rods = [0.5, 4.5, 8.75, 13.15, 17.2];
  verandah(e, [0, LONG], {
    out: 3.36,
    edge: [0.02, 1.04],
    soffit: 0.05,
    from: FACE,
    board: BOARD,
    top: 0x6a6a6a,
    under: 0xa4a4a4,
    rods: rods.map((u) => [u, 1.78] as const),
    lamps: [2.5, 6.7, 10.8, 15],
  });
  b.use(CREAM);

  for (const u of rods)
    e.disc(u, 1.78, 0.16, FACE + 0.05, { sides: 8, back: FACE });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const front = new Elevation(b, [4, 10], [11.2, -6.2]);

  floors(front, glass);
  crown(front);
  street(front, glass);
  b.use(BRICK);
  ends(front, [0, LONG], [-5, 8.3], FACE, -0.5);
  b.use(CREAM);
  ends(front, [0, LONG], [8.3, 10.05], FACE, -0.5);

  return { solid: b.build(), glass: glass.build() };
}

export const mcdonaldBuilding: Civic = {
  id: "mcdonald-building",
  name: "McDonald Building",
  osm: 261015851,
  site: [1748572.1, 5427591.2, 10.7],
  // The council's plain front, whose top is square where this has a gable.
  gone: [
    {
      outline: [
        [3.43, 9.89],
        [4.32, 10.28],
        [11.6, -6.1],
        [10.7, -6.5],
      ],
      high: 11.6,
    },
  ],
  create,
};
