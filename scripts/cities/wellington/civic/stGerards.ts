import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { hood } from "./stJohns";
import {
  around,
  buttress,
  cross,
  ledge,
  pane,
  pointed,
  ring,
} from "./stMaryOfTheAngels";
import type { Civic } from "./types";

// St Gerard's on the cliff over Oriental Bay: John Swan's church of 1908 and
// Frederick de Jersey Clere's monastery of 1932, brick with white bands. From
// the harbour, the monastery's gable with its oriels and its four arches, the
// long wing of three storeys between white piers, the church's gable end with
// a white cross, and the open bell turret over it.
//
// The council's 2022 model has the walls and roofs. Everything else is set out
// in metres on its photos of each side, with the shapes from Heritage New
// Zealand's photos and those on Commons from the harbour, by DB Thats-Me
// (2008) and Tom Ackroyd (at night, 2021), whose floodlights these are. The
// church has been closed since 2021, so its own windows are dark. The turret's
// heights are off the harbour photos. How far things stand out is a guess, and
// so is what's behind the arches.

const WHITE = 0xb8b8b8;
const BRICK = 0x545454;
const LIGHTER = 0x686868;
const RENDER = 0x9c9c9c;
const SLATE = 0x565656;
const IRON = 0x565656;
const TIMBER = 0x929292;
const GLASS = 0x3e3e3e;
const VOID = 0x3a3a3a;

/** What the floodlights along the harbour's side do at night. */
const FLOOD = 0x1e1e1e;
const FLOOD_WHITE = 0x3a3a3a;

/** The heights that the photos' rulers are read down from. */
const FRONT = 18.44;
const SOUTH = 14.48;
const EAST = 15.56;
const REAR = 12.6;

const LOW = -4;

/** A wall that's faced over the council's, with holes for its own windows. */
const facing = (
  wall: Elevation,
  span: Span,
  y: Span,
  windows: readonly (readonly [Span, Span])[] = []
) =>
  wall.skin(
    span,
    y,
    0.03,
    windows.map(([[l, r], [foot, top]]) => ({
      u: [l - 0.08, r + 0.08],
      y: [foot - 0.08, top + 0.08],
    }))
  );

/** A window in white stone, toothed into the brick each side. */
function quoined(
  wall: Elevation,
  hole: Opening,
  { glow = 0, wide = 0.2 }: { glow?: number; wide?: number } = {}
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  b.use(WHITE, glow);
  pane(
    wall,
    {
      ...hole,
      u: [l - wide, r + wide],
      y: [sill - wide, top + wide * 1.3],
      rise: (hole.rise ?? 0) + wide,
    },
    0.06
  );

  for (let y = sill; y < top - (hole.rise ?? 0); y += 0.9)
    wall.skin([l - wide - 0.14, r + wide + 0.14], [y, y + 0.42], 0.055, []);
  ledge(
    wall,
    [l - wide, r + wide],
    [sill - wide - 0.06, sill - wide + 0.1],
    0.16
  );
  b.use(GLASS);
  pane(wall, hole, 0.08);
}

/** A gable's white coping, along its slopes from the left. */
function coping(
  wall: Elevation,
  line: readonly Span[],
  { wide = 0.34, v = 0.5, back = -0.35, glow = 0 } = {}
) {
  wall.b.use(WHITE, glow);
  wall.band(line, wide, v, back);
}

/** A statue under a pointed canopy, on a corbel. */
function niche(wall: Elevation, u: number, [low, top]: Span, half: number) {
  const { b } = wall;
  const hole = pointed(u, half * 0.62, [low, top - half * 0.5], half * 0.9);
  b.use(WHITE, FLOOD_WHITE);
  pane(wall, pointed(u, half, [low, top], half * 1.4), 0.08);
  wall.surround(hole, half * 0.3, 0.42, 0.08);
  b.use(VOID, FLOOD);
  pane(wall, hole, 0.1);
  b.use(WHITE, FLOOD_WHITE);

  const at = wall.place(u, 0.3);
  const tall = top - low - half * 1.1;
  b.loft(
    [
      [0, 0.2],
      [0.45, 0.17],
      [0.74, 0.2],
      [0.82, 0.09],
      [0.9, 0.1],
      [1, 0.05],
    ].map(([k, r]) => ring(at, r, low + tall * k, 6)),
    { caps: false }
  );

  const foot = wall.place(u, 0.04);
  b.loft(
    [
      ring(foot, half * 0.95, low, 10),
      ring(foot, half * 0.95, low - 0.18, 10),
      ring(foot, half * 0.62, low - 0.4, 10),
      ring(foot, half * 0.12, low - half * 1.6, 10),
    ],
    {}
  );
}

