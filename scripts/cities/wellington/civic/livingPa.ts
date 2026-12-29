import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { fill } from "./glass";
import { name, outside } from "./livingPaFrames";
import {
  at,
  BATTENS,
  block,
  boards,
  CUT,
  DARK,
  DARK_TIMBER,
  EAST,
  GROUND_HEAD,
  louvre,
  LOWER,
  NORTH,
  outline,
  PANEL,
  panes,
  room,
  side,
  SOUTH,
  TIMBER,
  TOP,
  UPPER,
} from "./livingPaPlan";
import { roof } from "./livingPaRoof";
import { patch } from "./officeFronts";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Living Pā on Kelburn Parade, which opened in December 2024 as Ngā
// Mokopuna: Victoria University's marae, and the first building it made to
// the Living Building Challenge (Tennent Brown Architects).
//
// It's newer than the council's survey, so it's all modelled: off the
// architects' floor plans and their two long elevations, laid on the aerial
// photo and lidar of 2025, and photos by Andy Spain and Jason Mann (2024). The
// roof is in livingPaRoof.ts, and what stands round it in livingPaFrames.ts.
//
// Guessed: the south end's windows, which only a drawing shows, the north side
// under its porch, the heights of the ramp and terraces, and the rooms. The
// frames' wires are left out, and the carving on the gateway and the meeting
// house is only its outline.

const FOOT = -4.6;
const RED = 0x808080;
const GLASS: Look = { tone: 0.035, day: 0.6, night: 0.1, mesh: 0 };

/** The red box, along its front: its outside, and its window. */
const BOX: Span = [-0.3, 7.2];
const BOX_UP: Span = [3.25, 8.6];
const BOX_OUT = 2.5;
const BOX_WINDOW: Opening = { u: [0.85, 6.65], y: [4.15, 8.05] };

const holes = (spans: readonly Span[], y: Span): Opening[] =>
  spans.map((u) => ({ u, y }));

/** What's left of a span between `solid` parts of it. */
function clear([from, to]: Span, solid: readonly Span[]): Span[] {
  const spans: Span[] = [];
  let start = from;

  for (const [l, r] of solid) {
    if (l > start + 0.05) spans.push([start, l]);
    start = r;
  }

  if (to > start + 0.05) spans.push([start, to]);

  return spans;
}

/** One floor's windows from end to end of a side: panes, louvres and panels. */
function ribbon(
  b: ModelBuilder,
  glass: PaneBuilder,
  wall: Elevation,
  span: Span,
  y: Span,
  {
    louvres,
    panels = [],
    seed,
  }: { louvres: readonly Span[]; panels?: readonly Span[]; seed: number }
) {
  for (const u of louvres) louvre(wall, u, y);

  for (const u of panels) {
    b.use(PANEL);
    patch(wall, u, y, -0.04);
  }

  const solid = [...louvres, ...panels].toSorted((p, q) => p[0] - q[0]);

  fill(
    b,
    glass,
    room(wall, panes(clear(span, solid), y, 1.45), y[0] - 0.8, y[1] + 1, 5.5),
    { open: [true, true], lit: 0.75, seed, look: GLASS }
  );
}

