import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  type Plan,
  WATERFRONT_ORIGIN,
} from "../../../../src/components/scene/port/wharfPlan";
import {
  BACK,
  BOX,
  COLUMNS,
  GLASS,
  inHarbour,
  STACK,
} from "../waterfront/meridian";
import { Elevation, type Span } from "./elevation";
import { patch, walls } from "./interislander";
import type { Place } from "./plan";
import { board, type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// The Meridian building at Kumutoto (Studio Pacific, 2007), an early green
// office: a white-framed box of glass and louvres out over the water, joined
// by a link of balconies to a smaller block behind a screen of rough timbers.
//
// The council's 2022 model has the walls, the parapets and the glass rooms
// under tilted roofs on top. The city's own bake has the glass, read off that
// model's photos (WCC and AAM, 2022). The white frames, the louvres, the box
// that stands out over the harbour, the link and the props were measured off
// the same photos, and the timbers' look is from a photo on Wikimedia Commons
// taken across Customhouse Quay. Each timber's length and how far it stands
// out are made up, to match how uneven they look.
//
// The council's block goes straight down to the sea under the white box. In
// life the ground floor is set back, for a walk to go round it
// (../monuments/meridianWalk.ts), so `gone` cuts the block away there. What's
// in its place, glass behind a row of columns and rough concrete under the
// north-west corner, is from a photo the user took from the water and from
// Studio Pacific's own. The rooms are made up.

const WHITE = 0xc2c2c2;
const LOUVRE = 0xb4b4b4;
const DARK = 0x444444;
const BRICK = 0x585858;
const RAIL = 0x9c9c9c;

/** The middles of the timbers' greys: wet, weathered and pale. */
const TIMBERS = [0x5e5e5e, 0x6e6e6e, 0x808080];

const DOWN = -1.2;
const FOOT = 5.25;
const HEAD = 13.41;

const SITE = [1748976.6, 5428282.5, 1.8] as const;

/** The walk's height round it, and the line across the panes on it. */
const WALK = 0.32;
const TRANSOM = 3.6;

/** As clear as the rest of the city's (./glass.ts). */
const PANE: Look = { tone: 0.04, day: 0.55, night: 0.12, mesh: 0 };

/** The courses of the concrete, rough and smooth. */
const COURSES = [0x6e6e6e, 0x808080, 0x8a8a8a, 0x707070, 0x868686, 0x747474];

/** Here, from the waterfront's plan. */
const here = ([e, n]: Plan): Place => [
  WATERFRONT_ORIGIN[0] + e - SITE[0],
  SITE[1] - WATERFRONT_ORIGIN[1] - n,
];

/** The bigger block, round from its south-west corner. */
const MAIN: Place[] = [
  [-14.7, 17.52],
  [10.65, 29.13],
  [27.76, -16.12],
  [5.38, -26.47],
];

/** Its west wall, which is glass from `ENTRY` m along to the ground. */
const WEST: [Place, Place] = [
  [4.57, -25.26],
  [-6.82, -0.3],
];

const ENTRY = 3.05;

/** The front of the smaller one, round from the link. */
const SCREEN: Place[] = [
  [-11.6, 0.29],
  [-12.47, -3.15],
  [-15.02, -7.37],
  [-18.06, -9.99],
  [-22, -11.78],
  [-22.59, -11.29],
  [-31.15, 7.46],
  [-31.53, 8.46],
];

/** The same each time, and different for each: 0 to 1. */
const roll = (seed: number) => {
  const wave = Math.sin(seed * 12.9898) * 43758.5453;

  return wave - Math.floor(wave);
};

/** Top, foot and sides of a white frame round a wall's glass. */
function frame(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  { top = 0.8, foot = 0.95, side = 0.7 } = {}
) {
  wall.b.use(WHITE);
  wall.block([l, r], [high - top, high], v, 0);
  wall.block([l, r], [low, low + foot], v, 0);
  wall.block([l, l + side], [low + foot, high - top], v, 0, "upright");
  wall.block([r - side, r], [low + foot, high - top], v, 0, "upright");
}

function main(b: ModelBuilder) {
  const [quay, harbour, north] = walls(b, MAIN);
  const west = new Elevation(b, ...WEST);

  // Its white skin turns the corners a little prouder than the glass below.
  b.use(WHITE);
  quay.block([0, quay.length], [FOOT - 0.05, FOOT + 0.2], 0.16);
  quay.block([0, quay.length], [HEAD - 0.14, HEAD + 0.02], 0.12);

  frame(harbour, [0, harbour.length], [FOOT, HEAD], 0.3);
  frame(west, [0, west.length], [FOOT, 13.9], 0.3, { top: 0.72, side: 0.45 });
  frame(north, [0, north.length], [FOOT, HEAD], 0.55, {
    top: 0.6,
    foot: 0.7,
    side: 0.22,
  });

  // Louvres across the whole of the north end.
  b.use(DARK, 0x141414);
  patch(north, [0.2, north.length - 0.2], [FOOT + 0.7, HEAD - 0.6], 0.04);
  b.use(LOUVRE);

  const blades = 22;

  for (let i = 0; i < blades; i++) {
    const y = FOOT + 0.88 + (i * (HEAD - FOOT - 1.6)) / blades;

    north.moulding(
      [0.22, north.length - 0.22],
      [
        [0.2, y + 0.1],
        [0.5, y],
        [0.5, y + 0.05],
        [0.2, y + 0.16],
      ],
      false
    );
  }

  b.use(WHITE);

  for (let u = 3.08; u < north.length - 1; u += 3.08)
    north.block([u - 0.04, u + 0.04], [FOOT + 0.7, HEAD - 0.6], 0.52, 0.3);

  // The room that stands out over the harbour, in a frame of its own.
  const box = new Elevation(b, [13.04, 25.04], [17.99, 14.24]);

  frame(box, [0, box.length], [6.2, 12.33], 0.22, {
    top: 0.72,
    foot: 0.72,
    side: 0.9,
  });

  // Floors between the panes.
  b.use(DARK);
  patch(harbour, [16.2, harbour.length - 3], [9.05, 9.5], 0.05);
  patch(west, [0.45, west.length - 0.45], [10, 10.45], 0.05);
}

/** Somewhere between two places. */
const mix = ([a, b]: Place, [c, d]: Place, t: number): Place => [
  a + (c - a) * t,
  b + (d - b) * t,
];

/** The room behind the ground floor's glass, which goes round both corners. */
function room(b: ModelBuilder) {
  const [front, back] = [GLASS, BACK].map((line) => line.map(here));
  const ceiling = FOOT - 0.06;
  const rail = WALK + 2.2;

  /** It's up at the square's height by the quay. */
  const floorAt = (i: number, u: number) =>
    WALK - 0.02 + (i ? 0 : 0.36 * (1 - u));

  const grey = (k: number) =>
    Math.round(255 * Math.min(Math.max(k, 0), 1)) * 0x010101;

  const up = ([x, z]: Place, y: number): Vec => [x, y, z];

  front.slice(1).forEach((_, i) => {
    /** `u` of the way along this side, and `v` of the way to the back. */
    const at = (u: number, v: number) =>
      mix(mix(front[i], front[i + 1], u), mix(back[i], back[i + 1], u), v);

    const middle = at(0.5, 0.5);

    const long = Math.hypot(
      front[i + 1][0] - front[i][0],
      front[i + 1][1] - front[i][1]
    );

    const level = (y: (u: number) => number, from: number) =>
      b.quad(
        up(middle, from),
        up(at(0, 0), y(0)),
        up(at(1, 0), y(1)),
        up(at(1, 1), y(1)),
        up(at(0, 1), y(0))
      );

    b.use(0x5a5a5a, grey(0.2));
    level((u) => floorAt(i, u), -9);
    b.use(0xb4b4b4, grey(0.45));
    level(() => ceiling, 15);

    // The back, in panels never quite the same twice.
    const bays = Math.round(long / 2.4);

    for (let k = 0; k < bays; k++) {
      const [p, q] = [at(k / bays, 1), at((k + 1) / bays, 1)];
      const behind = at((k + 0.5) / bays, 1.5);
      const chance = roll(i * 71 + k * 13 + 3);

      for (const [low, high, tone, glow] of [
        [WALK - 0.02, rail, 0.3 + 0.35 * chance, 0.36 + 0.26 * chance],
        [rail, ceiling, 0.62, 0.38 + 0.1 * chance],
      ]) {
        b.use(grey(tone), grey(glow));
        b.quad(up(behind, 2), up(p, low), up(q, low), up(q, high), up(p, high));
      }
    }

    // Lamps along the ceiling.
    b.use(0x808080, 0xe4e4e4);

    for (const v of [0.3, 0.68])
      for (let u = 1.1; u < long - 1.8; u += 2.9)
        board(
          b,
          at(u / long, v),
          at((u + 1.25) / long, v),
          [ceiling - 0.14, ceiling - 0.09],
          0.12
        );

    // Counters and tables.
    for (let k = 0; k < long / 2.2; k++) {
      const chance = (n: number) => roll(i * 977 + k * 37 + n * 7.3 + 1);

      if (chance(1) > 0.7) continue;
      const u = 0.06 + chance(2) * 0.84;
      const v = 0.24 + chance(3) * 0.56;
      const floor = floorAt(i, u);
      b.use(grey(0.18 + 0.4 * chance(4)), grey(0.14));
      board(
        b,
        at(u, v),
        at(u + (0.7 + chance(5)) / long, v),
        [floor, floor + 0.74 + 0.5 * chance(6) ** 2],
        0.6
      );
    }
  });

  // Its two ends.
  b.use(0x9a9a9a, grey(0.4));

  for (const [end, next] of [
    [0, 1],
    [front.length - 1, front.length - 2],
  ]) {
    const [p, q] = [front[end], back[end]];
    const out = mix(mix(front[next], back[next], 0.5), mix(p, q, 0.5), 1.1);

    b.quad(
      up(out, 2),
      up(p, WALK - 0.02),
      up(q, WALK - 0.02),
      up(q, ceiling),
      up(p, ceiling)
    );
  }
}

/** The glass round the ground floor, and the columns along it. */
function groundFloor(b: ModelBuilder, glass: PaneBuilder) {
  room(b);

  GLASS.slice(1).forEach((end, i) => {
    const wall = new Elevation(b, here(GLASS[i]), here(end));
    const across = Math.round(wall.length / 1.49);
    const wide = wall.length / across;

    const stations = straight(
      wall.place(0, 0),
      wall.place(across * wide, 0),
      across
    );

    for (let k = 0; k < across; k++)
      for (const [sill, head] of [
        [WALK, TRANSOM],
        [TRANSOM, FOOT - 0.06],
      ])
        glass.bay(stations[k], stations[k + 1], {
          bay: k,
          off: 0,
          foot: [sill, sill],
          head: [head, head],
          sill,
          rise: head - sill,
          lookAt: PANE,
        });

    // Doors in every other bay along the harbour, and one by the steps.
    b.use(DARK);

    for (const k of [[], [3, 15, 27], [5]][i]) {
      const [l, r] = [k * wide, (k + 1) * wide];
      const top = WALK + 2.5;

      wall.block([l, r], [top - 0.08, top], 0.06, 0.01);
      wall.block([l, r], [WALK + 0.95, WALK + 1.03], 0.06, 0.01);

      for (const u of [l, r - 0.07])
        wall.block([u, u + 0.07], [WALK, top], 0.06, 0.01, "upright");
    }
  });

  // A wall set back between the concrete and the glass round the corner.
  const west = new Elevation(b, ...WEST);
  b.use(0x3e3e3e);
  patch(west, [1, ENTRY], [-1, FOOT], -0.7);
  b.use(0x8c8c8c);
  west.face(
    [
      [ENTRY, -1, 0],
      [ENTRY, -1, -0.8],
      [ENTRY, FOOT, -0.8],
      [ENTRY, FOOT, 0],
    ],
    [-1, 0, 0]
  );

  // Under the white box, and its lamps.
  b.use(0xe0e0e0);
  west.face(
    [
      [-1.5, FOOT - 0.02, 0.3],
      [ENTRY, FOOT - 0.02, 0.3],
      [ENTRY, FOOT - 0.02, -1],
      [-1.5, FOOT - 0.02, -1],
    ],
    [0, -1, 0]
  );
  b.polygon(
    [0, 9, 0],
    [BOX.southWest, BOX.southEast, BOX.northEast, BOX.northWest].map(
      (p): Vec => {
        const [x, z] = here(p);

        return [x, FOOT - 0.02, z];
      }
    )
  );
  b.use(0xd8d8d8, 0xffffff);

  for (const along of COLUMNS)
    for (const [on, back] of [
      [2.2, 4.6],
      [6.7, 4.6],
      [4.5, 1.1],
    ]) {
      if (along + on > 47.5) continue;
      const [x, z] = here(inHarbour(along + on, back));

      b.polygon(
        [x, 9, z],
        Array.from({ length: 6 }, (_, i): Vec => {
          const angle = (i / 6) * Math.PI * 2;

          return [
            x + Math.cos(angle) * 0.1,
            FOOT - 0.03,
            z + Math.sin(angle) * 0.1,
          ];
        })
      );
    }

  // Square concrete columns, their fronts proud of the glass.
  const line = new Elevation(
    b,
    here(inHarbour(0, 6.15)),
    here(inHarbour(48, 6.15))
  );

  b.use(0x989898);

  for (const along of COLUMNS)
    line.block(
      [along - 0.34, along + 0.34],
      [-0.1, FOOT],
      0.5,
      -0.2,
      "upright"
    );

  // Where the quay's side is cut away from its glass.
  const stub = new Elevation(b, MAIN[0], here(GLASS[0]));
  b.use(0x8c8c8c);
  patch(stub, [0, stub.length], [-1, FOOT], 0);
}

/** Rough concrete in courses, which leans in on every side. */
function stack(b: ModelBuilder) {
  const [foot, head] = [STACK.foot, STACK.head].map((ring) => ring.map(here));
  const [low, high] = [-0.3, FOOT];

  const corner = (i: number, y: number, out: number): Vec => {
    const t = (y - low) / (high - low);

    const at = [foot, head].map((ring) => {
      const middle = [0, 1].map(
        (k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length
      );

      const long = Math.hypot(ring[i][0] - middle[0], ring[i][1] - middle[1]);

      return [0, 1].map(
        (k) => ring[i][k] + ((ring[i][k] - middle[k]) / long) * out
      );
    });

    return [
      at[0][0] + (at[1][0] - at[0][0]) * t,
      y,
      at[0][1] + (at[1][1] - at[0][1]) * t,
    ];
  };

  // Each course's own tilt: they weren't poured level.
  const joint = (k: number, i: number) =>
    k === 0
      ? low
      : k === COURSES.length
        ? high
        : low +
          ((high - low) * k) / COURSES.length +
          (roll(k * 17 + i * 5) - 0.5) * 0.3;

  COURSES.forEach((tone, k) => {
    const out = k % 2 ? 0 : 0.06;

    b.use(tone);
    b.loft(
      [k, k + 1].map((level) =>
        foot.map((_, i) => corner(i, joint(level, i), out))
      )
    );
  });

  // A blank window to the north, and a dark one round the corner.
  for (const [i, [l, r], [sill, top], tone] of [
    [0, [0.5, 0.72], [1.75, 3.45], 0xb8b8b8],
    [1, [0.35, 0.7], [0.95, 2.35], 0x343434],
  ] as const) {
    const spot = (u: number, y: number, out: number): Vec => {
      const [p, q] = [corner(i, y, out), corner((i + 1) % 4, y, out)];

      return [p[0] + (q[0] - p[0]) * u, y, p[2] + (q[2] - p[2]) * u];
    };

    for (const [grow, out, grey] of [
      [0.016, 0.13, 0x4a4a4a],
      [0, 0.15, tone],
    ]) {
      b.use(grey);
      b.quad(
        spot((l + r) / 2, (sill + top) / 2, -2),
        spot(l - grow, sill - grow * 6, out),
        spot(r + grow, sill - grow * 6, out),
        spot(r + grow, top + grow * 6, out),
        spot(l - grow, top + grow * 6, out)
      );
    }
  }
}

/**
 * What of the council's block is cut away, a strip along each side that the
 * ground floor's set back from: `along` it, and how far in.
 */
const cutAway = (
  [a, b]: [Place, Place],
  [from, to]: Span,
  back: number
): Place[] => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [x, z] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];

  // Out is to the left of the way from `a` to `b`, seen from above.
  return [
    [from, -0.7],
    [long + to, -0.7],
    [long + to, back],
    [from, back],
  ].map(([u, v]): Place => [a[0] + x * u + z * v, a[1] + z * u - x * v]);
};