/** A small gabled cap on a pier, that stands clear of the wall. */
function cap(
  wall: Elevation,
  u: number,
  [low, eave, top]: readonly [number, number, number],
  half: number,
  [back, v]: Span
) {
  wall.block(around(u, half), [low, eave], v, back, "upright");
  wall.face(
    [
      [u - half, low, back],
      [u + half, low, back],
      [u + half, eave, back],
      [u - half, eave, back],
    ],
    [0, 0, -1]
  );
  wall.shape(
    [
      [u - half * 1.25, eave],
      [u + half * 1.25, eave],
      [u, top],
    ],
    v + 0.06,
    back - 0.06
  );
}

/** One of the monastery's oriels, its plan's corners along the wall. */
function oriel(
  wall: Elevation,
  [l, p, q, r]: readonly [number, number, number, number]
) {
  const { b } = wall;
  const out = 0.95;

  const plan = (metres: number, grow: number, deep = out): Vec[] => {
    const y = FRONT - metres;

    return [
      wall.at([l - grow, y, 0]),
      wall.at([p - grow * 0.5, y, deep + grow]),
      wall.at([q + grow * 0.5, y, deep + grow]),
      wall.at([r + grow, y, 0]),
    ];
  };

  b.use(WHITE, FLOOD_WHITE);

  // Its hipped roof, down to the eaves; then the windows' stone and the sill.
  b.loft(
    [
      [
        wall.at([l + 0.7, FRONT - 9, 0]),
        wall.at([p + 0.5, FRONT - 9, 0.2]),
        wall.at([q - 0.5, FRONT - 9, 0.2]),
        wall.at([r - 0.7, FRONT - 9, 0]),
      ],
      plan(9.66, 0.16),
      plan(9.84, 0.16),
      plan(9.86, 0),
      plan(12.7, 0),
      plan(12.72, 0.12),
      plan(12.92, 0.12),
      plan(12.94, 0),
    ],
    { caps: false }
  );
  b.use(BRICK, FLOOD);
  b.loft([plan(12.94, 0), plan(13.36, 0)], { caps: false });
  b.use(WHITE, FLOOD_WHITE);
  b.loft(
    [
      plan(13.36, 0),
      plan(13.38, 0.16),
      plan(13.66, 0.16),
      plan(13.72, 0),
      plan(14.1, -0.15, 0.85),
      plan(14.14, -0.35, 0.95),
      plan(14.6, -1.3, 1.55),
    ],
    {}
  );

  const corners = [
    [l, 0],
    [p, out],
    [q, out],
    [r, 0],
  ].map(([u, v]) => wall.place(u, v));

  // Five lights in front, two to each side.
  for (const [i, count] of [
    [0, 2],
    [1, 5],
    [2, 2],
  ]) {
    const face = new Elevation(b, corners[i], corners[i + 1]);
    const each = (face.length - 0.3) / count;
    b.use(GLASS, 0x202020);

    for (let n = 0; n < count; n++) {
      const u = 0.15 + each * (n + 0.5);
      const light = pointed(u, each / 2 - 0.04, [FRONT - 12.55, FRONT - 10.05]);
      pane(face, light, 0.02);
    }

    b.use(WHITE, FLOOD_WHITE);
    face.skin(
      [0.15, face.length - 0.15],
      around(FRONT - 10.75, 0.05),
      0.03,
      []
    );
  }

  // Corbels under the front.
  for (const u of [p + 0.2, (p + q) / 2, q - 0.2])
    wall.block(
      around(u, 0.13),
      [FRONT - 14.05, FRONT - 13.7],
      1.04,
      0.3,
      "hung"
    );
}