function east(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, [SOUTH, EAST], [NORTH[0][0], EAST]);
  const along = ([l, r]: Span): Span => [l - SOUTH, r - SOUTH];
  const end = wall.length;

  const small = [
    [-19.34, -18.15],
    [-16.66, -15.5],
    [-11.26, -10.07],
    [-5.46, -4.08],
    [-2.46, -1.2],
  ].map(([l, r]) => along([l, r]));

  const blank = [
    [-14.05, -12.8],
    [-8.54, -7],
  ].map(([l, r]) => along([l, r]));

  const from = 0.4 - SOUTH;
  const entry = along([-3.7, 7.3]);
  const cafe = along([7.75, 18.6]);
  const foyer = along([21.1, 33]);

  b.use(TIMBER);
  wall.skin(
    [0, from],
    [FOOT, TOP],
    0,
    [
      ...holes([...small, ...blank], UPPER),
      ...holes([...small, ...blank], LOWER),
      { u: [entry[0], from], y: [0.1, GROUND_HEAD] },
    ],
    -0.14
  );
  wall.skin([from, end], [UPPER[1], TOP], 0, []);
  wall.skin([from, end], [LOWER[1], UPPER[0]], 0, []);
  boards(wall, [from, end], [UPPER[1], TOP], 0);
  boards(wall, [from, end], [LOWER[1], UPPER[0]], 0);

  for (const y of [
    [LOWER[1], UPPER[0]],
    [UPPER[1], TOP],
    [GROUND_HEAD, LOWER[0]],
  ] satisfies Span[])
    boards(wall, [0, from], y, 0);
  boards(wall, [0, entry[0]], [FOOT, GROUND_HEAD], 0);

  // Columns of battens, woven in and out of the bands.
  for (const [l, r, low, high] of [
    [-20.5, -19.4, 3.6, TOP],
    [-18.1, -16.7, 4.7, UPPER[1]],
    [-15.45, -14.1, 3.1, TOP],
    [-12.75, -11.3, 4.7, UPPER[1]],
    [-10, -8.6, 3.1, TOP],
  ]) {
    const [u, w] = along([l, r]);
    b.use(BATTENS);
    wall.block([u, w], [low, high], 0.07);
    b.use(0x4e4e4e);
    wall.row([u + 0.06, w - 0.06], [low, high], 0.08, 0.24, 0.09);
  }

  b.use(PANEL);

  for (const u of blank)
    for (const y of [LOWER, UPPER]) patch(wall, u, y, -0.05);

  small.forEach((u, i) => {
    for (const y of [LOWER, UPPER])
      wall.glaze(
        glass,
        { u, y },
        { v: -0.06, across: 2, seed: i * 5 + y[0], look: GLASS }
      );
  });

  const floor: Span = [from, end];
  ribbon(b, glass, wall, floor, UPPER, {
    louvres: [
      along([0.4, 1.9]),
      along([6.4, 7.75]),
      along([10.6, 12]),
      along([14.75, 16.1]),
      along([27.7, 29.3]),
      along([33, 34.3]),
    ],
    panels: [along([18.6, 21.1])],
    seed: 11,
  });
  ribbon(b, glass, wall, [along([7.2, 0])[0], end - 0.02], LOWER, {
    louvres: [along([8.8, 9.9]), along([14.9, 16.7]), along([27.7, 29.3])],
    panels: [along([18.6, 21.1]), along([34.4, 36])],
    seed: 23,
  });

  // Under the first floor it's all dark glass, but for a pier.
  b.use(DARK);
  wall.skin([from, end], [GROUND_HEAD, LOWER[0]], 0, []);
  wall.skin(
    [from, foyer[1] + 0.7],
    [FOOT, GROUND_HEAD],
    0,
    [
      { u: [from, entry[1]], y: [0.1, GROUND_HEAD] },
      { u: cafe, y: [0.02, GROUND_HEAD] },
      { u: foyer, y: [-1.95, GROUND_HEAD] },
    ],
    -0.14
  );
  b.use(PANEL);
  patch(wall, along([18.75, 20.95]), [FOOT, GROUND_HEAD], 0.02);

  for (const [u, low, seed, lit] of [
    [entry, 0.1, 31, 1],
    [cafe, 0.02, 37, 1],
    [foyer, -1.95, 41, 1],
  ] as const)
    fill(
      b,
      glass,
      room(wall, panes([u], [low, GROUND_HEAD - 0.02], 1.5), low, 4, 7),
      { lit, seed, look: GLASS }
    );
  // The frames across the tall glass.
  b.use(DARK);

  for (const [u, y] of [
    [foyer, 0.75],
    [foyer, 2.55],
    [cafe, 2.5],
  ] as const)
    wall.block(u, [y, y + 0.09], 0.04, -0.05);
}

