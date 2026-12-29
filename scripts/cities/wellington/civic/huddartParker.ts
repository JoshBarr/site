import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { type Mitre, courses, ledge } from "./ampBuilding";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, bar, ends, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Huddart Parker Building on Post Office Square, built in 1923 and 1924
// for a shipping company: white panels and pale piers over two darker floors of
// banded plaster. The front on Jervois Quay is from a photo by Panamitsu
// (Wikimedia Commons, 2026), and the square's from parts of it in photos by
// David Nind (2019) and Tom Ackroyd (2023). Where the windows are, the
// balconies and the doorway on the square are from the council's aerial photos
// of 2022. Guessed: how far things stand out, the pattern of the balconies'
// iron and the carving round the door. The west side isn't dressed.

const PIER = 0x8e8e8e;
const WHITE = 0xbcbcbc;
const LINE = 0x9a9a9a;
const BASE = 0x5e5e5e;
const JOINT = 0x484848;
const TRIM = 0x6e6e6e;
const IRON = 0x707070;
const DARK = 0x3a3a3a;

const DOWN = -1.4;

/** The tops of the plinth, the lowest floor, the dark base and the main wall. */
const PLINTH = 1.55;
const STRING = 6.55;
const BELT = 9.92;
const FRIEZE = 25.5;
const TOP = 30.72;

const GROUND: Span = [2.3, 5.6];
const FIRST: Span = [7.5, 9.75];

/** The white floors, from the sill to the head, and the one on top. */
const FLOORS: Span[] = [
  [11.5, 13.68],
  [15.4, 17.6],
  [19.2, 21.4],
  [22.9, 25.15],
  [26.5, 28.55],
];

/** A bay of the main part: its middle, and whether it's of three windows. */
interface Bay {
  u: number;
  three: boolean;
}

interface Front {
  wall: Elevation;
  mitre: Mitre;
  span: Span;
  bays: Bay[];
}

/** The windows of a bay: two alike, or a wide one between two narrow. */
const panes = ({ u, three }: Bay): Span[] =>
  three
    ? [
        [u - 1.34, u - 0.74],
        [u - 0.53, u + 0.53],
        [u + 0.74, u + 1.34],
      ]
    : [
        [u - 1.17, u - 0.1],
        [u + 0.1, u + 1.17],
      ];

/** Over the belt: white panels and mullions, with pale piers between. */
function upper({ wall, span: [l, r], bays }: Front) {
  const { b } = wall;
  // The square's front bows a little: what's here covers the gap.
  const back = -0.2;
  let from = l;

  for (const [i, bay] of bays.entries()) {
    const next = bays[i + 1];
    const half = bay.three ? 1.52 : 1.34;
    const [near, far] = around(bay.u, half);
    const to = next ? next.u - (next.three ? 1.52 : 1.34) : r;

    // The pier before this bay, and after the last.
    for (const pier of [[from, near], ...(next ? [] : [[far, to]])]) {
      b.use(PIER);
      wall.block([pier[0], pier[1]], [BELT, FRIEZE], 0.2, back, "upright");
      b.use(WHITE);
      wall.block([pier[0], pier[1]], [FRIEZE, 28.72], 0.12, back, "upright");
    }

    from = far;
    b.use(WHITE);

    const lights = panes(bay);
    const edges = [near, ...lights.flat(), far];

    for (let k = 0; k < edges.length; k += 2)
      wall.block(
        [edges[k], edges[k + 1]],
        [BELT + 0.6, 28.72],
        0.08,
        back,
        "upright"
      );

    for (const [k, [low, high]] of FLOORS.entries()) {
      const under = FLOORS[k - 1]?.[1] ?? BELT + 0.5;

      b.use(WHITE);
      bar(wall, [near, far], [under, low], 0.08, back);
      wall.moulding(
        [near, far],
        [
          [0.08, low - 0.2],
          [0.2, low - 0.12],
          [0.2, low],
          [0, low],
        ],
        false
      );

      if (k === FLOORS.length - 1) bar(wall, [near, far], [high, 28.72], 0.08);

      // The panel's lower edge.
      if (!k || k === FLOORS.length - 1) continue;

      b.use(LINE);
      patch(wall, [near + 0.1, far - 0.1], [under + 0.42, under + 0.5], 0.09);
      patch(wall, [near + 0.1, far - 0.1], [low - 0.42, low - 0.36], 0.09);
    }
  }
}