/** The monastery's gable, over the harbour. */
function monastery(b: ModelBuilder) {
  const wall = new Elevation(b, [14.23, -28.2], [5.19, -23.91]);
  const down = (metres: number) => FRONT - metres;
  const middle = 4.99;
  const [l, r]: Span = [-0.83, 10.82];
  const slope = (u: number) => 18.63 - Math.abs(u - middle) * 1.12;

  // The arches open to a walk behind them.
  const arches = [1.05, 3.66, 6.3, 8.91].map((u) =>
    pointed(u, 0.94, [LOW, down(15.1)], 1.08)
  );

  b.use(BRICK, FLOOD);
  wall.skin([l, r], [LOW, 8.68], 0.04, arches, -0.55);
  wall.face(
    [
      [l, 8.68, 0.04],
      [r, 8.68, 0.04],
      [r, slope(r), 0.04],
      [middle, slope(middle), 0.04],
      [l, slope(l), 0.04],
    ],
    [0, 0, 1]
  );
  b.use(0x606060, 0x161616);
  wall.face(
    [
      [l, LOW, -2.7],
      [r, LOW, -2.7],
      [r, 4.4, -2.7],
      [l, 4.4, -2.7],
    ],
    [0, 0, 1]
  );
  b.use(RENDER, 0x101010);
  wall.face(
    [
      [l, 4.3, -2.7],
      [r, 4.3, -2.7],
      [r, 4.3, -0.55],
      [l, 4.3, -0.55],
    ],
    [0, -1, 0]
  );

  for (const arch of arches) hood(wall, arch, 0.04, undefined, LIGHTER);

  // White strips and bands, and the white top with its slots of brick.
  b.use(WHITE, FLOOD_WHITE);

  for (const u of [2.8, 7.2])
    wall.skin([u - 0.22, u + 0.22], [down(8.5), slope(u)], 0.08, []);

  for (const [from, to] of [
    [8.4, 8.9],
    [9.95, 10.25],
    [13.4, 13.75],
  ])
    ledge(wall, [l, r], [down(to), down(from)], 0.09);

  for (const [from, to, foot] of [
    [0, 2.6, 4.95],
    [3, 6.98, 4.05],
    [7.4, 10.1, 4.95],
  ]) {
    const corners: Span[] = [
      [from, down(foot) - 0.38],
      [to, down(foot) - 0.38],
      [to, slope(to)],
      ...(from < middle && to > middle
        ? [[middle, slope(middle)] as const]
        : []),
      [from, slope(from)],
    ];

    wall.face(
      corners.map(([u, y]) => [u, y, 0.075] as const),
      [0, 0, 1]
    );
  }

  b.use(BRICK, FLOOD);

  for (const side of [-1, 1]) {
    for (const [away, foot] of [
      [0.8, 3.9],
      [1.12, 3.9],
      [1.44, 3.9],
      [1.76, 3.9],
      [2.72, 4.85],
      [3.08, 4.85],
      [3.44, 4.85],
      [3.8, 4.85],
    ]) {
      const u = middle + side * away;
      const top = slope(u) - 0.55;

      if (top > down(foot) + 0.2)
        wall.skin(around(u, 0.1), [down(foot), top], 0.095, []);
    }
  }

  coping(
    wall,
    [
      [-0.2, slope(-0.2) - 0.06],
      [middle, slope(middle) - 0.06],
      [10.2, slope(10.2) - 0.06],
    ],
    { glow: FLOOD_WHITE }
  );

  for (const u of [-0.5, 10.5]) {
    b.use(WHITE, FLOOD_WHITE);
    wall.block(around(u, 0.33), [LOW, down(5.5)], 0.42, 0, "upright");
    cap(wall, u, [down(5.5), 14.1, 14.4], 0.33, [-0.3, 0.42]);
  }

  for (const u of [2.8, 7.2]) {
    b.use(WHITE, FLOOD_WHITE);
    cap(
      wall,
      u,
      [slope(u) - 0.3, slope(u) + 1.35, slope(u) + 1.8],
      0.25,
      [-0.2, 0.52]
    );
    b.use(BRICK, FLOOD);
    pane(
      wall,
      pointed(u, 0.11, [slope(u) + 0.45, slope(u) + 1.3], 0.16),
      0.535
    );
  }

  b.use(WHITE, FLOOD_WHITE);
  wall.block(around(middle, 0.3), [18.2, 19.3], 0.56, -0.4);
  b.use(IRON);
  cross(wall, [middle, 0.08], 19.3, 1.35, 0.055);
  niche(wall, middle, [down(3.5), down(1)], 0.55);

  // The great window: three lights, with bars across them.
  const great = pointed(middle, 0.88, [down(8.15), down(4.75)], 1.1);
  hood(wall, great, 0.04, [middle - 1.45, middle + 1.45], LIGHTER);
  b.use(WHITE, FLOOD_WHITE);
  pane(wall, pointed(middle, 0.98, [down(8.25), down(4.62)], 1.2), 0.06);
  b.use(GLASS, 0x262626);

  for (const [u, top] of [
    [-0.58, 5.3],
    [0, 4.8],
    [0.58, 5.3],
  ])
    pane(wall, pointed(middle + u, 0.25, [down(8.1), down(top)], 0.34), 0.08);
  b.use(WHITE, FLOOD_WHITE);

  for (const y of [5.95, 6.7, 7.45])
    wall.skin(around(middle, 0.88), around(down(y), 0.03), 0.09, []);

  for (const u of [0.98, 8.98]) {
    const light = pointed(u, 0.22, [down(8.1), down(6.35)], 0.3);
    hood(wall, light, 0.04, [u - 0.62, u + 0.62], LIGHTER);
    b.use(WHITE, FLOOD_WHITE);
    pane(wall, pointed(u, 0.28, [down(8.2), down(6.25)], 0.36), 0.06);
    b.use(GLASS, 0x202020);
    pane(wall, light, 0.08);
  }

  oriel(wall, [0.35, 1.15, 3.3, 4.3]);
  oriel(wall, [5.65, 6.65, 8.8, 9.65]);
}