/** Its corner over the door, cut in under the floors above. */
function entrance(b: ModelBuilder, glass: PaneBuilder) {
  const [from, back] = [33.7, 11.6];
  const floor = -2;
  const inner = side(b, [from, EAST], [from, back]);
  const doors = side(b, [from, back], [36.33, back]);
  b.use(0x9a9a9a, 0x3a3a3a);
  sheet(
    b,
    [
      at(from, back, GROUND_HEAD),
      at(36.33, back, GROUND_HEAD),
      at(NORTH[0][0], EAST, GROUND_HEAD),
      at(from, EAST, GROUND_HEAD),
    ],
    false
  );
  b.use(0x747474);
  sheet(b, [
    at(from, back, floor + 0.01),
    at(36.33, back, floor + 0.01),
    at(NORTH[0][0], EAST, floor + 0.01),
    at(from, EAST, floor + 0.01),
  ]);

  // Lamps in the soffit.
  b.use(0x808080, 0xffffff);

  for (const u of [34.5, 35.4])
    for (const v of [12.6, 14])
      block(b, [u - 0.09, u + 0.09], [v - 0.09, v + 0.09], [3.13, 3.19]);

  for (const wall of [inner, doors]) {
    b.use(DARK);
    wall.skin(
      [0, wall.length],
      [floor, GROUND_HEAD],
      0,
      [{ u: [0.12, wall.length - 0.12], y: [floor + 0.05, 2.9] }],
      -0.1
    );
    fill(
      b,
      glass,
      room(
        wall,
        panes([[0.12, wall.length - 0.12]], [floor + 0.05, 2.9], 1.2),
        floor,
        3.4,
        2.2
      ),
      { lit: 1, seed: 53, look: GLASS }
    );
  }
}

function north(b: ModelBuilder, glass: PaneBuilder) {
  const long = side(b, NORTH[0], NORTH[1]);
  const short = side(b, NORTH[1], NORTH[2]);
  const recess = 3.45;

  const high: Span[] = [
    [0.05, 3.6],
    [4.2, 6.6],
    [6.9, 9.3],
  ];

  const low: Span = [7, 10.4];
  b.use(TIMBER);
  long.skin([0, recess], [GROUND_HEAD, TOP], 0, holes([high[0]], UPPER), -0.14);
  long.skin(
    [recess, long.length],
    [FOOT, TOP],
    0,
    [
      { u: [recess, high[0][1]], y: UPPER },
      ...holes(high.slice(1), UPPER),
      { u: low, y: LOWER },
    ],
    -0.14
  );
  boards(long, [0, long.length], [LOWER[1], UPPER[0]], 0);
  boards(long, [0, long.length], [UPPER[1], TOP], 0);
  b.use(PANEL);

  for (const u of high.slice(1)) patch(long, u, UPPER, -0.05);
  patch(long, low, LOWER, -0.05);
  long.glaze(
    glass,
    { u: high[0], y: UPPER },
    { v: -0.06, across: 3, lit: 1, seed: 3, look: GLASS }
  );

  // Rough battens wrap round over the door.
  b.use(BATTENS);
  long.block([0.02, 3.5], [GROUND_HEAD, LOWER[1] - 0.25], 0.07);
  b.use(0x484848);
  long.row([0.1, 3.45], [GROUND_HEAD, LOWER[1] - 0.25], 0.08, 0.26, 0.1);

  // Its own post, with the building's name on the street's side.
  b.use(DARK);
  block(b, [33.05, 33.75], [14.3, EAST + 0.04], [FOOT, GROUND_HEAD]);
  name(side(b, [33, EAST + 0.05], [33.8, EAST + 0.05]), 0.52, -0.9);

  b.use(TIMBER);
  short.skin(
    [0, short.length],
    [FOOT, TOP],
    0,
    [
      { u: [2.3, short.length - 0.05], y: UPPER },
      { u: [2.3, short.length - 0.05], y: LOWER },
    ],
    -0.14
  );
  boards(short, [0, short.length], [LOWER[1], UPPER[0]], 0);
  boards(short, [0, short.length], [UPPER[1], TOP], 0);

  for (const y of [LOWER, UPPER])
    short.glaze(
      glass,
      { u: [2.3, short.length - 0.05], y },
      { v: -0.06, across: 1, lit: 1, seed: y[0], look: GLASS }
    );
}

