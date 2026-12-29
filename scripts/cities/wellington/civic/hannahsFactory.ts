import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Hannahs' shoe factory between Leeds and Eva Streets, flats since the 1990s:
// five floors of concrete frame, and in each bay a wide steel window with a
// panel of red brick under it. The name's on the parapet over Leeds Street,
// where two bays are a way through with a giant light bulb hung in each.
//
// The council's 2022 model has the walls, roofs, lift tower and the two glass
// boxes on Leeds Street, all flat. The frame's bays, the brick, the gutters
// and the name were measured off the council's aerial photos (2022). How they
// look close up is off a photo by the abseilers who mended the walls, and the
// bulbs off Alixun's street photo on Panoramax (2025). The roof terraces are
// off the 2025 aerial photo.
//
// Guessed: how far the frame stands out, how many panes a window has where a
// photo doesn't show it, and that the bulbs are lit after dark. The windows
// are read by the city's own bake; the bars are drawn here.

const FRAME = 0x686868;
const SILL = 0x767676;
const BRICK = 0x4c4c4c;
const STEEL = 0x505050;
const PIPE = 0x5a5a5a;
const LETTER = 0x3c3c3c;
const KERB = 0x9a9a9a;
const DARK = 0x3a3a3a;

const DOWN = -3;

/** How far the frame stands out from the glass. */
const OUT = 0.26;
const TOP = 19.8;

/** A bay across and the floors it has, each [its sill, its head]. */
interface Bay {
  u: Span;
  floors: readonly Span[];
}

const around = (u: number, half: number): Span => [u - half, u + half];

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

const LEEDS: Span[] = [
  [16.5, 18.25],
  [13, 14.8],
  [9.5, 11.3],
  [5.9, 7.8],
  [2.1, 4],
];

const EVA: Span[] = [
  [16.45, 18.1],
  [12.9, 14.65],
  [9.35, 11.15],
  [5.6, 7.5],
  [1.5, 3.4],
];

/** From a window's sill down to the foot of the brick under it. */
const PANEL = 0.87;

/** The frame over a wall: holes for its bays, brick and sills, and bars. */
function frame(wall: Elevation, span: Span, bays: Bay[], others: Opening[]) {
  const { b } = wall;
  const [l, r] = span;

  b.use(FRAME);
  wall.skin(
    span,
    [DOWN, TOP],
    OUT,
    [
      ...bays.flatMap(({ u, floors }) =>
        floors.map(([sill, top]): Opening => ({ u, y: [sill - PANEL, top] }))
      ),
      ...others,
    ],
    0
  );
  wall.face(
    [
      [l, TOP, -0.02],
      [r, TOP, -0.02],
      [r, TOP, OUT],
      [l, TOP, OUT],
    ],
    [0, 1, 0]
  );

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, DOWN, 0],
        [u, DOWN, OUT],
        [u, TOP, OUT],
        [u, TOP, 0],
      ],
      [side, 0, 0]
    );

  for (const { u, floors } of bays)
    for (const floor of floors) bay(wall, u, floor);
}

/** A window's bars, its sill, and the brick under it. */
function bay(wall: Elevation, u: Span, [sill, top]: Span) {
  const { b } = wall;
  const [l, r] = u;

  b.use(BRICK);
  patch(wall, u, [sill - PANEL, sill - 0.13], 0.12);
  b.use(SILL);
  wall.moulding(
    u,
    [
      [0.12, sill - 0.13],
      [0.21, sill - 0.13],
      [0.21, sill - 0.03],
      [0.02, sill + 0.05],
    ],
    false
  );

  b.use(STEEL);

  const panes = Math.round((r - l) / 0.56);

  for (let i = 1; i < panes; i++)
    patch(wall, around(l + ((r - l) * i) / panes, 0.022), [sill, top], 0.035);

  for (const t of [0.25, 0.5, 0.75])
    patch(wall, u, around(sill + (top - sill) * t, 0.02), 0.036);
}

/** A gutter under the parapet, and pipes from it with a hopper each. */
function gutter(wall: Elevation, span: Span, y: number, pipes: number[]) {
  const { b } = wall;

  b.use(PIPE);
  wall.block(span, [y, y + 0.14], OUT + 0.14, OUT);

  for (const u of pipes) {
    wall.block(around(u, 0.08), [DOWN, y], OUT + 0.16, OUT, "upright");
    wall.moulding(around(u, 0.2), [
      [OUT, y - 0.1],
      [OUT + 0.2, y - 0.1],
      [OUT + 0.32, y + 0.3],
      [OUT + 0.32, y + 0.5],
      [OUT, y + 0.5],
    ]);
  }
}