/** The lines that go round the main part: a belt, a frieze and the cornice. */
function lines(wall: Elevation, span: Span, mitre: Mitre, belt = true) {
  const { b } = wall;

  const run = (hex: number, outline: Span[]) => {
    b.use(hex);
    ledge(wall, span, outline, mitre);
  };

  run(WHITE, [
    [0.05, 28.68],
    [0.18, 28.74],
    [0.18, 28.82],
  ]);
  run(LINE, [
    [0.1, 28.8],
    [0.1, 29.1],
  ]);
  run(WHITE, [
    [0.1, 29.06],
    [0.32, 29.12],
    [0.62, 29.3],
    [0.66, 29.62],
    [0.8, 29.86],
    [0.8, 30],
    [0.1, 30.16],
    [0.1, TOP],
    [-0.35, TOP + 0.02],
  ]);

  // Dentils, as pale teeth on the shade under it.
  b.use(WHITE);
  wall.row([span[0] + 0.1, span[1] - 0.1], [28.84, 29.06], 0.2, 0.42, 0.22);

  if (!belt) return;

  run(WHITE, [
    [0.05, FRIEZE - 0.1],
    [0.3, FRIEZE],
    [0.3, FRIEZE + 0.16],
    [0.36, FRIEZE + 0.4],
    [0, FRIEZE + 0.5],
  ]);
  run(WHITE, [
    [0.1, BELT - 0.12],
    [0.2, BELT - 0.06],
    [0.2, BELT + 0.5],
    [0.52, BELT + 0.62],
    [0.52, BELT + 0.76],
    [0, BELT + 0.86],
  ]);
}

/** The two dark floors, banded, with their windows cut in them. */
function lower(
  wall: Elevation,
  span: Span,
  holes: Opening[],
  [left, right]: Mitre,
  out = 0.1
) {
  const { b } = wall;
  const long: Span = [span[0] - left * out, span[1] + right * out];

  b.use(BASE);
  wall.skin(long, [DOWN, BELT], out, holes, -0.2);

  if (!left) ends(wall, [long[0], long[0]], [DOWN, BELT], out, -0.2);

  if (!right) ends(wall, [long[1], long[1]], [DOWN, BELT], out, -0.2);

  b.use(JOINT);
  courses(wall, long, [PLINTH, STRING - 0.2], out + 0.012, holes, 0.52);
  courses(wall, long, [STRING + 0.2, BELT - 0.1], out + 0.012, holes, 0.52);
  b.use(TRIM);
  ledge(
    wall,
    span,
    [
      [out, STRING - 0.2],
      [out + 0.2, STRING - 0.08],
      [out + 0.2, STRING + 0.08],
      [out, STRING + 0.16],
    ],
    [left, right]
  );
  ledge(
    wall,
    span,
    [
      [out + 0.1, DOWN],
      [out + 0.1, PLINTH - 0.1],
      [out, PLINTH],
    ],
    [left, right]
  );
}

/** The stones of a flat arch over a window, as joints that fan out. */
function flatArch(wall: Elevation, u: number, half: number, v: number) {
  const { b } = wall;

  b.use(JOINT);

  for (const t of [-1, -0.6, -0.2, 0.2, 0.6, 1]) {
    const [foot, top] = [u + t * half * 0.86, u + t * (half + 0.28)];

    sheet(
      wall,
      [
        [foot - 0.022, GROUND[1]],
        [foot + 0.022, GROUND[1]],
        [top + 0.022, GROUND[1] + 0.62],
        [top - 0.022, GROUND[1] + 0.62],
      ],
      v
    );
  }
}

/** A balcony on two long brackets, with iron between its white posts. */
function balcony(wall: Elevation, u: number, foot: number) {
  const { b } = wall;
  const half = 1.62;
  const reach = 0.72;

  b.use(WHITE);
  wall.moulding(around(u, half), [
    [0, foot - 0.36],
    [reach - 0.12, foot - 0.28],
    [reach, foot - 0.12],
    [reach, foot],
    [0, foot],
  ]);

  for (const side of [-1, 1]) {
    wall.moulding(around(u + side * (half - 0.28), 0.16), [
      [0.05, foot - 1.15],
      [0.22, foot - 1.05],
      [0.26, foot - 0.7],
      [0.5, foot - 0.32],
    ]);
    wall.block(
      around(u + side * (half - 0.2), 0.17),
      [foot, foot + 0.95],
      reach,
      reach - 0.36
    );
  }

  b.use(IRON);
  bar(
    wall,
    around(u, half - 0.36),
    [foot + 0.78, foot + 0.85],
    reach - 0.08,
    reach - 0.14
  );
  bar(
    wall,
    around(u, half - 0.36),
    [foot + 0.06, foot + 0.12],
    reach - 0.08,
    reach - 0.14
  );
  wall.row(
    around(u, half - 0.36),
    [foot + 0.1, foot + 0.8],
    reach - 0.1,
    0.17,
    0.035
  );
}