function west(b: ModelBuilder, glass: PaneBuilder) {
  const wall = side(b, NORTH[2], CUT[0]);

  const along = (l: number, r: number): Span => [
    NORTH[2][0] - l,
    NORTH[2][0] - r,
  ];

  /** Off the elevation, whose pixels are 26 to the metre. */
  const drawn = (spans: readonly Span[]) =>
    spans.map(([l, r]): Span => [(l - 172) / 26, (r - 172) / 26]);

  const end = wall.length;
  const span: Span = [0.05, end - 0.7];
  b.use(TIMBER);
  wall.skin([0, end], [UPPER[1], TOP], 0, []);
  wall.skin([0, end], [LOWER[1], UPPER[0]], 0, []);

  for (const y of [LOWER, UPPER]) wall.skin([span[1], end], y, 0, []);
  boards(wall, [0, end], [UPPER[1], TOP], 0);
  boards(wall, [0, end], [LOWER[1], UPPER[0]], 0);

  ribbon(b, glass, wall, span, UPPER, {
    louvres: drawn([
      [245, 275],
      [347, 383],
      [462, 497],
      [570, 605],
      [643, 687],
      [795, 830],
      [840, 872],
      [948, 985],
      [1130, 1167],
      [1240, 1275],
      [1355, 1390],
    ]),
    seed: 61,
  });
  ribbon(b, glass, wall, span, LOWER, {
    louvres: drawn([
      [347, 383],
      [462, 497],
      [570, 605],
      [687, 720],
      [795, 830],
      [990, 1030],
      [1205, 1245],
      [1320, 1357],
    ]),
    seed: 67,
  });

  const hall = [along(32.75, 20.3), along(19.8, 7.3)];
  const window = along(5.4, 3.6);
  const door = along(0.6, -1.2);
  b.use(DARK_TIMBER);
  wall.skin(
    [0, end],
    [-3, LOWER[0]],
    0,
    [
      ...holes(hall, [0.02, 2.9]),
      { u: window, y: [0.7, 2.9] },
      { u: door, y: [0.02, 2.9] },
    ],
    -0.14
  );

  hall.forEach((u, i) =>
    fill(b, glass, room(wall, panes([u], [0.02, 2.9], 2.05), 0, 4, 8), {
      open: [i > 0, i < 1],
      lit: 1,
      seed: 71 + i,
      look: GLASS,
    })
  );
  b.use(DARK);

  for (const u of hall) wall.block(u, [2.3, 2.38], 0.03, -0.05);

  for (const [u, low] of [
    [window, 0.7],
    [door, 0.02],
  ] as const)
    wall.glaze(
      glass,
      { u, y: [low, 2.9] },
      { v: -0.06, lit: 1, seed: low, look: GLASS }
    );
}

