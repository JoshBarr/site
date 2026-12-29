import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { barges, strip, verge } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { panelled, roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { iron, prop, rod } from "./shopParts";
import { brace, broad, hung } from "./thorndonParts";
import type { Civic } from "./types";

// The Wedge at 20 Glenbervie Terrace, 1906, by James Bennie: a house the shape
// of the piece of hill that was left, three metres wide at its lower end and
// seven at its upper, all of it in one dark red.
//
// All of it is modelled. Its plan, its roof and its heights are off the
// council's block of 2022. The lower end and the side to the steps are off Tom
// Ackroyd's photos on Wikimedia Commons (2023) and Clare Garnham's on Heritage
// New Zealand's list (2018), and the side over the valley off the council's
// photos from the air, and Rebecca O'Brien's of 2007 from across it, when its
// boards were yellow.
//
// Guessed: the upper end behind its trees, whose windows show from the air but
// not the porch under them, and how the porch's floors are held up.

const WALL = 0x58;
const TRIM = 0x545454;
const FRAME = 0x4c4c4c;
const SHADE = 0x404040;
const IRON = 0x666666;
const RIB = 0x545454;
const CONCRETE = 0x8c8c8c;
const DOOR = 0x484848;

const SHEET = { paint: IRON, line: RIB, ribs: 0.24, under: 0x505050 };

/** Its corners, from the south-west end by the steps round to the valley's. */
const STEPS: Place = [-3.69, 7.95];
const UPPER: Place = [3.2, 0.81];
const PORCH: Place = [-1.37, -3.72];
const VALLEY: Place = [-6.05, 5.72];

const EAVE = 6.84;
const TOP = 8.2;

/** What each window has: three lights over one, and a wide flat frame. */
const LOOK = {
  paint: TRIM,
  sash: FRAME,
  wide: 0.2,
  out: 0.05,
  across: [3, 1],
} as const;

/** A window with the board cut in waves that's under every sill. */
function pane(e: Elevation, glass: PaneBuilder, u: Span, y: Span, glow = 0x60) {
  hung(e, glass, { u, y }, { ...LOOK, glow });

  const { b } = e;
  const [l, r] = [u[0] - 0.16, u[1] + 0.16];
  const top = y[0] - 0.07;
  b.use(TRIM);
  e.block([u[0] - 0.26, u[1] + 0.26], [y[1] + 0.2, y[1] + 0.25], 0.09);

  const waves = 6;

  for (let i = 0; i < waves; i++) {
    const [p, q] = [i, i + 1].map((k) => l + ((r - l) * k) / waves);

    // Deep at its two ends, and shallow with a drop in the middle.
    const drop = [0.24, 0.12, 0.09, 0.15, 0.09, 0.12, 0.24];
    e.face(
      [
        [p, top, 0.045],
        [q, top, 0.045],
        [q, top - drop[i + 1], 0.045],
        [p, top - drop[i], 0.045],
      ],
      [0, 0, 1]
    );
  }
}

/** The ends of a board under a gable whose two sides slope their own ways. */
const under =
  (length: number, middle: number, slopes: Span) =>
  (y: number): Span => {
    if (y < EAVE) return [0, length];

    return [
      Math.min(Math.max(middle - (TOP - y) / slopes[0], 0), middle - 0.01),
      Math.max(Math.min(middle + (TOP - y) / slopes[1], length), middle + 0.01),
    ];
  };

/** The boards at a wide gable's edge, slats over a tie, and its three stays. */
function gable(e: Elevation, line: readonly [Span, Span, Span]) {
  const { b } = e;
  const [[l, left], [middle, top], [r, right]] = line;

  const under = (u: number) =>
    u < middle
      ? top - ((middle - u) * (top - left)) / (middle - l)
      : top - ((u - middle) * (top - right)) / (r - middle);

  b.use(TRIM);
  verge(e, line, 0.2, 0.47, 0.42);
  b.use(IRON);
  verge(
    e,
    line.map(([u, y]): Span => [u, y + 0.05]),
    0.05,
    0.5,
    0.36
  );

  const tie = top - 0.98;
  const reach = 2.55;
  b.use(TRIM);
  e.block([middle - reach, middle + reach], [tie, tie + 0.13], 0.46, 0.43);

  const slats = 25;

  for (let i = 1; i < slats; i++) {
    const u = middle - reach + (2 * reach * i) / slats;
    const high = under(u) - 0.18;

    if (high - tie < 0.2) continue;

    e.block([u - 0.055, u + 0.055], [tie + 0.1, high], 0.455, 0.435, "upright");
  }

  // What's seen between them is the dark under the roof.
  b.use(SHADE);
  e.face(
    [
      [middle - reach, tie + 0.1, 0.3],
      [middle + reach, tie + 0.1, 0.3],
      [middle, top - 0.12, 0.3],
    ],
    [0, 0, 1]
  );
  b.use(TRIM);

  for (const u of [middle - 2.05, middle, middle + 2.05]) {
    rod(e, [u, tie - 0.55, 0.02], [u, tie + 0.02, 0.42], 0.04);
    e.block([u - 0.04, u + 0.04], [tie - 0.65, tie + 0.05], 0.05);
  }
}

/** The side up the steps, with the front door in it. */
function steps(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, STEPS, UPPER);
  const { length } = e;
  const middle = 4.99;
  const slope = 1.85 / length;
  const door: Opening = { u: [4.6, 5.9], y: [1.15, 4.5] };

  const holes: Opening[] = [
    { u: [1.35, 1.98], y: [5.86, 6.94] },
    { u: [4.45, 4.98], y: [6, 7.02] },
    { u: [7.25, 7.9], y: [5.86, 6.94] },
    { u: [1.35, 2.15], y: [3, 4.85] },
    { u: [7.5, 8.2], y: [3, 4.85] },
  ];

  const shape = under(length, middle, [0.27, 0.27]);

  // They're cut off along the foot by a board that goes up with the steps.
  const cut = 1.95;
  broad(e, [0.05, cut], (y) => [0, (y - 0.05) / slope], WALL, {
    seed: 5,
    holes: [door],
  });
  broad(e, [cut, TOP], shape, WALL, { seed: 11, holes: [...holes, door] });
  b.use(TRIM);
  e.face(
    [
      [0, -2, 0.025],
      [length, -2, 0.025],
      [length, 1.95, 0.025],
      [0, 0.1, 0.025],
    ],
    [0, 0, 1]
  );
  e.block([0, 0.14], [-1.5, EAVE], 0.05, 0, "upright");
  e.block([length - 0.12, length], [1, EAVE], 0.05, 0, "upright");

  for (const { u, y } of holes) pane(e, glass, [...u], [...y]);

  gable(e, [
    [-0.45, 6.9],
    [middle, 8.38],
    [10.35, 6.78],
  ]);
  entrance(e, door);
}

