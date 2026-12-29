import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  barges,
  boards,
  type Gable,
  gableWall,
  pitched,
  slopeAt,
} from "./chapelParts";
import { course } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { around, patch, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { roof } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { iron } from "./shopParts";
import { casement } from "./suburbParts";
import { bayed, facing, wire } from "./teAroParts";
import type { Civic } from "./types";

// Spinks Cottage at 129 Dixon Street, a merchant's house of about 1863 beside
// St John's Church: cream weatherboards and steep red iron, a gable with a
// square bay to the church, and a brick chimney up its end to the street.
//
// All of it is modelled. Its plan and its roofs are from the council's block of
// 2022, and the rest from Tom Ackroyd's photos of 2023 and TimClicks' of 2020
// on Wikimedia Commons. The two gables at the back look onto a drive that's a
// floor higher than the garden.
//
// Guessed: the one window to the south-west, and the deck at the back door,
// which is behind a fence in the photos.

const BOARD = 0xb2b2b2;
const LINE = 0x8c8c8c;
const TRIM = 0xc6c6c6;
const IRON = 0x565656;
const RIB = 0x666666;
const UNDER = 0x9a9a9a;
const BRICK = 0x6a6a6a;
const DOOR = 0x585858;
const DECK = 0x787878;

/** Towards the church, and towards Dixon Street. */
const CHURCH: Place = [0.915, 0.4035];
const DIXON: Place = [0.4035, -0.915];
const DRIVE: Place = [-0.915, -0.4035];
const HILL: Place = [-0.4035, 0.915];

const LOW = -1.7;
const TOP = 8.2;
const PITCH = 1.1;

/** How far out its walls are: the front gable, the range beside it, the back. */
const FRONT = 4.35;
const RANGE = 2.9;
const BACK = 5.25;
const STREET = 6.65;
const END = 5.5;

const SHEET = { paint: IRON, line: RIB, under: UNDER, ribs: 0.36 };

/** A place `s` m towards the church from the middle, and `t` to the street. */
const at = (s: number, t: number, y: number): Vec => [
  s * CHURCH[0] + t * DIXON[0],
  y,
  s * CHURCH[1] + t * DIXON[1],
];

/** A wall of boards under a gable, with its corner posts, and its windows. */
function boarded(
  e: Elevation,
  gable: Gable,
  [l, r]: Span,
  foot: number,
  holes: readonly Opening[]
) {
  const { b } = e;
  b.use(BOARD);
  gableWall(e, { ...gable, top: gable.top - 0.04 }, [l, r], foot, 0);

  boards(
    e,
    [foot, gable.top - 0.3],
    (y) => {
      const half = (gable.top - 0.1 - y) / gable.pitch;

      return [
        Math.max(l, gable.middle - half),
        Math.min(r, gable.middle + half),
      ];
    },
    { paint: LINE, every: 0.22, skip: holes }
  );
  b.use(TRIM);

  for (const u of [l + 0.06, r - 0.06])
    e.block(around(u, 0.06), [foot, slopeAt(gable, u) - 0.1], 0.03, 0);
}

/** A sash window of small panes, `across` and `up`. */
const sash = (
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  across = 3,
  up = 4
) =>
  casement(e, glass, hole, {
    paint: TRIM,
    lights: 1,
    split: across,
    bars: Array.from({ length: up - 1 }, (_, i) => (i + 1) / up),
    wide: 0.1,
    out: 0.06,
    sill: 0.09,
  });

/** A turned spear on the end of a ridge, and the drop under it. */
function finial(e: Elevation, [u, y]: Span, v: number, size = 1) {
  const outline: Span[] = [
    [-0.72, 0.015],
    [-0.58, 0.07],
    [-0.44, 0.045],
    [0.3, 0.05],
    [0.34, 0.09],
    [0.38, 0.09],
    [0.42, 0.035],
    [0.52, 0.075],
    [0.92, 0.008],
  ];

  e.b.use(TRIM);
  e.b.loft(
    outline.map(([up, half]) =>
      [
        [-1, 0],
        [0, 1],
        [1, 0],
        [0, -1],
      ].map(([du, dv]) =>
        e.at([u + du * half * size, y + up * size, v + dv * half * size])
      )
    ),
    { caps: false }
  );
}

/** The gable to the church, with its bay. */
function front(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, CHURCH, FRONT);

  const gable: Gable = {
    middle: -2.73,
    top: TOP,
    pitch: PITCH,
    reach: 3.05,
    out: 0.32,
  };

  const upper: Opening = { u: around(-2.73, 0.42), y: [4.36, 5.72] };
  const span: Span = [-END, 0.04];
  boarded(e, gable, span, LOW, [upper]);
  sash(e, glass, upper, 3, 4);
  pitched(e, gable, -FRONT - BACK + 0.02, SHEET);
  barges(e, gable, { wide: 0.2, paint: TRIM, edge: IRON });
  finial(e, [-2.73, TOP], 0.36);

  // The bay's boards, its panes between white posts, and the iron over it.
  const [l, r] = around(-2.78, 1.1);
  const deep = 0.62;

  const line = [
    [l, 0],
    [l, deep],
    [r, deep],
    [r, 0],
  ].map(([u, v]) => e.place(u, v));

  b.use(BOARD);
  course(b, line, [
    [0, LOW],
    [0, 0.5],
  ]);
  b.use(LINE);

  for (const y of [-0.9, -0.68, -0.46, -0.24, -0.02, 0.2])
    patch(e, [l, r], [y, y + 0.03], deep + 0.008);
  bayed(b, glass, line, [0.62, 2.72], {
    paint: TRIM,
    across: [1, 1, 1],
    rails: [1.68],
    panes: [4, 4],
    half: 0.07,
    seed: 4,
  });
  b.use(TRIM);
  course(b, line, [
    [0, 0.42],
    [0.1, 0.46],
    [0.1, 0.56],
    [0, 0.62],
  ]);
  course(b, line, [
    [0.02, 2.7],
    [0.02, 2.92],
    [0.14, 2.98],
    [0.14, 3.06],
    [-0.4, 3.08],
  ]);

  // It curves in as it goes up, on three sides.
  const flare: [half: number, out: number, y: number][] = [
    [1.28, 0.82, 3.04],
    [1.12, 0.6, 3.2],
    [0.98, 0.38, 3.46],
    [0.86, 0.16, 3.8],
    [0.8, 0, 4.1],
  ];

  b.use(IRON);

  for (let i = 1; i < flare.length; i++) {
    const [[p, v, y], [q, w, z]] = [flare[i - 1], flare[i]];
    e.face(
      [
        [-2.78 - p, y, v],
        [-2.78 + p, y, v],
        [-2.78 + q, z, w],
        [-2.78 - q, z, w],
      ],
      [0, 1, 1]
    );

    for (const side of [-1, 1])
      e.face(
        [
          [-2.78 + side * p, y, v],
          [-2.78 + side * p, y, 0],
          [-2.78 + side * q, z, 0],
          [-2.78 + side * q, z, w],
        ],
        [side, 1, 0]
      );
  }

  // Its side to the hill, and what shows of the other over the verandah.
  const hill = facing(b, HILL, END);
  const window: Opening = { u: [-3.1, -2.2], y: [1.9, 3.3] };
  b.use(BOARD);
  patch(hill, [-BACK, FRONT], [LOW, 5.16], 0);
  boards(hill, [LOW, 5.1], () => [-BACK, FRONT], {
    paint: LINE,
    every: 0.22,
    skip: [window],
  });
  sash(hill, glass, window);

  const inner = facing(b, DIXON, 0.04);
  b.use(BOARD);
  patch(inner, [-FRONT, -RANGE + 0.1], [LOW, 5.16], 0);
  boards(inner, [LOW, 5.1], () => [-FRONT, -RANGE], {
    paint: LINE,
    every: 0.22,
  });

  // Gutters and a pipe at the corner.
  b.use(TRIM);

  for (const [side, from, to] of [
    [hill, -BACK, FRONT + 0.3],
    [inner, -FRONT - 0.3, -RANGE],
  ] as const)
    side.block([from, to], [4.78, 4.9], 0.4, 0.28);
  inner.block(around(-FRONT + 0.12, 0.04), [-1, 4.8], 0.1, 0, "upright");
}