/** The south end, and the side that's cut off for the road behind. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const cut = side(b, CUT[0], CUT[1]);

  const tall: Span[] = [
    [1.6, 3.3],
    [5.05, 8],
    [9.55, 12.2],
  ];

  const up: Span = [3.9, UPPER[1]];
  b.use(TIMBER);
  cut.skin([0, cut.length], [FOOT, TOP], 0, holes(tall, up), -0.14);
  boards(cut, [0, cut.length], [UPPER[1], TOP], 0);
  boards(cut, [0, cut.length], [FOOT, up[0]], 0);

  tall.forEach((u, i) => {
    cut.glaze(
      glass,
      { u, y: up },
      { v: -0.06, across: i ? 3 : 2, seed: i + 80, look: GLASS }
    );
    b.use(BATTENS);
    cut.block([u[0], u[1]], [LOWER[1] + 0.2, UPPER[0] - 0.2], 0.03, -0.1);
  });

  const end = side(b, CUT[1], [SOUTH, EAST]);

  const windows: Opening[] = [
    { u: [1.5, 2.7], y: UPPER },
    { u: [4.9, 6.1], y: UPPER },
    { u: [4.9, 6.1], y: LOWER },
  ];

  b.use(TIMBER);
  end.skin([0, end.length], [FOOT, TOP], 0, windows, -0.14);
  boards(end, [0, end.length], [LOWER[1], UPPER[0]], 0);
  boards(end, [0, end.length], [FOOT, LOWER[0]], 0);
  windows.forEach((hole, i) =>
    end.glaze(glass, hole, { v: -0.06, seed: i + 90, look: GLASS })
  );

  for (const u of [
    [0, 1.3],
    [2.9, 4.7],
    [6.3, 7.3],
  ] satisfies Span[]) {
    b.use(BATTENS);
    end.block(u, [2.6, TOP], 0.07);
    b.use(0x4e4e4e);
    end.row([u[0] + 0.06, u[1] - 0.06], [2.6, TOP], 0.08, 0.24, 0.09);
  }
}

/** The seminar room that looks out over the street, in a red frame. */
function box(b: ModelBuilder, glass: PaneBuilder) {
  const out = EAST + BOX_OUT;
  const front = side(b, [BOX[0], out], [BOX[1], out]);
  const [low, high] = BOX_UP;
  b.use(RED);
  front.skin([0, front.length], BOX_UP, 0, [BOX_WINDOW], -0.45);

  for (const [from, to] of [
    [
      [BOX[0], EAST],
      [BOX[0], out],
    ],
    [
      [BOX[1], out],
      [BOX[1], EAST],
    ],
  ] as const)
    patch(side(b, from, to), [0, BOX_OUT], BOX_UP, 0);

  sheet(
    b,
    [
      at(BOX[0], EAST, low),
      at(BOX[1], EAST, low),
      at(BOX[1], out, low),
      at(BOX[0], out, low),
    ],
    false
  );
  b.use(0x9a9a9a);
  sheet(b, [
    at(BOX[0], EAST, high),
    at(BOX[1], EAST, high),
    at(BOX[1], out, high),
    at(BOX[0], out, high),
  ]);

  fill(
    b,
    glass,
    room(front, panes([BOX_WINDOW.u], BOX_WINDOW.y, 1.45), 3.6, 8.5, 5, -0.4),
    { lit: 1, seed: 97, look: GLASS }
  );
  b.use(DARK);
  front.block(BOX_WINDOW.u, [7.05, 7.13], -0.36, -0.5);
}

export const livingPa: Civic = {
  id: "livingPa",
  name: "Ngā Mokopuna, the Living Pā",
  osm: 955983932,
  site: [1748007.3, 5427672, 98],
  instead: "building",
  // What was on the site before it, joined to the meeting house, and what the
  // builders had put there.
  gone: [
    {
      outline: outline([
        [-7.2, -4.8],
        [2.8, -4.8],
        [2.8, 2.4],
        [-7.2, 2.4],
      ]),
      high: 7,
    },
    {
      outline: outline([
        [16.6, -7],
        [29, -7],
        [29, -0.5],
        [16.6, -0.5],
      ]),
      high: 7,
    },
    {
      outline: outline([
        [17, 15.6],
        [34, 15.6],
        [34, 20],
        [17, 20],
      ]),
      high: 7,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    east(b, glass);
    entrance(b, glass);
    north(b, glass);
    west(b, glass);
    south(b, glass);
    box(b, glass);
    roof(b);
    outside(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