const BOXES: Span[] = [
  [8.82, 12.61],
  [31.9, 35.71],
];

const BOX_TOP = 11.1;

/** A glass box on the front: its steel frame, and its glass at the sides. */
function box(wall: Elevation, glass: PaneBuilder, [l, r]: Span) {
  const { b } = wall;
  const v = 1.41;

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ]) {
    const end =
      side < 0
        ? new Elevation(b, wall.place(u - 0.03, OUT), wall.place(u - 0.03, v))
        : new Elevation(b, wall.place(u + 0.03, v), wall.place(u + 0.03, OUT));

    end.glaze(
      glass,
      { u: [0, end.length], y: [0.4, BOX_TOP - 0.1] },
      { v: 0.06, across: 2, rise: 0.95, lit: 0.7, seed: l }
    );
    b.use(STEEL);
    patch(end, [0, end.length], [DOWN, 0.4], 0.02);
    wall.block(around(u, 0.07), [DOWN, BOX_TOP], v + 0.05, v - 0.09, "upright");
  }

  b.use(STEEL);

  for (const y of [5.75, 8.6])
    wall.block([l, r], around(y, 0.09), v + 0.06, v, "all");

  wall.block([l - 0.06, r + 0.06], [BOX_TOP - 0.08, BOX_TOP + 0.06], v + 0.08);
}

/** The ways through, whose rooms the bake makes, and a bulb in each. */
const PASSAGES: Span[] = [
  [18.45, 21.8],
  [23.05, 26.45],
];

const PASSAGE_TOP = 7.65;

function bulb(wall: Elevation, u: number) {
  const { b } = wall;
  const v = -0.6;
  const middle = 4.5;
  const sides = 10;

  const outline = [
    [0.02, -0.46],
    [0.24, -0.4],
    [0.38, -0.2],
    [0.4, 0.02],
    [0.32, 0.26],
    [0.19, 0.5],
    [0.16, 0.66],
  ];

  b.use(0xb4b4b4, 0xd8d8d8);

  for (let k = 1; k < outline.length; k++)
    for (let i = 0; i < sides; i++) {
      const [p, q] = [i, i + 1].map((n) => (n / sides) * Math.PI * 2);
      const [[r, y], [s, z]] = [outline[k - 1], outline[k]];

      wall.face(
        [
          [u + Math.cos(p) * r, middle + y, v + Math.sin(p) * r],
          [u + Math.cos(q) * r, middle + y, v + Math.sin(q) * r],
          [u + Math.cos(q) * s, middle + z, v + Math.sin(q) * s],
          [u + Math.cos(p) * s, middle + z, v + Math.sin(p) * s],
        ],
        [Math.cos((p + q) / 2), (r - s) / (z - y), Math.sin((p + q) / 2)]
      );
    }

  b.use(PIPE);
  b.cylinder(wall.at([u, middle + 0.64, v]), wall.at([u, middle + 1, v]), 0.17);
  b.cylinder(
    wall.at([u, middle + 1, v]),
    wall.at([u, PASSAGE_TOP + 0.05, v]),
    0.025
  );
}

/** A terrace cut into the roof's slope, with a kerb and a window at its back. */
function terrace(wall: Elevation, [l, r]: Span) {
  const { b } = wall;

  // The slope starts at the gutter behind the parapet.
  const on = (v: number, over: number) => 19.4 + (-0.36 - v) * 0.526 + over;

  const lay = ([p, q]: Span, [back, out]: Span, over: number) =>
    wall.face(
      [
        [p, on(back, over), back],
        [q, on(back, over), back],
        [q, on(out, over), out],
        [p, on(out, over), out],
      ],
      [0, 1, 0.526]
    );

  b.use(KERB);
  lay([l - 0.15, r + 0.15], [-3.45, -0.75], 0.06);
  b.use(DARK);
  lay([l, r], [-3.3, -0.85], 0.09);
  b.use(PIPE);

  // The window at the back, as it shows over the terrace from the air.
  const panes = 6;

  for (let i = 0; i <= panes; i++)
    lay(around(l + ((r - l) * i) / panes, 0.03), [-3.3, -2.5], 0.1);

  lay([l, r], [-2.55, -2.45], 0.1);
}

/** A gable's edges and the pier up its middle, raised round two panels. */
function gable(wall: Elevation, [l, r]: Span, [eaves, peak]: Span) {
  const middle = (l + r) / 2;

  wall.b.use(FRAME);
  wall.band(
    [
      [l, eaves],
      [middle, peak],
      [r, eaves],
    ],
    -0.5,
    0.12,
    0
  );
  wall.block(around(middle, 0.28), [eaves - 0.9, peak - 0.5], 0.1);
  wall.block([l, r], [eaves - 1.1, eaves - 0.75], 0.12);
}