/** The long wing: windows over an arcade, between white piers. */
function wing(b: ModelBuilder) {
  const wall = new Elevation(b, [16.41, -23.58], [7.32, -19.4]);
  const down = (metres: number) => FRONT - metres;
  const [l, r]: Span = [10.82, 31.2];
  const piers = [13.9, 17.3, 20.8, 24.2, 27.7, 30.95];

  const arches = [12.45, 15.6, 19.05, 22.5, 25.95, 29.35].map((u, i) =>
    pointed(u, i ? 1.28 : 1.05, [LOW, down(14.3)], i ? 1.45 : 1.25)
  );

  b.use(BRICK, FLOOD);
  wall.skin([l, r], [LOW, down(13.4)], 0.3, arches, 0.02);
  wall.skin([l, r], [down(12.6), down(9.3)], 0.03, []);
  wall.skin([l, r], [down(13.05), down(12.6)], 0.03, []);
  wall.skin([l, r], [down(8.95), down(8.5)], 0.03, []);
  // Round the top floor's windows, which are the city's own.
  facing(
    wall,
    [l, r],
    [down(8.2), down(6.4)],
    [
      [11.7, 13.4],
      [14.3, 16.8],
      [17.75, 20.2],
      [21.2, 23.7],
      [24.6, 27.1],
      [28.05, 30.5],
    ].map(([from, to]) => [
      [from, to],
      [down(8.1), down(6.85)],
    ])
  );
  b.use(VOID, 0x181818);
  wall.skin([l, r], [LOW, down(14.2)], 0.02, []);

  for (const arch of arches) hood(wall, arch, 0.3, undefined, LIGHTER);
  // The lights at its foot shine up under the cornice.
  b.use(WHITE, 0x787878);
  ledge(wall, [l, r], [down(6.4), down(6)], 0.48);
  b.use(WHITE, FLOOD_WHITE);

  for (const [from, to, v] of [
    [8.2, 8.5, 0.16],
    [8.95, 9.3, 0.16],
    [12.25, 12.6, 0.18],
    [13.05, 13.45, 0.34],
  ])
    ledge(wall, [l, r], [down(to), down(from)], v);

  // Pairs of round-headed windows on the middle floor.
  for (const u of [
    12.75, 14.9, 16.25, 18.35, 19.72, 21.65, 23.1, 25.2, 26.62, 28.62, 30.02,
  ]) {
    const hole = pointed(u, 0.56, [down(12.2), down(9.95)], 0.68);
    hood(wall, hole, 0.03, undefined, LIGHTER);
    b.use(WHITE, FLOOD_WHITE);
    pane(wall, hole, 0.06);
    b.use(GLASS, 0x202020);

    for (const side of [-1, 1]) {
      wall.skin(
        around(u + side * 0.25, 0.2),
        [down(12.12), down(11.2)],
        0.08,
        []
      );
      wall.skin(
        around(u + side * 0.25, 0.2),
        [down(11.1), down(10.45)],
        0.08,
        []
      );
    }
  }

  b.use(WHITE, FLOOD_WHITE);

  for (const u of piers) {
    wall.block(around(u, 0.24), [LOW, down(6)], 0.52, 0, "upright");
    cap(wall, u, [down(6.4), down(5.05), down(4.55)], 0.25, [-0.35, 0.3]);
  }

  cap(wall, 11.6, [down(6.4), down(5.05), down(4.55)], 0.25, [-0.35, 0.3]);
}