/** The range beside it: a verandah, two dormers, and its end to the street. */
function range(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, CHURCH, RANGE);
  const door: Opening = { u: [0.5, 1.4], y: [0.1, 2.72] };
  const window: Opening = { u: around(3.75, 0.68), y: [0.72, 2.5] };
  b.use(BOARD);
  patch(e, [0, STREET], [LOW, 5], 0);
  boards(e, [0.1, 4.9], () => [0, STREET], {
    paint: LINE,
    every: 0.22,
    skip: [door, window],
  });
  sash(e, glass, window);

  b.use(TRIM);
  e.surround(door, 0.11, 0.06);
  e.block(door.u, [2.12, 2.22], 0.05);
  e.glaze(
    glass,
    { u: door.u, y: [2.22, 2.72] },
    { v: 0.05, across: 1, lit: 1, glow: 0x90 }
  );
  b.use(DOOR);
  patch(e, door.u, [0.1, 2.12], 0.02);
  b.use(0x4a4a4a);

  for (const [low, high] of [
    [0.3, 1.02],
    [1.2, 1.98],
  ])
    for (const u of [0.75, 1.15]) patch(e, around(u, 0.14), [low, high], 0.026);

  // A board with the cottage's name on it.
  b.use(0xd0d0d0);
  e.block(around(5.05, 0.24), [1.35, 1.95], 0.03);
  b.use(0x4a4a4a);
  e.letters("SPINKS", [5.05, 1.66, 0.03], 0.08, { depth: 0.006, flat: true });
  e.letters("COTTAGE", [5.05, 1.52, 0.03], 0.08, { depth: 0.006, flat: true });

  // The verandah: its floor, its posts, and iron that dips towards its edge.
  b.use(DECK);
  e.block([0, STREET], [LOW, 0.1], 1.3, 0);
  b.use(0x747474);

  for (let v = 0.2; v < 1.3; v += 0.2)
    e.face(
      [
        [0, 0.11, v],
        [STREET, 0.11, v],
        [STREET, 0.11, v + 0.02],
        [0, 0.11, v + 0.02],
      ],
      [0, 1, 0]
    );
  iron(
    e,
    [0.04, STREET + 0.22],
    [
      [1.5, 2.86],
      [0.95, 3.12],
      [0.45, 3.44],
      [0, 3.84],
    ],
    { paint: IRON, rib: RIB, under: UNDER, every: 0.36 }
  );
  b.use(TRIM);
  e.block([0.04, STREET + 0.1], [2.66, 2.86], 1.34, 1.24);

  for (const u of [0.16, 2.3, 4.45, STREET - 0.06])
    e.block(around(u, 0.055), [0.1, 2.7], 1.32, 1.2, "upright");

  // The board that closes its end.
  e.shape(
    [
      [STREET, 2.7],
      [STREET + 0.04, 2.7],
      [STREET + 0.04, 2.86],
      [STREET, 2.86],
    ],
    1.3,
    0
  );

  // Steps down to the garden, with palings along the edge beside them.
  b.use(DECK);

  for (const [i, v] of [1.6, 1.9, 2.2].entries())
    e.block([2.75, 4.05], [LOW, -0.1 - i * 0.24], v, 1.3);
  pickets(e, [4.2, STREET - 0.1], [0.02, 1.08], 1.34, 0.17);
  b.use(TRIM);
  wire(b, e.at([4.12, 0.96, 1.34]), e.at([4.12, 0.1, 2.5]), 0.045);
  e.block(around(4.12, 0.045), [LOW, 0.12], 2.54, 2.45);

  // Brackets under the eaves.
  e.row([0.2, STREET - 0.1], [4.62, 4.8], 0.11, 0.62, 0.07, 0);

  for (const middle of [2.2, 5.1]) dormer(b, glass, middle);
  street(b, glass);
}