/** Balconies one over another, between the two blocks. */
function link(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-6.82, -0.3], [-11.6, 0.29]);
  const { length } = wall;

  // The glass doors onto each of them: the bake has no wall here to hang any on.
  for (const y of [
    [0.45, 3.5],
    [4.15, 6.95],
    [7.6, 10.4],
    [11.05, 13.1],
  ] satisfies Span[]) {
    const hole = { u: [0.3, length - 0.3] satisfies Span, y };

    wall.glaze(glass, hole, { across: 1.05, lit: 0.7 });
    b.use(WHITE);
    wall.row(hole.u, y, 0.13, (length - 0.68) / 4, 0.08);
  }

  for (const y of [0.4, 4.1, 7.55, 11]) {
    b.use(WHITE);
    wall.block([0, length], [y - 0.36, y], 0.7);
    b.use(RAIL);
    wall.block([0.1, length - 0.1], [y + 0.14, y + 1.1], 0.62, 0.56);
    b.use(DARK);

    for (let k = 0; k < 5; k++)
      patch(
        wall,
        [0.2, length - 0.2],
        [y + 0.24 + k * 0.17, y + 0.3 + k * 0.17],
        0.625
      );

    b.use(WHITE);

    for (const u of [0.1, length / 2 - 0.05, length - 0.2])
      wall.block([u, u + 0.1], [y, y + 1.14], 0.66, 0.54);
  }

  b.use(WHITE);
  wall.block([0, length], [13.2, 13.92], 0.72);

  // Two white props lean from the ground to the corner of the timber block.
  for (const off of [0, 0.75])
    b.cylinder(
      [-15.2 + off * 0.8, -0.2, -9.6 + off * 0.5],
      [-10.9 + off * 0.5, 10.6, -0.95],
      0.11
    );
}