/** The church's end to the harbour, with its cross; and the sacristy's. */
function churchEnd(b: ModelBuilder) {
  const wall = new Elevation(b, [16.6, -23.17], [7.57, -18.86]);
  const down = (metres: number) => FRONT - metres;
  const middle = 36.8;
  const [l, r]: Span = [31.27, 41.77];

  b.use(BRICK, 0x121212);
  facing(wall, [l, r], [down(14.3), 11.3]);
  wall.face(
    [
      [l, 11.3, 0.03],
      [r, 11.3, 0.03],
      [middle, 18.85, 0.03],
    ],
    [0, 0, 1]
  );
  b.use(RENDER);
  facing(
    wall,
    [l, r],
    [LOW, down(14.3)],
    [
      [
        [34.1, 35.3],
        [down(17.1), down(15.8)],
      ],
      [
        [37.9, 39],
        [down(17.1), down(15.8)],
      ],
      [
        [36.2, 37],
        [down(19.4), down(18.6)],
      ],
    ]
  );
  coping(wall, [
    [l - 0.1, 11.15],
    [middle, 18.7],
    [r + 0.1, 11.15],
  ]);

  b.use(WHITE);
  ledge(wall, [33.1, 40.5], [down(5.05), down(4.88)], 0.1);
  ledge(wall, [l, r], [down(11.85), down(11.5)], 0.14);
  ledge(wall, [l, r], [down(14.55), down(14.15)], 0.18);
  b.use(WHITE, 0x202020);
  wall.block([36.25, 36.95], [down(11.05), down(7.1)], 0.1);
  wall.block([35.3, 37.9], [down(8.25), down(7.5)], 0.1);
  niche(wall, 36.6, [down(4.9), down(1.95)], 0.78);

  for (const u of [31.65, 41.4]) {
    b.use(WHITE);
    buttress(
      wall,
      around(u, 0.32),
      LOW,
      [
        [down(13.9), 0.75],
        [down(7.2), 0.5],
      ],
      0
    );
    cap(wall, u, [down(7.6), down(6.7), down(6.2)], 0.34, [-0.3, 0.5]);
  }

  // The sacristy.
  const front = new Elevation(b, [17.38, -21.52], [8.38, -17.15]);
  const side = new Elevation(b, [-29.19, -7.48], [-24.83, 1.52]);

  for (const [low, [from, to], windows, openings] of [
    [
      front,
      [41.8, 48.04],
      [42.95, 45.75],
      [
        [
          [43.8, 45],
          [down(17), down(15.5)],
        ],
        [
          [44, 44.9],
          [down(20.5), down(18.7)],
        ],
      ],
    ],
    [
      side,
      [7.7, 13.48],
      [9.62, 11.58],
      [
        [
          [9.9, 11.1],
          [SOUTH - 13.1, SOUTH - 11.4],
        ],
      ],
    ],
  ] as const) {
    // The ground floor's rendered, up to a string at 4.5 m.
    b.use(RENDER);
    facing(low, [from, to], [LOW, 4.5], openings);
    b.use(WHITE);
    low.skin([from, to], [8.5, 9.76], 0.1, []);
    ledge(low, [from - 0.1, to + 0.1], [9.6, 9.86], 0.24);
    ledge(low, [from - 0.1, to + 0.1], [8.42, 8.62], 0.2);
    ledge(low, [from - 0.05, to + 0.05], [4.4, 4.7], 0.16);
    b.use(0x949494);
    low.row([from + 0.2, to - 0.2], [8.86, 9.36], 0.115, 0.48, 0.2);

    for (const u of windows) quoined(low, pointed(u, 0.3, [5.9, 8.05], 0.42));
  }
}

