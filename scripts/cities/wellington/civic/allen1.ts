import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { hood, pierced, sashed } from "./lowerCubaParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import {
  clear,
  DOWN,
  FACE,
  GLASS,
  joints,
  lap,
  leads,
  narrowLetters,
  roundHead,
  roundSign,
  store,
  type Store,
} from "./wakefieldParts";
import { awning, hangingSign, ledge } from "./warehouseParts";

// The corner half of the bond store of 1907 on Wakefield and Allen Streets:
// three floors with round-headed windows at the top, a parapet with the
// Pan-Hellenic Association's name on it, and walls cut like stone at the foot,
// painted the colour of terracotta. The Malaysian restaurant Istana has the
// street floor. Its other half is 272 Wakefield Street, in wakefield274.ts.
//
// The council's block has the walls and roof. Both fronts were measured off
// its aerial photos (2022) and the agents' photos for leases and sales
// (OneRoof, October 2026, and Bayleys, 2023), with elphix's from the street
// (2021) and caoyadong's of the corner's foot (2012).
//
// Guessed: how far things stand out, the windows behind the trees on Allen
// Street, and the pattern in the four panels. The sign of a costume shop that
// has gone from the first floor is left out.

const WHITE = 0xbebebe;
const LEDGE = 0xc6c6c6;
const BLUE = 0x747474;
const PAINT = 0xcacaca;
const STONE = 0xaeaeae;
const JOINT = 0x8e8e8e;
const CLAY = 0x7a7a7a;
const GROOVE = 0x5e5e5e;

const LEFT: Place = [11.43, -8.21];
const CORNER: Place = [-0.07, -13.52];
const RIGHT: Place = [-10.15, 8.31];

/** The green half's own pier laps over this one's end. */
const FROM = 0.52;

const tones: Store["tones"] = {
  wall: WHITE,
  ledge: LEDGE,
  boss: BLUE,
  relief: BLUE,
  paint: PAINT,
};

const bars: Store["bars"] = {
  up: [0.27, 0.73],
  across: [[9.75], [9.15, 0.27, 0.73]],
};

const WAKEFIELD: Store = {
  corner: 1,
  span: [FROM, 12.67 + FACE],
  piers: [
    [3.4, 4.0],
    [7.95, 8.55],
    [11.65, 12.2],
  ],
  round: [
    [0.72, 3.0],
    [9.0, 11.35],
  ],
  narrow: [
    [4.7, 5.75],
    [6.15, 7.2],
  ],
  first: [
    [0.7, 1.65],
    [2.05, 3.0],
    [4.7, 5.7],
    [6.15, 7.15],
    [9.0, 9.95],
    [10.4, 11.35],
  ],
  tones,
  bars,
};

const ALLEN: Store = {
  corner: -1,
  span: [-FACE, 24.04],
  piers: [
    [0.25, 0.85],
    [3.75, 4.35],
    [7.95, 8.55],
    [14.9, 15.5],
    [19.3, 19.9],
    [23.15, 23.75],
  ],
  round: [
    [1.05, 3.35],
    [9.0, 11.3],
    [12.2, 14.6],
    [20.35, 22.7],
  ],
  narrow: [
    [4.95, 5.95],
    [6.35, 7.35],
    [16.25, 17.25],
    [17.7, 18.7],
  ],
  first: [
    [0.98, 1.95],
    [2.35, 3.35],
    [5, 6],
    [6.4, 7.4],
    [9, 10],
    [10.5, 11.5],
    [12.3, 13.25],
    [13.75, 14.7],
    [16.3, 17.3],
    [17.8, 18.8],
    [20.45, 21.4],
    [21.9, 22.8],
  ],
  tones,
  bars,
};

/** Where the terracotta paint stops and the pale stone begins. */
const BASE = 2.2;

const lowWindow = (u: Span): Opening => ({ u, y: [0.7, 3.12], rise: 0.42 });

const lowDoor = (u: Span, high = 3.12): Opening => ({
  u,
  y: [DOWN, high],
  rise: 0.42,
});