/** The timber screen: short planks on edge, in stacks, no two alike. */
function screen(b: ModelBuilder) {
  let stack = 0;

  SCREEN.slice(1).forEach((end, i) => {
    const wall = new Elevation(b, SCREEN[i], end);
    const { length } = wall;
    const front = length > 15;

    // Dark walls behind it, round the glass of the three floors.
    b.use(DARK);

    for (const y of front
      ? [
          [DOWN, 3.9],
          [6.1, 7.3],
          [10.1, 11.1],
          [13.4, 15],
        ]
      : [[DOWN, 15]])
      patch(wall, [0, length], [y[0], y[1]], 0.04);

    const stacks = Math.max(1, Math.round(length / 2.05));

    for (let k = 0; k < stacks; k++, stack++) {
      const [l, r] = [(length * k) / stacks, (length * (k + 1)) / stacks];
      const shift = roll(stack * 3 + 1) * 0.3;
      const lean = roll(stack * 7 + 2) * 0.16;

      for (let row = 0; row < 18; row++) {
        const seed = stack * 31 + row * 5;
        const y = 0.75 + shift + row * 0.785 + (roll(seed) - 0.5) * 0.12;
        const tall = 0.32 + roll(seed + 1) * 0.16;
        const out = 0.3 + lean + roll(seed + 2) * 0.24;

        if (y + tall > 15.05) continue;

        b.use(TIMBERS[Math.floor(roll(seed + 3) * 2.999)]);
        wall.block(
          [l + 0.03, r - 0.03 + roll(seed + 4) * 0.14],
          [y, y + tall],
          out,
          out - 0.2
        );
      }

      b.use(DARK);
      wall.block([l, l + 0.07], [0.4, 14.8], 0.28, 0.12, "upright");
    }
  });

  // Dark brick closes the end by the old wharf gates.
  const end = new Elevation(b, [-30.57, 9.61], [-16.54, 15.77]);

  b.use(BRICK);
  patch(end, [0, end.length], [DOWN, 15], 0.04);
  end.block([0, end.length], [14.8, 15.02], 0.1, -0.2);
  b.use(DARK);

  for (const y of [3.9, 7.3, 11.1])
    patch(end, [0, end.length], [y, y + 0.05], 0.045);
}

export const meridianBuilding: Civic = {
  id: "meridianBuilding",
  name: "Meridian Building",
  osm: 250856273,
  site: SITE,
  gone: [
    { outline: cutAway([MAIN[0], MAIN[1]], [0.3, 0.7], 1.2), high: FOOT },
    { outline: cutAway([MAIN[1], MAIN[2]], [-0.7, 0.7], 6.3), high: FOOT },
    { outline: cutAway([MAIN[2], MAIN[3]], [-0.7, 0.7], 3.1), high: FOOT },
    { outline: cutAway(WEST, [-0.5, ENTRY - 27.43], 0.9), high: FOOT },
  ].map((part) => ({ ...part, cut: true })),
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    main(b);
    link(b, glass);
    screen(b);
    groundFloor(b, glass);
    stack(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