const at = ([x, z]: Place, [dx, dz]: Place, u: number): Place => [
  x + dx * u,
  z + dz * u,
];

export const hannahsFactory: Civic = {
  id: "hannahsFactory",
  name: "Hannah’s Factory",
  osm: 254754053,
  site: [1748795.8, 5427218.5, 7.9],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const leeds = new Elevation(b, [-27.46, 2.92], [13.03, 21.15]);
    const start: Place = [25.63, 1.72];

    const eva = new Elevation(b, start, at(start, [-0.9099, -0.4147], 47.8));
    const corner: Place = [-16.58, -20.93];
    const west = new Elevation(b, corner, at(corner, [-0.4117, 0.9113], 26.2));

    const upper = LEEDS.slice(0, 2);

    frame(
      leeds,
      [-OUT, 44.4 + OUT],
      [
        { u: [1.4, 3.3], floors: LEEDS },
        { u: [4.6, 7.9], floors: LEEDS },
        { u: [9.2, 12.5], floors: upper },
        { u: [13.8, 17.15], floors: LEEDS },
        { u: PASSAGES[0], floors: LEEDS.slice(0, 3) },
        { u: PASSAGES[1], floors: LEEDS.slice(0, 3) },
        { u: [27.7, 31.05], floors: LEEDS },
        { u: [32.3, 35.6], floors: upper },
        { u: [36.85, 40.3], floors: LEEDS },
        { u: [41.5, 43.4], floors: LEEDS },
      ],
      [
        ...BOXES.map((u): Opening => ({ u, y: [DOWN, BOX_TOP] })),
        ...PASSAGES.map((u): Opening => ({ u, y: [DOWN, PASSAGE_TOP] })),
      ]
    );
    gutter(leeds, [0, 44.4], 18.32, [17.8, 27.05, 36.3]);

    for (const span of BOXES) box(leeds, glass, span);

    for (const [l, r] of PASSAGES) bulb(leeds, (l + r) / 2);

    for (const span of [
      [1.1, 4.6],
      [10, 13.4],
    ] satisfies Span[])
      terrace(leeds, span);

    b.use(LETTER);
    leeds.letters("R. HANNAH & CO LTD", [22.4, 18.85, OUT], 0.56, {
      weight: 0.13,
      depth: 0.05,
    });

    // Two wings on the lane, either side of a glazed stair.
    frame(
      eva,
      [3 - OUT, 24.88],
      [
        { u: [4.1, 6.45], floors: EVA },
        { u: [7.7, 11], floors: EVA },
        { u: [12.3, 15.65], floors: EVA },
        { u: [16.85, 20.3], floors: EVA.slice(0, 4) },
        { u: [21.45, 23.7], floors: EVA.slice(0, 4) },
      ],
      [
        { u: [16.85, 20.3], y: [DOWN, 3.35] },
        { u: [21.45, 23.7], y: [DOWN, 3.35] },
      ]
    );
    gutter(eva, [3, 24.88], 18.2, [11.6, 16.25]);

    frame(
      eva,
      [29.52, 47.77 + OUT],
      [
        { u: [30.7, 34.2], floors: EVA },
        { u: [35.45, 38.9], floors: EVA.slice(0, 4) },
        { u: [40.05, 43.5], floors: EVA.slice(0, 4) },
        { u: [44.7, 46.7], floors: EVA },
      ],
      [
        { u: [35.45, 38.9], y: [DOWN, 3.4] },
        { u: [40.05, 43.5], y: [DOWN, 3.4] },
      ]
    );
    gutter(eva, [29.55, 47.77], 18.2, [39.45]);

    for (const [from, to] of [
      [35.45, 37.5],
      [40.05, 42.3],
    ])
      bay(eva, [from, to], EVA[4]);

    frame(
      west,
      [3.1 - OUT, 26.2 + OUT],
      [
        [4.2, 8.5],
        [9.65, 14],
        [15.2, 19.45],
        [20.6, 24.95],
      ].map(([l, r]): Bay => ({ u: [l, r], floors: LEEDS })),
      []
    );

    for (const [wall, span] of [
      [west, [3.3, 14.6]],
      [west, [14.7, 26]],
      [new Elevation(b, [13, 21.12], [17.55, 11.15]), [0.3, 11.6]],
      [new Elevation(b, [18, 11.4], [22.92, 0.4]), [0.2, 11.8]],
    ] satisfies [Elevation, Span][])
      gable(wall, span, [19.95, 22.6]);

    gutter(west, [3.1, 26.2], 18.32, [3.6, 14.6, 25.6]);

    return { solid: b.build(), glass: glass.build() };
  },
};