function dormer(b: ModelBuilder, glass: PaneBuilder, middle: number) {
  const out = 0.25;
  const e = facing(b, CHURCH, RANGE + out);

  const gable: Gable = {
    middle,
    top: 6.5,
    pitch: 1.2,
    reach: 0.76,
    out: 0.16,
  };

  const hole: Opening = { u: around(middle, 0.36), y: [4.46, 5.5] };
  b.use(TRIM);
  gableWall(e, gable, around(middle, 0.58), 4.26, 0);
  e.block(around(middle, 0.58), [4.2, 4.3], 0.02, -out);
  sash(e, glass, hole, 3, 4);

  // Its cheeks, back to where the roof comes up past them.
  for (const side of [-1, 1])
    e.face(
      [
        [middle + side * 0.58, 4.26, 0],
        [middle + side * 0.58, 5.78, 0],
        [middle + side * 0.58, 5.78, -1.1],
        [middle + side * 0.58, 4.26, -1.1],
      ],
      [side, 0, 0]
    );
  pitched(e, gable, -1.5, { ...SHEET, thick: 0.06 });
  barges(e, gable, { wide: 0.13, paint: TRIM, edge: IRON });
  finial(e, [middle, 6.5], 0.18, 0.62);
}

/** The end to Dixon Street, with the chimney up the middle of it. */
function street(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, DIXON, STREET);

  const gable: Gable = {
    middle: -0.07,
    top: TOP,
    pitch: PITCH,
    reach: 2.95,
    out: 0.28,
  };

  const holes: Opening[] = [
    { u: [-2.32, -1.62], y: [0.72, 2.5] },
    { u: [0.72, 1.32], y: [5.1, 6.3] },
  ];

  boarded(e, gable, [-RANGE, 2.6], LOW, holes);
  sash(e, glass, holes[0], 2, 4);
  sash(e, glass, holes[1], 2, 2);
  pitched(e, gable, -STREET - 2.73, SHEET);
  barges(e, gable, { wide: 0.18, paint: TRIM, edge: IRON });
  b.use(TRIM);
  e.block([-RANGE - 0.21, -RANGE - 0.1], [4.82, 4.93], 0.3, -STREET);

  // Bricks: wide at the hearth, then stepped in to a narrow stack.
  const rings: [half: number, out: number, y: number][] = [
    [0.86, 0.78, LOW],
    [0.86, 0.78, 1.9],
    [0.42, 0.56, 3.1],
    [0.36, 0.52, 3.12],
    [0.36, 0.52, 8.78],
    [0.43, 0.59, 8.82],
    [0.43, 0.59, 9.08],
    [0.36, 0.52, 9.1],
    [0.36, 0.52, 9.24],
  ];

  b.use(BRICK);
  b.loft(
    rings.map(([half, out, y]) =>
      [
        [-half, 0.02],
        [half, 0.02],
        [half, out],
        [-half, out],
      ].map(([u, v]) => e.at([u - 0.15, y, v]))
    )
  );
  b.use(0x585858);

  for (let i = 0; i < 26; i++) {
    const y = LOW + 0.9 + i * 0.36;

    if (y > 1.8 && y < 3.2) continue;
    const [half, out] = y < 2 ? [0.86, 0.78] : [0.36, 0.52];

    if (y < 8.7) patch(e, around(-0.15, half), [y, y + 0.03], out + 0.005);
  }

  // The straps that hold it, in white.
  b.use(TRIM);

  for (const y of [4.6, 7.1])
    e.block(around(-0.15, 0.4), [y, y + 0.09], 0.56, 0);

  lean(b, e, glass);
}