/** The street floor: stone courses, and everything below them painted. */
function foot(
  wall: Elevation,
  glass: PaneBuilder,
  { span, corner = 1 }: Store,
  windows: readonly Opening[],
  doors: readonly Opening[],
  plain: readonly Opening[] = []
) {
  const { b } = wall;
  const holes = [...windows, ...doors, ...plain];

  b.use(STONE);
  pierced(wall, span, [DOWN, 4.6], FACE, holes, 0.02);
  joints(wall, span, [2.35, 2.72, 3.09, 3.46, 3.74], {
    v: FACE + 0.012,
    holes: holes.map(({ u, y }) => ({
      u: [u[0] - 0.22, u[1] + 0.22],
      y: [y[0], y[1] + 0.2],
    })),
    tone: JOINT,
    blocks: 1.05,
  });

  b.use(STONE);

  for (const hole of [...windows, ...doors])
    hood(wall, hole, { wide: 0.2, v: FACE + 0.03, back: FACE, gap: 0.02 });

  b.use(CLAY);
  wall.skin(
    lap(span, corner, 0.05),
    [DOWN, BASE - 0.02],
    FACE + 0.05,
    holes.map(({ u, y }) => ({ u, y: [y[0], BASE - 0.02] })),
    FACE
  );

  for (const part of clear(lap(span, corner, 0.15), 2.18, holes))
    ledge(wall, part, [2.08, 2.26], FACE + 0.15, FACE);

  joints(wall, span, [0.38, 0.75, 1.12, 1.49, 1.86], {
    v: FACE + 0.062,
    holes,
    tone: GROOVE,
    thick: 0.04,
  });

  b.use(CLAY);
  bar(wall, lap(span, corner, 0.12), [DOWN, -0.05], FACE + 0.12, FACE);

  for (const { u } of windows)
    ledge(wall, [u[0] - 0.14, u[1] + 0.14], [0.52, 0.7], FACE + 0.17, 0.05);

  for (const hole of windows) {
    sashed(wall, glass, hole, {
      v: GLASS,
      paint: PAINT,
      meet: 0,
      frame: 0.11,
      lit: 0.8,
      glow: 0x74,
    });
    leads(wall, hole, { v: GLASS + 0.035, across: [[2.2]], wide: 0.12 });
  }

  for (const hole of doors) {
    const [l, r] = hole.u;
    const over: Opening = { ...hole, y: [2.25, hole.y[1]] };

    sashed(wall, glass, over, {
      v: GLASS,
      paint: PAINT,
      meet: 0,
      frame: 0.1,
      lit: 1,
      glow: 0x7c,
    });
    leads(wall, over, {
      v: GLASS + 0.035,
      up: r - l > 2 ? [0.25, 0.5, 0.75] : [0.5],
    });
  }
}

/** A pair of doors, pale, with glass in their upper halves. */
function doorLeaves(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  ground: number,
  leaves: number
) {
  const { b } = wall;
  b.use(PAINT);
  patch(wall, [l, r], [ground - 0.6, 2.25], GLASS);

  const wide = (r - l) / leaves;

  for (let i = 0; i < leaves; i++) {
    const leaf: Span = [l + i * wide + 0.12, l + (i + 1) * wide - 0.12];

    wall.glaze(
      glass,
      { u: leaf, y: [ground + 0.75, 2.08] },
      { v: GLASS + 0.055, across: 1, lit: 1, glow: 0x70 }
    );
    b.use(0x9a9a9a);
    patch(wall, leaf, [ground + 0.15, ground + 0.62], GLASS + 0.01);
    b.use(0x5a5a5a);

    if (i)
      patch(
        wall,
        around(l + i * wide, 0.012),
        [ground - 0.6, 2.25],
        GLASS + 0.012
      );
  }
}