/** A door set back in the wall, under a small iron hood on cut brackets. */
function entrance(e: Elevation, { u: [l, r], y: [foot, top] }: Opening) {
  const { b } = e;
  const deep = -0.95;
  b.use(SHADE);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    e.face(
      [
        [u, foot - 0.4, 0],
        [u, top, 0],
        [u, top, deep],
        [u, foot - 0.4, deep],
      ],
      [side, 0, 0]
    );

  b.use(0x4c4c4c);
  e.face(
    [
      [l, top, 0],
      [r, top, 0],
      [r, top, deep],
      [l, top, deep],
    ],
    [0, -1, 0]
  );
  strip(e, [l, r], [foot - 0.4, top], deep);
  panelled(e, [l + 0.2, r - 0.2], [1.95, 4], {
    door: DOOR,
    panel: 0x545454,
    trim: TRIM,
    wide: 0.1,
    v: deep,
  });
  b.use(0x7c7c7c);
  e.block([l, r], [foot - 0.4, foot + 0.05], 0.3, deep);
  e.block([l, r], [foot, foot + 0.4], -0.25, deep);
  e.block([l, r], [foot, foot + 0.78], -0.55, deep);

  b.use(TRIM);
  e.block([l - 0.16, l], [foot - 0.1, top + 0.1], 0.06, 0);
  e.block([r, r + 0.16], [foot - 0.1, top + 0.1], 0.06, 0);

  // Its brackets are boards, cut in two curves.
  for (const u of [l - 0.08, r + 0.08]) {
    const curve: Span[] = [
      [0.05, 3.35],
      [0.24, 3.42],
      [0.2, 3.72],
      [0.42, 3.86],
      [0.38, 4.12],
      [0.82, 4.42],
      [0.82, 4.56],
    ];

    for (const side of [-0.03, 0.03])
      for (let i = 1; i < curve.length; i++)
        e.face(
          [
            [u + side, curve[i - 1][1], 0.04],
            [u + side, curve[i - 1][1], curve[i - 1][0]],
            [u + side, curve[i][1], curve[i][0]],
            [u + side, curve[i][1], 0.04],
          ],
          [side, 0, 0]
        );
  }

  iron(
    e,
    [l - 0.36, r + 0.36],
    [
      [0.98, 4.5],
      [0, 4.98],
    ],
    { paint: IRON, rib: RIB, under: SHADE, every: 0.12 }
  );
  b.use(TRIM);
  e.block([l - 0.36, r + 0.36], [4.4, 4.52], 0.98, 0.93);

  for (const u of [l - 0.36, r + 0.32])
    e.face(
      [
        [u, 4.4, 0.96],
        [u, 4.52, 0.96],
        [u, 5, 0],
        [u, 4.86, 0],
      ],
      [u < l ? -1 : 1, 0, 0]
    );
}