/** The lower roof behind, that carries on down to the back wall. */
function lean(b: ModelBuilder, e: Elevation, glass: PaneBuilder) {
  const [high, low] = [4.68, 3];
  const window: Opening = { u: [3.1, 4.1], y: [1.25, 2.6] };
  b.use(BOARD);
  sheet(
    e,
    [
      [2.6, LOW],
      [BACK, LOW],
      [BACK, low + 0.05],
      [2.6, high],
    ],
    0
  );
  boards(
    e,
    [LOW, high],
    (y) => [
      2.6,
      Math.min(BACK, 2.6 + ((high - y) * (BACK - 2.6)) / (high - low - 0.05)),
    ],
    { paint: LINE, every: 0.22, skip: [window] }
  );
  sash(e, glass, window);
  roof(
    b,
    [
      at(-2.5, STREET + 0.26, high + 0.1),
      at(-2.5, 3.5, high + 0.1),
      at(-BACK - 0.25, 3.5, low),
      at(-BACK - 0.25, STREET + 0.26, low),
    ],
    { paint: IRON, line: RIB, under: UNDER, ribs: 0.36 }
  );
  b.use(TRIM);
  e.face(
    [
      [2.6, high - 0.12, 0.27],
      [BACK + 0.25, low - 0.18, 0.27],
      [BACK + 0.25, low + 0.01, 0.27],
      [2.6, high + 0.07, 0.27],
    ],
    [0, 0, 1]
  );
}