/** The church's long side to the south-west, and its chapels. */
function churchSide(b: ModelBuilder) {
  const wall = new Elevation(b, [-23.5, -10.2], [-19.19, -1.18]);
  const down = (metres: number) => SOUTH - metres;

  b.use(RENDER);
  facing(wall, [5.62, 7.67], [LOW, 4.6]);
  facing(wall, [18.57, 27], [LOW, 4.6]);
  b.use(WHITE);
  ledge(wall, [5.62, 7.67], [4.45, 4.75], 0.16);
  ledge(wall, [18.57, 27], [4.45, 4.75], 0.16);
  quoined(wall, pointed(6.6, 0.3, [down(6.45), down(3.85)], 0.45));

  for (const u of [8.9, 11.4]) {
    b.use(WHITE);
    wall.disc(u, down(3.6), 0.52, 0.05, { sides: 12 });
    b.use(GLASS);
    wall.disc(u, down(3.6), 0.33, 0.07, { sides: 8 });
  }

  for (const u of [19.65, 22.4, 25.25])
    quoined(wall, pointed(u, 0.36, [down(7.75), down(3.95)], 0.52));

  for (const u of [20.95, 23.8]) {
    b.use(BRICK);
    buttress(
      wall,
      around(u, 0.27),
      LOW,
      [
        [down(6.7), 0.8],
        [down(4.4), 0.5],
      ],
      0
    );
    b.use(WHITE);

    for (const [y, v] of [
      [6.75, 0.83],
      [4.45, 0.53],
    ])
      wall.moulding(
        around(u, 0.3),
        [
          [v, down(y) - 0.42],
          [v, down(y) - 0.3],
          [v - 0.34, down(y) + 0.08],
        ],
        false
      );
  }

  // The chapel, with three lancets under its gable.
  const chapel = new Elevation(b, [-28.06, -8.02], [-23.7, 0.98]);
  b.use(RENDER);
  facing(chapel, [13.48, 18.57], [LOW, 4.6]);
  coping(
    chapel,
    [
      [13.25, 10.25],
      [15.97, 13.35],
      [18.8, 10.25],
    ],
    { wide: 0.28, v: 0.26, back: -0.5 }
  );
  b.use(WHITE);
  ledge(chapel, [13.48, 18.57], [4.45, 4.75], 0.16);
  ledge(chapel, [14.2, 17.8], [down(8.45), down(8.25)], 0.16);

  for (const [u, half, top] of [
    [14.82, 0.32, 5.55],
    [15.98, 0.42, 4.3],
    [17.14, 0.32, 5.55],
  ]) {
    b.use(WHITE);
    pane(
      chapel,
      pointed(u, half + 0.26, [down(8.3), down(top - 0.3)], half * 1.4 + 0.26),
      0.06
    );
    b.use(GLASS);
    pane(chapel, pointed(u, half, [down(8.1), down(top)], half * 1.4), 0.08);
  }

  for (const u of [13.72, 18.32]) {
    b.use(WHITE);
    buttress(
      chapel,
      around(u, 0.27),
      LOW,
      [
        [down(8.8), 0.62],
        [down(5.2), 0.4],
      ],
      0
    );
  }

  finial(chapel, [15.97, -0.12], [13.6, 15.3]);

  // The far gable, its window of two lights.
  const far = new Elevation(b, [-25.88, -9.06], [-21.5, -0.07]);
  b.use(RENDER);
  facing(far, [27.01, 30.17], [LOW, 5.6]);
  coping(
    far,
    [
      [26.85, 9.05],
      [28.6, 11.1],
      [30.35, 9.05],
    ],
    { wide: 0.24, v: 0.24, back: -0.4 }
  );
  const window = pointed(28.6, 0.68, [down(8.15), down(5.65)], 0.95);
  quoined(far, window);
  b.use(WHITE);
  ledge(far, [27.01, 30.17], [5.5, 5.75], 0.14);
  far.skin(around(28.6, 0.05), [down(8.15), down(6.4)], 0.09, []);
  far.shape(
    [
      [28.05, down(6.55)],
      [28.6, down(6.95)],
      [29.15, down(6.55)],
      [28.6, down(5.75)],
    ],
    0.09,
    0.08
  );
  b.use(GLASS);
  far.disc(28.6, down(6.35), 0.2, 0.1, { sides: 6 });

  for (const u of [27.22, 29.96]) {
    b.use(WHITE);
    buttress(far, around(u, 0.22), LOW, [[down(5.6), 0.35]], 0);
  }
}