/** The narrow end, with a small gable of its own and a finial on that. */
function end(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, VALLEY, STEPS);
  const { length } = e;
  const middle = length / 2;

  const holes: Opening[] = [
    { u: [1.23, 1.98], y: [5.88, 7] },
    { u: [1.14, 2.04], y: [3, 4.85] },
    { u: [1.2, 1.9], y: [-0.35, 0.95] },
  ];

  broad(
    e,
    [-2.6, 7.5],
    (y) => {
      const half = y < EAVE ? middle : (7.55 - y) / 0.5;

      return [Math.max(middle - half, 0), Math.min(middle + half, length)];
    },
    WALL,
    { seed: 29, holes }
  );

  for (const { u, y } of holes) pane(e, glass, [...u], [...y]);

  b.use(TRIM);

  for (const u of [0, length - 0.14])
    e.block([u, u + 0.14], [-2.8, EAVE], 0.05, 0, "upright");

  for (const u of [0.24, length - 0.24]) {
    rod(e, [u, -2, 0.09], [u, EAVE - 0.35, 0.09], 0.04, 6);
    rod(e, [u, EAVE - 0.35, 0.09], [u, EAVE - 0.06, 0.42], 0.04, 6);
  }

  const shape = { middle, top: 7.64, pitch: 0.5, reach: 1.42, out: 0.47 };
  const back: Vec = [-3.13, 7.62, 5.37];

  for (const side of [-1, 1])
    roof(
      b,
      [
        e.at([middle + side * shape.reach, 6.93, shape.out]),
        e.at([middle, shape.top, shape.out]),
        back,
      ],
      { ...SHEET, thick: 0.05 }
    );

  barges(e, shape, { wide: 0.22, paint: TRIM, edge: IRON });

  // The gutters stop short of it, boxed in at each corner.
  b.use(TRIM);

  for (const [l, r] of [
    [-0.45, 0.3],
    [length - 0.3, length + 0.45],
  ]) {
    e.block([l, r], [6.66, 6.9], 0.46, 0.02);
    b.use(FRAME);
    e.block([l, r], [6.8, 6.92], 0.56, 0.46);
    b.use(TRIM);
  }

  // The finial: square, then turned, with a ball on it.
  prop(e, [middle, 0.44], [7.5, 8.15], 0.06);
  e.block([middle - 0.09, middle + 0.09], [8.13, 8.18], 0.53, 0.35);
  b.sides = 6;
  b.cylinder(e.at([middle, 8.18, 0.44]), e.at([middle, 8.5, 0.44]), 0.035);
  b.cylinder(e.at([middle, 8.5, 0.44]), e.at([middle, 8.59, 0.44]), 0.055);
  b.sides = 8;

  // An iron hood over the window at the foot of it.
  iron(
    e,
    [0.55, 2.55],
    [
      [1.05, 1.15],
      [0, 1.8],
    ],
    { paint: IRON, rib: RIB, under: SHADE, every: 0.12 }
  );
  b.use(TRIM);

  for (const u of [0.55, 2.51]) {
    const side = u < 1 ? -1 : 1;
    e.face(
      [
        [u, 1.02, 1.04],
        [u, 1.18, 1.04],
        [u, 1.82, 0],
        [u, 1.64, 0],
      ],
      [side, 0, 0]
    );
    e.face(
      [
        [u, 0.55, 0],
        [u, 0.62, 0.2],
        [u, 1.05, 0.55],
        [u, 1.4, 0.6],
        [u, 1.4, 0],
      ],
      [side, 0, 0]
    );
    e.face(
      [
        [u, 0.55, 0],
        [u, 0.62, 0.2],
        [u, 1.05, 0.55],
        [u, 1.4, 0.6],
        [u, 1.4, 0],
      ],
      [-side, 0, 0]
    );
  }
}