/** The two gables to the drive, with the door on the upper floor. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const e = facing(b, DRIVE, BACK);

  const near: Gable = {
    middle: -1,
    top: TOP - 0.03,
    pitch: PITCH,
    reach: 3.1,
    out: 0.3,
  };

  const far: Gable = { ...near, middle: 2.73, top: TOP, reach: 3.05 };
  const door: Opening = { u: [-0.35, 0.5], y: [2.98, 5.02] };

  const holes: Opening[] = [
    { u: [-2.35, -1.65], y: [3.65, 4.6] },
    { u: [2.32, 3.14], y: [4.1, 5.5] },
  ];

  boarded(e, near, [-3.9, 0.86], 0, [door, holes[0]]);
  boarded(e, far, [0.86, END], 0, [holes[1]]);
  sash(e, glass, holes[0], 2, 2);
  sash(e, glass, holes[1], 2, 2);
  pitched(e, { ...near, out: -0.02 }, -BACK - 0.2, SHEET);

  for (const [gable, l, r] of [
    [near, -4.1, 0.86],
    [far, 0.86, END + 0.28],
  ] as const) {
    // The eaves, which stop where one roof runs into the other.
    for (const u of [l, r])
      roof(
        b,
        [
          e.at([gable.middle, gable.top, -0.04]),
          e.at([gable.middle, gable.top, 0.3]),
          e.at([u, slopeAt(gable, u), 0.3]),
          e.at([u, slopeAt(gable, u), -0.04]),
        ],
        { paint: IRON, line: RIB, under: UNDER }
      );

    // A board down each slope, as far as the valley between them.
    b.use(TRIM);

    for (const [from, to] of [
      [l, gable.middle],
      [gable.middle, r],
    ]) {
      const [p, q] = [slopeAt(gable, from), slopeAt(gable, to)];
      e.face(
        [
          [from, p - 0.28, 0.33],
          [to, q - 0.28, 0.33],
          [to, q - 0.02, 0.33],
          [from, p - 0.02, 0.33],
        ],
        [0, 0, 1]
      );
    }

    finial(e, [gable.middle, gable.top], 0.34, 0.55);
  }

  // Its side over the lean-to's roof.
  const over = facing(b, DIXON, 3.9);
  b.use(BOARD);
  patch(over, [2.4, BACK], [2.8, 4.96], 0);
  boards(over, [2.8, 4.8], () => [2.4, BACK], { paint: LINE, every: 0.22 });

  // The low wall under the last of the lean-to's roof.
  b.use(BOARD);
  patch(e, [-STREET, -3.9], [0, 3.06], 0);
  boards(e, [0, 3], () => [-STREET, -3.9], { paint: LINE, every: 0.22 });

  b.use(TRIM);
  e.surround(door, 0.1, 0.05);
  b.use(DOOR);
  patch(e, door.u, door.y, 0.02);
  b.use(0x4a4a4a);
  patch(e, [-0.2, 0.35], [3.15, 3.8], 0.026);
  e.glaze(
    glass,
    { u: [-0.22, 0.37], y: [4, 4.85] },
    { v: 0.08, across: 2, lit: 1, glow: 0x80 }
  );

  // The deck at that door, level with the drive.
  b.use(DECK);
  e.block([-2.4, 3.6], [2.5, 2.94], 1.62, 0);

  pickets(e, [-5.4, 3.8], [2, 3.72], 1.64, 0.15);
}

/** White palings with pointed tops on two rails, seen from both sides. */
function pickets(
  e: Elevation,
  [l, r]: Span,
  [foot, top]: Span,
  v: number,
  every: number
) {
  const n = Math.round((r - l) / every);
  e.b.use(TRIM);

  for (const y of [foot + 0.18, top - 0.32])
    e.block([l, r], [y, y + 0.08], v - 0.02, v - 0.06);

  for (let i = 0; i <= n; i++) {
    const u = l + ((r - l) * i) / n;

    for (const [out, side] of [
      [v, 1],
      [v - 0.018, -1],
    ])
      e.face(
        [
          [u - 0.04, foot, out],
          [u + 0.04, foot, out],
          [u + 0.04, top - 0.09, out],
          [u, top, out],
          [u - 0.04, top - 0.09, out],
        ],
        [0, 0, side]
      );
  }
}

/** The fence round the front garden, on the timber that holds the garden up. */
function garden(b: ModelBuilder) {
  const e = facing(b, CHURCH, 6.6);
  b.use(0x6e6e6e);
  e.block([-3.2, 6.6], [LOW - 0.4, -0.72], 0.06, -0.1);
  b.use(0x565656);

  for (const y of [-1.42, -1.18, -0.94])
    patch(e, [-3.2, 6.6], [y, y + 0.02], 0.066);

  pickets(e, [-3.1, 6.5], [-0.72, 0.36], 0.03, 0.17);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  front(b, glass);
  range(b, glass);
  back(b, glass);
  garden(b);

  return { solid: b.build(), glass: glass.build() };
}

export const spinksCottage: Civic = {
  id: "spinks-cottage",
  name: "Spinks Cottage",
  osm: 256790617,
  site: [1748474.8, 5427442.2, 19.1],
  instead: "building",
  create,
};
