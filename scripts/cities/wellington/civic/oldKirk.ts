import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { Elevation, type Opening, type Span } from "./elevation";
import { rod } from "./majesticCentre";
import { lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";
import { roll } from "./weathered";

// The Old Kirk Building, Victoria University: three storeys of red brick with
// long rows of steel windows between brick piers, under a deep green fascia,
// and to the north of it the Kirk Wing, whose roof is a terrace over the
// courtyard with a white frame of glass along its edge.
//
// The council's block is kept, with its hipped roof. Where each window is,
// the ledges, the balcony to the north and the downpipes were measured off
// their aerial photos (2022 and 2025). The south front's windows, the door
// and the tall duct are from a photo from the courtyard of 2026, and the
// east end from one of April 2026. The wing's concrete and brick to the
// courtyard are from others of June 2026. All are Panamitsu's, on Wikimedia
// Commons.
//
// Guessed: the west end of the south front's lower floors, behind palms, how
// the wing's bays are set out, and what's lit. The council has the glass
// frame solid down to the court, so that's left out and the wing's wall under
// it made here.

const BRICK = 0x646464;
const GREEN = 0x686868;
const BLUE = 0x4c4c4c;
const LEDGE = 0x565656;
const STEEL = 0x7a7a7a;
const GLASS = 0x363636;
const BLIND = 0x8a8a8a;
const CONCRETE = 0x8a8a8a;
const WHITE = 0xbababa;
const PIPE = 0x484848;
const PAVING = 0x6a6a6a;

/** How far out the brick is from the council's walls, and the panes in it. */
const [FACE, PANE] = [0.2, 0.05];

const TOP: Span = [10.55, 12.7];
const MIDDLE: Span = [6.6, 9];
const GROUND: Span = [1.4, 4.5];

const EVERY = 1.72;
const WIDE = 1.27;

/** A row of windows, each `EVERY` along from the last. */
const row = (from: number, count: number, y: Span): Opening[] =>
  Array.from({ length: count }, (_, i) => ({
    u: [from + i * EVERY, from + i * EVERY + WIDE],
    y,
  }));

/** Brick with its windows cut, each of small steel-framed panes. */
function front(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  holes: Opening[],
  seed: number
) {
  const { b } = wall;
  b.use(BRICK);
  wall.skin([l, r], [low, high], FACE, holes, PANE - 0.02);

  holes.forEach(({ u, y }, i) => {
    const chance = roll(seed * 131 + i * 7);
    const room = roll(seed * 71 + Math.floor(i / 4)) < 0.34;
    const drop = y[1] - (y[1] - y[0]) * (chance < 0.4 ? chance * 1.4 : 0);

    b.use(GLASS, room ? 0x868686 : 0x0a0a0a);
    patch(wall, u, [y[0], drop], PANE);

    if (drop < y[1]) {
      b.use(BLIND, room ? 0x6c6c6c : 0x0a0a0a);
      patch(wall, u, [drop, y[1]], PANE);
    }

    b.use(STEEL);

    const panes = u[1] - u[0] > 0.9 ? 2 : 1;
    const rows = Math.round((y[1] - y[0]) / 0.72);

    for (const [p] of lights(u, panes, 0).slice(1))
      patch(wall, [p - 0.03, p + 0.03], y, PANE + 0.02);

    for (let k = 1; k < rows; k++) {
      const at = y[0] + ((y[1] - y[0]) * k) / rows;
      patch(wall, u, [at - 0.022, at + 0.022], PANE + 0.02);
    }
  });
}

/** The deep fascia under the roof, and the blue strip that hides its foot. */
function fascia(wall: Elevation, [l, r]: Span) {
  const { b } = wall;
  b.use(GREEN);
  wall.block([l - 0.2, r + 0.2], [13.2, 14.5], FACE + 0.12, -0.15);
  b.use(BLUE);
  wall.block([l - 0.2, r + 0.2], [12.85, 13.2], FACE + 0.06, 0, "hung");
}

const ledge = (
  wall: Elevation,
  span: Span,
  y: number,
  tall: number,
  out = 0.16
) => {
  wall.b.use(LEDGE);
  wall.block(span, [y, y + tall], FACE + out, 0);
};

/** Downpipes, each with a hopper under the fascia. */
function pipes(wall: Elevation, along: number[], foot: number) {
  wall.b.use(PIPE);

  for (const u of along) {
    wall.block(
      [u - 0.055, u + 0.055],
      [foot, 12.4],
      FACE + 0.12,
      FACE,
      "upright"
    );
    wall.block([u - 0.2, u + 0.2], [12.4, 12.8], FACE + 0.28, FACE);
  }
}

function southFront(b: ModelBuilder) {
  // The two lower floors stand out half a metre past the duct.
  const upper = new Elevation(b, [-22.8, 9], [24.8, 16.6]);
  const lower = new Elevation(b, [-7.05, 12.1], [25.2, 17.2]);
  const [long, wide] = [upper.length, lower.length];

  front(
    upper,
    [0, long + FACE],
    [9.6, 12.95],
    [...row(2.35, 5, TOP), ...row(13.2, 20, TOP)],
    1
  );

  fascia(upper, [0, long]);
  ledge(upper, [0, long + FACE + 0.1], 10.38, 0.15, 0.1);
  ledge(upper, [0, 15.6], 9.25, 0.35, 0.3);

  front(
    upper,
    [0, 15.7],
    [-1.5, 9.3],
    [
      ...row(2.35, 2, MIDDLE),
      { u: [7.1, 7.55], y: [6.9, 8.6] },
      { u: [8.7, 9.15], y: [6.9, 8.6] },
      ...row(12.9, 1, MIDDLE),
      ...row(2.35, 2, GROUND),
      ...row(8, 1, GROUND),
      ...row(13, 1, GROUND),
    ],
    2
  );

  // Rows here start from 15.8 m along the wall above.
  const door: Opening = { u: [2.9, 4.9], y: [-0.3, 4.4] };

  const under = row(0.5, 18, GROUND).filter(
    ({ u }) => u[1] < door.u[0] || u[0] > door.u[1]
  );

  front(
    lower,
    [0, wide + FACE],
    [-1.5, 9.3],
    [...row(0.5, 18, MIDDLE), ...under],
    3
  );

  // Its cornice goes on round the corner, and the ledges stop short of it.
  ledge(lower, [0, wide + FACE + 0.22], 9.25, 0.35, 0.22);
  b.use(BLUE);
  lower.block([0, wide + FACE + 0.03], [9, 9.25], FACE + 0.03, 0);

  const rows: Span = [0.2, 31.3];
  ledge(lower, rows, 6.45, 0.15, 0.12);
  ledge(lower, rows, 4.6, 0.12, 0.08);
  ledge(lower, rows, 1.25, 0.15, 0.12);

  // The way in: glass doors in a concrete frame, and the name over them.
  b.use(CONCRETE);
  lower.block([2.75, 5.05], [4.3, 4.6], FACE + 0.22, FACE);

  for (const u of [2.75, 4.87])
    lower.block([u, u + 0.18], [-0.5, 4.3], FACE + 0.2, FACE, "upright");

  b.use(GLASS, 0x6c6c6c);
  patch(lower, [2.93, 4.87], [-0.5, 4.3], FACE + 0.02);
  b.use(STEEL);

  for (const u of [3, 3.9, 4.8])
    patch(lower, [u - 0.05, u + 0.05], [-0.5, 4.3], FACE + 0.04);

  patch(lower, [2.93, 4.87], [2.3, 2.42], FACE + 0.045);
  b.use(LEDGE);
  lower.block([3, 4.8], [4.85, 5.65], FACE + 0.06, FACE);
  b.use(WHITE);

  for (const [text, y] of [
    ["OLD KIRK", 5.32],
    ["BUILDING", 5],
  ] as const)
    lower.letters(text, [3.9, y, FACE + 0.065], 0.21, {
      flat: true,
      depth: 0.01,
    });

  pipes(upper, [21.95, 36, 47.6], -0.5);

  // The duct goes up past the roof, in green steel.
  b.use(LEDGE);
  upper.block([11.15, 12.4], [-1, 16.65], 1.45, 0);
  b.use(STEEL);

  for (const y of [2.6, 6.2, 9.8, 13.4])
    upper.block([11.1, 12.45], [y, y + 0.1], 1.5, 0);
}

function northFront(b: ModelBuilder) {
  const six = (from: number, y: Span) => row(from, 6, y);

  // Three parts, the middle one standing out from the others.
  for (const [from, to, high, start, seed] of [
    [[28, -2], [13.8, -4.2], [27.5, -1.4], 2.5, 11],
    [[14.1, -6.2], [-3.8, -9], [13.4, -5.78], 3.1, 12],
    [[-2.1, -5.9], [-16.5, -8], [-2.1, -5.7], 1.9, 13],
  ] satisfies [Place, Place, Place, number, number][]) {
    const wall = new Elevation(b, from, to);
    const long = wall.length;

    front(
      wall,
      [0, long],
      [-3, 9.4],
      [...six(start, MIDDLE), ...six(start, [1.9, 4.5])],
      seed
    );

    // The top floor is a little further in, on its own line.
    const [dx, dz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];

    const reach = seed === 12 ? 15.4 : long;

    const over = new Elevation(b, high, [
      high[0] + dx * reach,
      high[1] + dz * reach,
    ]);

    const shift = seed === 12 ? start - 0.8 : start;
    front(over, [0, reach], [9.4, 12.95], six(shift, TOP), seed + 10);
    fascia(over, [0, reach]);
    ledge(over, [0, reach], 10.38, 0.12);
    ledge(wall, [0, long], 9.25, 0.25, 0.1);
    ledge(wall, [0, long], 6.38, 0.14);
    ledge(wall, [0, long], 1.7, 0.14);

    if (seed !== 12) continue;

    // A balcony over the terrace, right along the middle part's windows.
    b.use(STEEL);
    wall.block([start - 0.5, start + 10.6], [4.7, 4.95], 1.15, FACE);
    b.use(GREEN);
    wall.block([start - 0.5, start + 10.6], [4.95, 6.1], 1.15, 1.05);

    for (const u of [start - 0.5, start + 10.5])
      wall.block([u, u + 0.1], [4.95, 6.1], 1.1, FACE);

    pipes(over, [0.8, 14.6], 1.3);
  }
}

function eastFront(b: ModelBuilder) {
  const wall = new Elevation(b, [25.1, 16.9], [28.1, -2]);
  const upper = new Elevation(b, [24.8, 16.4], [27.6, -1.5]);
  const [long, top] = [wall.length, upper.length];

  const bays: Span[] = [
    [3.4, 4.05],
    [5.6, 6.9],
    [7.3, 8.6],
    [9.05, 10.35],
    [10.75, 12.05],
    [12.4, 13.7],
    [14.1, 15.4],
    [17, 17.65],
  ];

  const holes = (y: Span, off = 0): Opening[] =>
    bays.map(([l, r]) => ({ u: [l - off, r - off], y }));

  front(
    wall,
    [-FACE, long],
    [-1.5, 9.4],
    [...holes(MIDDLE), ...holes([1.9, 4.6]).slice(0, 3)],
    21
  );

  front(upper, [-FACE, top], [9.4, 12.95], holes(TOP, 0.4), 22);
  fascia(upper, [0, top]);
  ledge(upper, [-FACE - 0.1, top], 10.38, 0.15, 0.1);
  ledge(wall, [-FACE - 0.22, long], 9.25, 0.35, 0.22);
  b.use(BLUE);
  wall.block([-FACE - 0.03, long], [8.9, 9.25], FACE + 0.03, 0);

  // The narrow windows have a sill each, and the ones between them share one.
  for (const [span, y] of [
    [[3.3, 4.15], 6.45],
    [[5.2, 15.8], 6.45],
    [[16.9, 17.75], 6.45],
    [[3.3, 4.15], 1.75],
    [[5.2, 8.9], 1.75],
  ] satisfies [Span, number][])
    ledge(wall, span, y, 0.15, 0.12);

  // The name is by the corner too.
  b.use(0x4c4c4c);
  wall.block([0.5, 1.6], [3.35, 4.05], FACE + 0.05, FACE);
  b.use(WHITE);

  for (const [text, y] of [
    ["OLD KIRK", 3.77],
    ["BUILDING", 3.5],
  ] as const)
    wall.letters(text, [1.05, y, FACE + 0.055], 0.15, {
      flat: true,
      depth: 0.01,
    });
}

/** The ends to the west are up against the Kirk Building: plain, but green. */
function westEnds(b: ModelBuilder) {
  for (const [from, to] of [
    [
      [-21, -1.7],
      [-22.8, 9.1],
    ],
    [
      [-16.5, -8],
      [-17.6, -0.9],
    ],
    [
      [-17.6, -1.1],
      [-21, -1.7],
    ],
  ] satisfies [Place, Place][]) {
    const wall = new Elevation(b, from, to);
    b.use(BRICK);
    patch(wall, [0, wall.length], [-2, 12.95], 0.04);
    b.use(GREEN);
    patch(wall, [0, wall.length], [12.95, 14.5], 0.06);
  }

  // Vents stand on the roof's north side.
  for (const [x, z] of [
    [-1.4, -6.9],
    [-0.4, -7],
    [11.6, -5.2],
    [12.4, -4.4],
  ]) {
    b.use(WHITE);
    b.cylinder([x, 14, z], [x, 15.3, z], 0.28);
  }
}

/** The courtyard's side of the wing, from its east end to the Kirk Building. */
const [EAST_END, WEST_END]: Place[] = [
  [30.1, -22.45],
  [-9.75, -28.1],
];

const BAY = 6.6;
const FLOOR = 1.32;

function wing(b: ModelBuilder) {
  const wall = new Elevation(b, EAST_END, WEST_END);
  const long = wall.length;
  const bays = Math.round(long / BAY);
  const every = long / bays;

  // From its parapet down, by storeys: concrete, glass and brick.
  const strip = (tone: number, y: Span, out: number) => {
    b.use(tone);
    wall.block([0, long], y, out, -0.5);
  };

  strip(CONCRETE, [-0.6, 1.4], 0.12);
  strip(CONCRETE, [-2.5, -2.1], 0.1);
  strip(BRICK, [-4.3, -2.5], 0);
  strip(CONCRETE, [-4.9, -4.3], 0.1);
  strip(BRICK, [-7.7, -4.9], 0);
  strip(CONCRETE, [-8.4, -7.7], 0.14);
  b.use(0x444444);
  patch(wall, [0, long], [-13.5, -8.4], -2.4);

  for (let i = 0; i < bays; i++) {
    const l = i * every;
    const lit = roll(400 + i) < 0.4;

    b.use(GLASS, lit ? 0x6c6c6c : 0x0c0c0c);
    patch(wall, [l, l + every], [-2.1, -0.6], -0.25);
    patch(wall, [l + 1.4, l + every - 0.9], [-7.1, -5.1], 0.02);
    b.use(WHITE);

    for (let k = 1; k < 5; k++) {
      const u = l + (every * k) / 5;
      patch(wall, [u - 0.04, u + 0.04], [-2.1, -0.6], -0.22);
    }

    b.use(STEEL);

    for (let k = 0; k <= 4; k++) {
      const u = l + 1.4 + ((every - 2.3) * k) / 4;
      patch(wall, [u - 0.035, u + 0.035], [-7.1, -5.1], 0.04);
    }

    patch(wall, [l + 1.4, l + every - 0.9], [-6.1, -6.04], 0.045);
  }

  // Piers stand on the court, and hold up the storeys over a walk.
  b.use(CONCRETE);

  for (let i = 0; i <= bays; i++) {
    const u = Math.min(Math.max(i * every, 0.4), long - 0.4);
    wall.block([u - 0.4, u + 0.4], [-13.5, 0.4], 0.3, -0.6, "upright");
  }

  const end = new Elevation(b, [29.4, -16.9], EAST_END);
  b.use(CONCRETE);
  patch(end, [0, end.length], [-13.5, 1.4], 0);

  // The floor of the terrace, where the council has the frame's solid block.
  b.use(PAVING);

  for (const corners of [
    [
      [-9.8, -28],
      [30.2, -22.4],
      [29.5, -16.7],
      [-9, -22.1],
    ],
    [
      [-9.8, -28],
      [-9, -22.1],
      [-12.2, -14.8],
      [-14.9, -15.8],
    ],
  ])
    sheet(
      b,
      corners.map(([x, z]) => [x, FLOOR, z])
    );

  canopy(b, wall, long);

  // Planters of timber along the terrace.
  for (const [x, z] of [
    [1.2, -16.6],
    [5.2, -15.2],
    [14.6, -13.8],
    [18.4, -14],
    [-8.2, -16.2],
  ]) {
    b.use(0x5c5c5c);
    b.box([x - 0.9, FLOOR - 0.1, z - 0.45], [x + 0.9, FLOOR + 0.55, z + 0.45]);
    b.use(0x4c4c4c);
    b.box([x - 0.8, FLOOR + 0.55, z - 0.35], [x + 0.8, FLOOR + 0.95, z + 0.35]);
  }
}

/** White steel in bays of 1.25 m, that holds glass along the terrace's edge. */
function canopy(b: ModelBuilder, wall: Elevation, long: number) {
  b.use(WHITE);

  const [near, far] = [-0.15, -5.1];
  const [low, high] = [2.45, 3.8];
  const n = Math.round(long / 1.25);
  const slope = (v: number) => low + ((high - low) * (v - near)) / (far - near);

  for (let i = 0; i <= n; i++) {
    const u = 0.1 + ((long - 0.2) * i) / n;

    rod(b, wall.at([u, low, near]), wall.at([u, high, far]), 0.045);

    if (i % 4 === 0)
      for (const v of [near, far])
        rod(b, wall.at([u, FLOOR, v]), wall.at([u, slope(v), v]), 0.06);
  }

  for (const v of [near, (near + far) / 2, far])
    rod(b, wall.at([0, slope(v), v]), wall.at([long, slope(v), v]), 0.06);

  // A pale rail along the edge, and the panes under the frame.
  rod(b, wall.at([0, 2.3, 0.05]), wall.at([long, 2.3, 0.05]), 0.04);

  // It turns the corner, and goes south along the Kirk Building's wall.
  const [from, to]: Place[] = [
    [-10.1, -27.4],
    [-14.7, -16.3],
  ];

  const turn = new Elevation(b, from, to);

  for (let i = 0; i <= 9; i++) {
    const u = (turn.length * i) / 9;
    rod(b, turn.at([u, high, 0.1]), turn.at([u, high - 0.5, 2.4]), 0.045);
  }

  for (const [v, y] of [
    [0.1, high],
    [2.4, high - 0.5],
  ])
    rod(b, turn.at([0, y, v]), turn.at([turn.length, y, v]), 0.06);

  for (const u of [5.6, 8.8, turn.length])
    rod(b, turn.at([u, FLOOR, 2.4]), turn.at([u, high - 0.5, 2.4]), 0.06);
}

function build() {
  const b = new ModelBuilder();

  southFront(b);
  northFront(b);
  eastFront(b);
  westEnds(b);
  wing(b);

  return { solid: b.build() };
}

export const oldKirk: Civic = {
  id: "old-kirk",
  name: "Old Kirk Building",
  osm: 627919945,
  site: [1748097.3, 5427690.9, 99.4],
  gone: [
    {
      outline: [
        [-13, -15],
        [-12.1, -14.6],
        [-8.7, -22],
        [28.8, -16.7],
        [29.8, -16.6],
        [30.6, -22.6],
        [-9.9, -28.4],
        [-15.1, -15.8],
      ],
      high: 4.2,
    },
  ],
  create: build,
};