/** Windows one over another in a white frame each, on a part without bays. */
function single(wall: Elevation, u: number, half: number) {
  const { b } = wall;

  for (const [low, high] of FLOORS) {
    b.use(WHITE);
    wall.surround({ u: around(u, half), y: [low, high] }, 0.16, 0.08);
    wall.block(around(u, half + 0.3), [low - 0.24, low - 0.06], 0.18);
  }
}

/** The doorway on the square, under a balcony with stone balusters. */
function doorway(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;
  const door: Opening = { u: around(u, 1.12), y: [-0.3, 4.6] };

  wall.glaze(glass, door, { v: 0.06, across: 2, rise: 3, lit: 1, glow: 0x58 });

  b.use(PIER);
  wall.skin(around(u, 1.95), [DOWN, 5.35], 0.34, [door], 0);
  ends(wall, around(u, 1.95), [DOWN, 5.35], 0.34);

  // Discs down each jamb, and a scroll at its top.
  for (const side of [-1, 1]) {
    const at = u + side * 1.52;

    b.use(LINE);

    for (let y = 0.7; y < 3.8; y += 0.42)
      wall.disc(at, y, 0.11, 0.36, { sides: 6 });

    b.use(WHITE);
    wall.moulding(around(at, 0.2), [
      [0.34, 4.05],
      [0.56, 4.2],
      [0.62, 4.6],
      [0.95, 5.1],
      [0.95, 5.35],
    ]);
  }

  b.use(DARK);
  patch(wall, around(u, 0.85), [4.82, 5.02], 0.36);
  b.use(WHITE);
  wall.moulding(around(u, 2.2), [
    [0.3, 5.3],
    [1.02, 5.4],
    [1.18, 5.62],
    [1.18, 5.78],
    [0, 5.78],
  ]);

  // Its balusters, between a rail and two posts.
  for (const side of [-1, 1])
    wall.block(around(u + side * 1.88, 0.2), [5.78, 6.82], 1.08, 0.72);

  bar(wall, around(u, 2.12), [6.68, 6.84], 1.12, 0.72);
  bar(wall, around(u, 1.7), [5.78, 5.9], 1.04, 0.8);
  wall.row(around(u, 1.66), [5.9, 6.68], 0.98, 0.26, 0.13, 0.86);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [south, north] = [0.4225, 0.4215];

  const quay = new Elevation(b, [12.28, 12.17], [8.45, -18.89]);
  const corner = new Elevation(b, [8.45, -18.89], [3.62, -22.56]);
  const square = new Elevation(b, [3.62, -22.56], [-8.3, -21.09]);
  const west = new Elevation(b, [-8.27, -20.87], [-12.02, -20.41]);

  // Jervois Quay, seven bays from the narrow part at its south end.
  const start = 3.5;

  const main: Front = {
    wall: quay,
    mitre: [0, south],
    span: [start, quay.length],
    bays: [2.4, 6.23, 10.13, 14.07, 18.02, 21.97, 25.8].map((u, i) => ({
      u: start + u,
      three: i > 0 && i < 6,
    })),
  };

  upper(main);
  lines(quay, main.span, main.mitre);

  const windows = main.bays.flatMap(({ u }, i): Opening[] => [
    { u: around(u, i === 3 ? 0.9 : 1.17), y: GROUND },
    { u: [u - 1.17, u - 0.07], y: FIRST },
    { u: [u + 0.07, u + 1.17], y: FIRST },
  ]);

  lower(quay, main.span, windows, main.mitre);

  for (const [i, { u }] of main.bays.entries()) {
    if (i !== 3) flatArch(quay, u, 1.17, 0.115);

    b.use(TRIM);
    bar(quay, around(u, 1.3), [GROUND[0] - 0.14, GROUND[0]], 0.24, 0);
    bar(quay, around(u, 1.3), [FIRST[0] - 0.12, FIRST[0]], 0.22, 0);
  }

  // The middle window was a doorway: it has its jambs and hood yet.
  const old = main.bays[3].u;

  b.use(TRIM);

  for (const side of [-1, 1])
    quay.block(
      around(old + side * 1.32, 0.26),
      [DOWN, 5.7],
      0.26,
      0.1,
      "upright"
    );

  quay.moulding(around(old, 1.92), [
    [0.1, 5.5],
    [0.6, 5.7],
    [0.78, 5.95],
    [0.78, 6.12],
    [0.1, 6.6],
  ]);

  // Its narrow south end stands a little back.
  const end = new Elevation(b, quay.place(0, -0.26), quay.place(start, -0.26));

  single(end, 1.65, 0.58);
  lower(
    end,
    [0, end.length],
    [
      { u: around(1.7, 0.92), y: [2.2, 5.3] },
      { u: around(1.65, 0.58), y: FIRST },
    ],
    [0, 0]
  );
  lines(end, [0, end.length], [0, 0], false);
  balcony(end, 1.72, 25.25);
  balcony(end, 1.72, 10.05);
  b.use(TRIM);

  for (const side of [-1, 1])
    end.moulding(around(1.7 + side * 1.2, 0.2), [
      [0.1, DOWN],
      [0.3, DOWN],
      [0.3, 4.6],
      [0.5, 5],
      [0.5, 5.6],
      [0.1, 5.6],
    ]);

  end.moulding(
    [0.05, end.length - 0.05],
    [
      [0.1, 5.5],
      [0.55, 5.64],
      [0.66, 5.9],
      [0.66, 6.05],
      [0.1, 6.3],
    ]
  );

  // The cut-off corner.
  const cut: Mitre = [south, north];
  const middle = 3.4;

  single(corner, middle, 0.6);
  lower(
    corner,
    [0, corner.length],
    [
      { u: around(middle, 0.6), y: [2.4, 5.3] },
      { u: around(middle, 0.6), y: FIRST },
    ],
    cut
  );
  lines(corner, [0, corner.length], cut, false);
  balcony(corner, middle, 25.25);
  balcony(corner, middle, 10);
  b.use(WHITE);

  for (const u of [0.24, 0.72, corner.length - 0.72, corner.length - 0.24])
    corner.block(around(u, 0.16), [10.4, 24.6], 0.1, 0, "upright");

  for (const y of [BELT, FRIEZE]) {
    corner.block([-0.1, 1.75], [y, y + 0.3], 0.3);
    corner.block([5.05, corner.length + 0.1], [y, y + 0.3], 0.3);
  }

  // Post Office Square: three bays, and a narrow part to the west.
  const three: Front = {
    wall: square,
    mitre: [north, 0],
    span: [0, square.length],
    bays: [
      { u: 2.42, three: false },
      { u: 6, three: true },
      { u: 9.6, three: false },
    ],
  };

  upper(three);
  lines(square, three.span, three.mitre);

  lower(
    square,
    three.span,
    three.bays.flatMap(({ u, three: door }): Opening[] => [
      ...(door
        ? [{ u: around(u, 1.12), y: [-0.3, 4.6] } satisfies Opening]
        : [{ u: around(u, 1.17), y: GROUND } satisfies Opening]),
      { u: [u - 1.17, u - 0.07], y: FIRST },
      { u: [u + 0.07, u + 1.17], y: FIRST },
    ]),
    three.mitre
  );

  for (const { u, three: door } of three.bays) {
    if (door) continue;

    flatArch(square, u, 1.17, 0.115);
    b.use(TRIM);
    bar(square, around(u, 1.3), [GROUND[0] - 0.14, GROUND[0]], 0.24, 0);
  }

  doorway(square, glass, 6);
  b.use(DARK);
  square.letters("HUDDART PARKER BUILDING", [6, BELT + 0.03, 0.2], 0.42, {
    weight: 0.16,
    depth: 0.02,
    flat: true,
  });

  single(west, 1.95, 0.58);
  lower(
    west,
    [0, west.length],
    [
      { u: around(1.95, 0.58), y: [2.4, 5.3] },
      { u: around(1.95, 0.58), y: FIRST },
    ],
    [0, 0]
  );
  lines(west, [0, west.length], [0, 0], false);
  balcony(west, 1.92, 25.25);
  balcony(west, 1.92, 9.95);

  // Two flagpoles stand on the roof over the quay.
  b.use(0xc8c8c8);
  b.sides = 6;

  for (const u of [10.4, 24.6]) {
    const foot = quay.at([u, 30.2, -1.6]);

    b.cylinder(foot, [foot[0], 36.4, foot[2]], 0.07);
  }

  return { solid: b.build(), glass: glass.build() };
}

export const huddartParker: Civic = {
  id: "huddartParker",
  name: "Huddart Parker Building",
  osm: 256663665,
  site: [1748847, 5428053.5, 1.6],
  create: build,
};