/** A stone finial on a gable: a stalk, and a knop with four leaves. */
function finial(wall: Elevation, [u, v]: Span, [low, high]: Span) {
  const { b } = wall;
  const tall = high - low;
  b.use(WHITE);
  wall.block(
    around(u, 0.24),
    [low - 0.5, low + tall * 0.24],
    v + 0.24,
    v - 0.24
  );

  const at = wall.place(u, v);
  b.loft(
    [
      ring(at, 0.17, low + tall * 0.24, 6),
      ring(at, 0.09, low + tall * 0.55, 6),
      ring(at, 0.26, low + tall * 0.7, 6),
      ring(at, 0.1, low + tall * 0.8, 6),
      ring(at, 0.15, low + tall * 0.9, 6),
      ring(at, 0.02, high, 6),
    ],
    { caps: false }
  );
}

/** The ends that face the hill: the church's great window, and the other's. */
function hillEnds(b: ModelBuilder) {
  const church = new Elevation(b, [-16.15, 19.8], [-7.12, 15.49]);
  const down = (metres: number) => EAST - metres;
  const [l, r]: Span = [6.31, 16.27];

  coping(church, [
    [l - 0.1, 11.2],
    [11.29, 18.65],
    [r + 0.1, 11.2],
  ]);
  finial(church, [11.29, 0.08], [18.95, 20.7]);

  for (const [u, half, top] of [
    [9.93, 0.38, 3.75],
    [11.4, 0.52, 2.35],
    [12.87, 0.38, 3.75],
  ]) {
    b.use(WHITE);
    pane(
      church,
      pointed(
        u,
        half + 0.36,
        [down(8.75), down(top - 0.42)],
        half * 1.4 + 0.36
      ),
      0.06
    );
    b.use(GLASS);
    pane(church, pointed(u, half, [down(8.5), down(top)], half * 1.4), 0.08);
  }

  b.use(WHITE);

  for (const y of [4.6, 5.8, 7])
    for (const u of [9.05, 13.75])
      church.skin(around(u, 0.18), around(down(y), 0.25), 0.055, []);
  ledge(church, [l, r], [down(8.9), down(8.65)], 0.16);
  ledge(church, [l, r], [down(11.15), down(10.85)], 0.16);
  church.skin(around(11.45, 0.6), [down(10.4), down(9.15)], 0.06, []);

  for (const u of [l + 0.3, r - 0.3]) {
    buttress(
      church,
      around(u, 0.3),
      LOW,
      [
        [down(8.8), 0.6],
        [down(4.4), 0.35],
      ],
      0
    );
  }

  // The monastery's other gable, boarded at its top.
  const end = new Elevation(b, [-16.54, 18.98], [-7.49, 14.71]);
  const slope = (u: number) => 18.75 - Math.abs(u - 43.02) * 1.1;
  b.use(WHITE);

  for (const u of [40.2, 46.1])
    end.block(around(u, 0.26), [LOW, slope(u)], 0.12, 0, "upright");
  ledge(end, [37.2, 48.85], [down(6.7), down(6.25)], 0.1);
  ledge(end, [37.2, 48.85], [down(10.75), down(10.35)], 0.1);
  coping(end, [
    [37.1, slope(37.1)],
    [43.02, slope(43.02)],
    [48.95, slope(48.95)],
  ]);
  b.use(0x8c8c8c);
  end.shape(
    [
      [40.46, 15.7],
      [45.84, 15.7],
      [43.02, 18.7],
    ],
    0.08
  );
  b.use(BRICK);

  for (let i = -5; i <= 5; i++) {
    const u = 43.08 + i * 0.42;
    end.skin(around(u, 0.05), [15.75, slope(u) - 0.1], 0.1, []);
  }

  for (const u of [42.4, 43, 43.6]) {
    b.use(WHITE);
    end.skin(around(u, 0.24), [13.75, 15.05], 0.04, []);
    b.use(VOID);
    end.skin(around(u, 0.17), [13.85, 14.95], 0.055, []);
  }
}