/** The parapet, whose middle rises to a low point on Wakefield Street. */
function parapet(wakefield: Elevation, allen: Elevation) {
  const { b } = wakefield;
  b.use(WHITE);

  for (const [wall, span] of [
    [wakefield, WAKEFIELD.span],
    [allen, ALLEN.span],
  ] as const)
    wall.block(span, [12.0, 13.12], FACE, -0.22);

  wakefield.shape(
    [
      [1.7, 13.08],
      [10.3, 13.08],
      [10.3, 13.16],
      [6.0, 13.3],
      [1.7, 13.16],
    ],
    FACE + 0.02,
    -0.22
  );

  b.use(BLUE);
  narrowLetters(
    wakefield,
    "PAN HELLENIC ASSOCIATION INC.",
    [6.6, 12.24, FACE],
    { size: 0.66, squeeze: 0.79, weight: 0.21, flat: true }
  );
  wakefield.letters("1927", [6.65, 12.95, FACE + 0.02], 0.22, {
    weight: 0.2,
    depth: 0.02,
    flat: true,
  });

  b.use(0xc8c8c8);

  for (const u of [2.2, 10.6]) {
    const [x, , z] = wakefield.at([u, 0, -0.1]);
    b.cylinder([x, 12.9, z], [x, 15.6, z], 0.055);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const wakefield = new Elevation(b, LEFT, CORNER);
  const allen = new Elevation(b, CORNER, RIGHT);

  store(wakefield, glass, WAKEFIELD);
  store(allen, glass, ALLEN);

  b.use(LEDGE);

  for (const [wall, front] of [
    [wakefield, WAKEFIELD],
    [allen, ALLEN],
  ] as const)
    for (const u of front.round)
      hood(wall, roundHead(u), {
        wide: 0.26,
        v: FACE + 0.035,
        back: FACE,
        gap: 0.04,
      });

  parapet(wakefield, allen);

  const flat: Opening = { u: [16.3, 19.0], y: [DOWN, 2.75] };
  const wide = lowDoor([20.7, 23.3], 3.0);

  foot(
    wakefield,
    glass,
    WAKEFIELD,
    [
      [3.35, 4.6],
      [5.35, 6.55],
      [7.25, 8.45],
      [9.2, 10.4],
    ].map(([l, r]) => lowWindow([l, r])),
    [lowDoor([0.72, 2.4])]
  );
  foot(
    allen,
    glass,
    ALLEN,
    [
      [1.6, 2.75],
      [6.5, 7.55],
      [9.2, 10.2],
      [10.7, 11.7],
      [12.4, 13.4],
      [13.9, 14.9],
    ].map(([l, r]) => lowWindow([l, r])),
    [lowDoor([5.15, 6.1]), wide],
    [flat]
  );

  doorLeaves(wakefield, glass, [0.72, 2.4], -0.55, 2);
  doorLeaves(allen, glass, [5.15, 6.1], -0.5, 1);
  doorLeaves(allen, glass, [20.7, 23.3], -0.3, 4);

  // The restaurant's door, set in with a window at each side of it.
  allen.glaze(
    glass,
    { u: flat.u, y: [-0.35, 2.75] },
    { v: GLASS, across: 3, lit: 1, glow: 0x84 }
  );
  b.use(PAINT);

  for (const u of [16.36, 17.2, 18.1, 18.94])
    patch(allen, around(u, 0.05), [DOWN, 2.75], GLASS + 0.03);

  for (const y of [2.1, 2.7])
    patch(allen, flat.u, around(y, 0.05), GLASS + 0.032);
  awning(allen, [16.0, 19.3], {
    from: FACE,
    high: 3.12,
    out: FACE + 1.1,
    low: 2.72,
    fringe: 0.22,
    tone: 0x606060,
  });
  roundSign(allen, [16.05, 3.3], {
    from: FACE,
    wide: 0.98,
    tall: 0.52,
    rim: 0x5c5c5c,
    board: 0xb2b2b2,
    glow: 0x3a3a3a,
  });

  hangingSign(wakefield, [11.0, 2.62], {
    from: FACE + 0.12,
    wide: 1.9,
    tall: 1.0,
    board: 0xa2a2a2,
  });

  // The cornice over the street floor, round the corner.
  const line: Place[] = [wakefield.place(FROM - 0.02, 0), CORNER, RIGHT];
  b.use(CLAY);
  course(b, line, [
    [FACE, 3.74],
    [FACE + 0.12, 3.78],
    [FACE + 0.12, 3.92],
    [FACE + 0.05, 3.95],
    [FACE + 0.05, 4.24],
    [FACE + 0.2, 4.32],
    [FACE + 0.24, 4.46],
    [FACE + 0.46, 4.54],
    [FACE + 0.46, 4.68],
    [FACE, 4.76],
  ]);

  return { solid: b.build(), glass: glass.build() };
}

export const allen1: Civic = {
  id: "allen-1",
  name: "Pan-Hellenic Association Building",
  osm: 256666604,
  site: [1749275.8, 5427217.7, 2.3],
  create,
};