/** The side over the valley, on its wall of concrete. */
function valley(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, PORCH, VALLEY);
  const { length } = e;
  const middle = 5.25;

  const holes: Opening[] = [
    { u: [2.7, 3.38], y: [5.88, 6.98] },
    { u: [5.86, 6.42], y: [5.94, 7] },
    { u: [8.78, 9.5], y: [5.88, 6.92] },
    { u: [8.64, 9.42], y: [3, 4.82] },
    { u: [5.98, 6.62], y: [-0.1, 1.7] },
  ];

  const pair: Opening = { u: [2.2, 3.72], y: [3, 4.75] };

  // Those that are only a light or two.
  const small: Opening[] = [
    { u: [5.52, 6.05], y: [3.8, 4.45] },
    { u: [2.05, 2.5], y: [0.42, 1.15] },
    { u: [8, 8.36], y: [0.8, 1.3] },
    { u: [8.95, 9.3], y: [0.4, 1.05] },
    { u: [10, 10.32], y: [1.62, 2.02] },
  ];

  broad(e, [-1, TOP], under(length, middle, [0.245, 0.255]), WALL, {
    seed: 47,
    holes: [...holes, pair, ...small],
  });

  for (const { u, y } of holes) pane(e, glass, [...u], [...y]);

  for (const u of [
    [2.2, 2.88],
    [3.04, 3.72],
  ] satisfies Span[])
    hung(e, glass, { u, y: pair.y }, { ...LOOK, wide: 0, sill: 0 });

  b.use(TRIM);
  strip(e, [2.88, 3.04], [3, 4.75], 0.05);
  e.surround(pair, 0.2, 0.05);
  e.block([1.94, 3.98], [2.93, 3], 0.11);
  e.block([1.94, 3.98], [4.95, 5], 0.09);
  e.block([2.05, 3.87], [2.76, 2.93], 0.045);

  for (const hole of small)
    hung(e, glass, hole, { ...LOOK, across: [1, 1], wide: 0.13, meet: 0 });

  b.use(TRIM);

  for (const u of [0, length - 0.14])
    e.block([u, u + 0.14], [-1.4, EAVE], 0.05, 0, "upright");

  rod(e, [4.7, -1, 0.08], [4.7, 7.5, 0.08], 0.04, 6);
  b.use(CONCRETE);
  strip(e, [0, length], [-7, -0.98], 0.03);
  b.use(0x7c7c7c);
  e.block([0, length], [-1.12, -0.98], 0.07, 0.03);

  gable(e, [
    [-0.63, 6.78],
    [middle, 8.38],
    [10.87, 6.9],
  ]);
}