/** The monastery's far side: two floors of windows over an open walk. */
function rear(b: ModelBuilder) {
  const wall = new Elevation(b, [27.72, -1.7], [23.43, -10.74]);
  const down = (metres: number) => REAR - metres;
  const [l, r]: Span = [0.21, 29.73];
  const piers = [0.45, 4.7, 8.9, 13.02, 17.2, 21.4, 25.55, 29.5];
  const bays = piers.slice(1).map((u, i) => (u + piers[i]) / 2);
  const arches = bays.map((u) => pointed(u, 1.2, [LOW, down(8.35)], 1.25));

  b.use(BRICK);
  wall.skin([l, r], [LOW, down(7.4)], 0.25, arches, 0.02);
  b.use(VOID, 0x101010);
  wall.skin([l, r], [LOW, down(8.2)], 0.02, []);

  for (const arch of arches) {
    b.use(LIGHTER);
    wall.band(head(arch), 0.2, 0.32, 0.25, false);
  }

  b.use(VOID, 0x161616);

  for (const u of bays)
    for (const side of [-1, 1])
      wall.skin(around(u + side * 0.62, 0.4), [down(7.1), down(4.6)], 0.04, []);
  b.use(WHITE);

  for (const [from, to, v] of [
    [0.3, 0.6, 0.46],
    [3.5, 4.1, 0.2],
    [7.15, 7.7, 0.3],
  ])
    ledge(wall, [l, r], [down(to), down(from)], v);

  for (const u of piers)
    wall.block(around(u, 0.24), [LOW, down(0.3)], 0.48, 0, "upright");
}

/** The bell turret over the church's end: slate, eight posts and a spire. */
function turret(b: ModelBuilder) {
  const at: Place = [-15.77, -6.2];
  // Its flats are square to the church's end.
  const turn = Math.atan2(-0.9046, -0.4262);

  const round = (rows: readonly Span[], caps = false) =>
    b.loft(
      rows.map(([radius, y]) => ring(at, radius, y, 8, turn)),
      { caps }
    );

  b.use(SLATE);
  round([
    [1.4, 16.4],
    [1.38, 17.8],
    [1.2, 18.95],
  ]);
  b.use(TIMBER);
  round(
    [
      [1.2, 18.95],
      [1.32, 19],
      [1.32, 19.14],
      [1.14, 19.16],
    ],
    true
  );

  const corners = ring(at, 1.1, 0, 8, turn);

  corners.forEach(([x, , z], i) => {
    const [p, , q] = corners[(i + 1) % 8];
    b.use(TIMBER);
    b.loft([ring([x, z], 0.1, 19.1, 4), ring([x, z], 0.1, 20.95, 4)], {
      caps: false,
    });

    // The arch between it and the next, seen from outside and in.
    const face = new Elevation(b, [p, q], [x, z]);
    const wide = face.length;

    for (const v of [0.03, -0.03])
      for (const [from, to] of [
        [0, wide / 2],
        [wide, wide / 2],
      ])
        face.face(
          [
            [from, 20.1, v],
            [from, 20.95, v],
            [to, 20.95, v],
            [to, 20.75, v],
            [(from + to) / 2, 20.6, v],
          ],
          [0, 0, v]
        );
  });

  b.use(0x7c7c7c);
  round(
    [
      [1.06, 20.8],
      [1.2, 20.92],
      [1.48, 21.02],
      [1.52, 21.14],
    ],
    true
  );
  b.use(SLATE);
  round([
    [1.52, 21.14],
    [1.08, 21.75],
    [0.72, 22.7],
    [0.38, 23.8],
    [0.13, 24.55],
    [0.05, 24.8],
  ]);

  const line = new Elevation(b, [-14.87, -6.62], [-16.67, -5.78]);
  b.use(IRON);
  cross(line, [line.length / 2, 0], 24.7, 1.3, 0.045);
}

export const stGerards: Civic = {
  id: "stGerards",
  name: "Saint Gerard's Monastery",
  osm: 288582434,
  site: [1749951.2, 5427300.7, 52.2],
  // The council's oriels are solid down to the ground, and so's its turret.
  gone: [
    {
      outline: [
        [14.23, -28.2],
        [13.14, -28.7],
        [10.77, -27.6],
        [10.02, -26.2],
      ],
      high: 8.7,
    },
    {
      outline: [
        [9.43, -25.93],
        [7.9, -26.46],
        [5.92, -25.5],
        [5.42, -24.02],
      ],
      high: 8.7,
    },
    {
      outline: [
        [-13.75, -6.2],
        [-14.35, -7.62],
        [-15.77, -8.22],
        [-17.19, -7.62],
        [-17.79, -6.2],
        [-17.19, -4.78],
        [-15.77, -4.18],
        [-14.35, -4.78],
      ],
      high: 24,
    },
  ],
  create: () => {
    const b = new ModelBuilder();

    monastery(b);
    wing(b);
    churchEnd(b);
    churchSide(b);
    hillEnds(b);
    rear(b);
    turret(b);

    return { solid: b.build() };
  },
};