/** The upper end, over the low part with the porch. */
function upper(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, UPPER, PORCH);

  const holes: Opening[] = [
    { u: [1.9, 2.5], y: [5.75, 6.55] },
    { u: [4.65, 5.25], y: [5.75, 6.55] },
  ];

  broad(e, [3.9, 6.72], [0, e.length], WALL, { seed: 61, holes });

  for (const { u, y } of holes) pane(e, glass, [...u], [...y]);

  b.use(TRIM);
  e.block([-0.5, e.length + 0.45], [6.6, 6.76], 0.52, 0.42);

  // The low part: boards to the steps, and open to the valley.
  const [near, far, low, open]: Place[] = [
    [2.86, 0.46],
    [4.97, -1.67],
    [0.82, -5.79],
    [-1.31, -3.65],
  ];

  roof(
    b,
    [
      [3.3, 4.5, 0.9],
      [5.61, 4.13, -1.67],
      [0.81, 4.13, -6.43],
      [-1.75, 4.5, -4.1],
    ],
    SHEET
  );

  const side = new Elevation(b, near, far);
  const shed: Opening = { u: [1.3, 2.3], y: [2.75, 3.6] };
  broad(side, [1.1, 4.12], [0, side.length], WALL, {
    seed: 71,
    holes: [shed],
  });
  // Up to its roof, which comes down away from the house.
  broad(
    side,
    [4.12, 4.42],
    (y) => [0, (side.length * (4.46 - y)) / 0.34],
    WALL,
    { seed: 73 }
  );
  broad(e, [0.6, 3.95], [0, 0.52], WALL, { seed: 79 });
  hung(side, glass, shed, { ...LOOK, across: [2, 2], meet: 0 });

  const end = new Elevation(b, far, low);
  const back = 3.5;
  broad(end, [-1, 4.1], [0, back], WALL, { seed: 83 });
  b.use(TRIM);
  strip(end, [0, back], [-3, -0.98], 0.01);
  side.block([side.length - 0.12, side.length], [0.5, 4], 0.04, 0, "upright");

  // Its porch, two floors of it with a rail round each.
  const porch = new Elevation(b, low, open);
  const wide = porch.length;
  const deep = -(end.length - back);
  broad(porch, [-4, 4.1], [0, wide], WALL * 0.8, { seed: 97, v: deep });
  broad(
    porch,
    [4.1, 4.4],
    (y) => [(wide * (y - 4.1)) / 0.34, wide],
    WALL * 0.8,
    { seed: 98, v: deep }
  );
  broad(e, [-4, 3.95], [e.length + deep, e.length], WALL, { seed: 101 });
  b.use(TRIM);

  for (const floor of [2.02, -0.15]) {
    porch.block([0, wide], [floor - 0.2, floor], 0, deep);

    for (const [k, [f, l, r]] of (
      [
        [porch, 0, wide],
        [end, back, end.length],
      ] as const
    ).entries()) {
      f.block([l, r], [floor + 0.9, floor + 0.98], 0.02, -0.06);
      f.block([l, r], [floor + 0.1, floor + 0.17], 0.01, -0.04);
      const bays = k ? 1 : 2;

      for (let i = 0; i < bays; i++) {
        const [p, q] = [i, i + 1].map((t) => l + ((r - l) * t) / bays);
        brace(f, [p, floor + 0.15], [q, floor + 0.92], 0.07, [-0.04, 0]);
        brace(f, [p, floor + 0.92], [q, floor + 0.15], 0.07, [-0.045, -0.005]);
      }
    }
  }

  for (const u of [0.06, wide / 2, wide - 0.1])
    prop(porch, [u, -0.06], [-7, 4.15], 0.06);

  prop(end, [back, -0.06], [-3, 4.1], 0.06);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  steps(b, glass);
  end(b, glass);
  valley(b, glass);
  upper(b, glass);

  const [left, right]: Vec[] = [
    [-4.1, 8.36, 0.79],
    [0.2, 8.36, 4.57],
  ];

  // Round the small gable, so that it doesn't show under it.
  const back: Vec = [-3.13, 7.62, 5.37];
  roof(b, [[-6.6, 6.92, 5.82], [-6.24, 6.92, 6.17], back, left], SHEET);
  roof(b, [[-4.18, 6.92, 8.12], [-3.68, 6.92, 8.59], right, back], SHEET);
  roof(b, [back, right, left], SHEET);
  roof(b, [[3.84, 6.78, 0.81], [-1.49, 6.78, -4.48], left, right], SHEET);
  b.use(RIB);
  b.sides = 6;
  b.cylinder(left, right, 0.07);
  b.sides = 8;

  return { solid: b.build(), glass: glass.build() };
}

export const theWedge: Civic = {
  id: "the-wedge",
  name: "The Wedge",
  osm: 819465200,
  site: [1748324.4, 5428899, 46.1],
  instead: "building",
  create,
};
