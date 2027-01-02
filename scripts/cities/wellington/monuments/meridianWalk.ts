import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import {
  COLUMNS,
  GLASS,
  inHarbour,
  outNorth,
  STACK,
  walkAt,
} from "../waterfront/meridian";
import { between, chance, clip, PALE, Shore, UNDER } from "./shore";
import type { Monument } from "./types";

// The walk round the Meridian building at Kumutoto, which goes under its upper
// floors: paving along the north end, with walls to sit on and steps and
// landings down to the stream's mouth, boards along the harbour's side over a
// bank of rocks, and the timber bridge between them and the promenade.
//
// The plan's off the council's aerial photo of 2025 and the heights off its
// lidar. What's under the building is from a photo the user took from the
// water and from Studio Pacific's own. How deep the slabs are, the bridge's
// beams and piles, and how the landings are held up are guesses.

const MIDDLE: Plan = [-3, 304];

const FLOOR = 2.08;

/** The tops of the walls to sit on, and of each level down from there. */
const SEAT = 2.53;
const UPPER = 1.95;
const BLOCK = 1.68;
const MID = 1.63;
const BOARDS = 1.17;
const LOW = 0.74;

const FACE = 0x8c8c8c;
const WET = 0x6a6a6a;
const SHADE = 0x404040;
const NOSE = 0xc8c8c8;
const STEEL = 0x4c4c4c;
const PAVING = [0x7c7c7c, 0x868686, 0x767676, 0x8a8a8a, 0x808080];
const PLANKS = [0x7c7c7c, 0x747474, 0x828282, 0x6e6e6e, 0x868686, 0x787878];

type Span = readonly [from: number, to: number];

/** Level ground along the north side, and out from it. */
const patch = ([l, r]: Span, [near, far]: Span): Plan[] => [
  outNorth(l, near),
  outNorth(r, near),
  outNorth(r, far),
  outNorth(l, far),
];

/** A slab, and what holds it up set back under its edge. */
function slab(
  s: Shore,
  [l, r]: Span,
  [near, far]: Span,
  top: number,
  { thick = 0.15, back = 0.12, tone = PALE } = {}
) {
  s.deck(patch([l, r], [near, far]), top, { foot: top - thick }, tone);
  s.use(SHADE).soffit(patch([l, r], [near, far]), top - thick, 0);
  s.deck(
    patch([l + back, r - back], [near, far - back]),
    top - thick,
    { foot: UNDER, side: top > 1 ? FACE : WET },
    SHADE
  );
}

/** Boards across a strip, from one end to the other. */
function planks(
  s: Shore,
  ring: readonly [Plan, Plan, Plan, Plan],
  top: number | ((p: Plan) => number),
  any: () => number,
  wide = 0.3
) {
  const [a, b, c, d] = ring;
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const count = Math.round(long / wide);

  const under = (p: Plan) => (top instanceof Function ? top(p) : top) - 0.02;
  s.deck([...ring], under, {}, SHADE);

  for (let i = 0; i < count; i++) {
    const [t, u] = [(i + 0.03) / count, (i + 0.97) / count];
    s.deck(
      [between(a, b, t), between(a, b, u), between(d, c, u), between(d, c, t)],
      top,
      {},
      PLANKS[Math.floor(any() * PLANKS.length)]
    );
  }
}

/** The concrete the bridge starts from: its west edge, then the bridge's. */
const SILL: [Plan, Plan, Plan, Plan] = [
  [4.4, 302.6],
  inHarbour(45.5, 2.5),
  inHarbour(45.5, 1.45),
  [5.5, 302.1],
];

/** The paving, as far in as the glass and the concrete under the corner. */
function paving(s: Shore) {
  const ring: Plan[] = [
    outNorth(-0.1, 3.9),
    outNorth(23.6, 4.2),
    SILL[0],
    SILL[1],
    inHarbour(45.5, 6.6),
    GLASS[2],
    between(GLASS[2], GLASS[3], 0.5),
    outNorth(7.3, -4.2),
    between(STACK.foot[0], STACK.foot[3], 0.1),
    between(STACK.foot[1], STACK.foot[2], 0.1),
  ];

  // The bands it's laid in run north, whichever way the building faces.
  const edges = [-30, -16.4, -13.6, -9.7, -7.4, -3.6, -0.9, 2.6, 30];

  const band = ([e, n]: Plan) => e - (n - 305) * 0.06;

  edges.slice(1).forEach((to, i) => {
    const part = clip(
      clip(ring, (p) => band(p) - edges[i]),
      (p) => to - band(p)
    );

    if (part.length < 3) return;
    s.deck(part, walkAt, {}, PAVING[i % PAVING.length]);
  });

  // Its edges, where there's no wall: by the square, and at the bridge.
  s.use(FACE);
  s.bar(
    [outNorth(-0.1, 3.9), outNorth(-0.1, 0)],
    [-0.02, 0.1],
    [1.2, (i) => walkAt(outNorth(-0.1, i ? 0 : 3.9)) + 0.004]
  );
}

/** The two walls to sit on, and everything from there to the water. */
function terraces(s: Shore) {
  const any = chance(5);

  // Each is a long slab over a face that's set back from it.
  for (const [l, r] of [
    [0.6, 6.6],
    [8.4, 23.8],
  ] satisfies Span[]) {
    s.deck(
      patch([l + 0.05, r - 0.05], [4.1, 4.75]),
      SEAT - 0.16,
      { foot: UNDER, side: 0x848484 },
      SHADE
    );
    s.deck(patch([l, r], [4, 4.85]), SEAT, { foot: SEAT - 0.16 }, PALE);
    s.use(SHADE).soffit(patch([l, r], [4, 4.85]), SEAT - 0.16, 0);
    // Where one length of it meets the next.
    s.use(0x777777);

    for (let u = l + 3; u < r - 1; u += 3)
      s.beam(
        s.at(outNorth(u, 4), SEAT, 0),
        s.at(outNorth(u, 4.85), SEAT, 0),
        0.02,
        0.01
      );
  }

  // The ledge past the end of the longer one, over the bridge.
  s.deck(
    patch([23.5, 25.3], [3.3, 4.95]),
    2.02,
    { foot: UNDER, side: 0x989898 },
    PALE
  );
  s.deck(
    patch([8.4, 23.6], [4.75, 4.95]),
    1.9,
    { foot: UNDER, side: 0x989898 },
    PALE
  );

  // West of the gap: a level to walk along, then steps down off the stream's
  // own walk to the boards.
  slab(s, [0.5, 6.6], [4.7, 5.6], 2.05);
  s.deck(
    patch([0.55, 1.6], [5.4, 6.55]),
    1.54,
    { foot: UNDER, side: FACE },
    0x848484
  );
  s.steps(
    [outNorth(2.6, 5.45), outNorth(2.6, 6.55)],
    [outNorth(1.55, 5.45), outNorth(1.55, 6.55)],
    [BOARDS, 1.54],
    3,
    { foot: 0.9, nose: NOSE },
    0x8a8a8a
  );

  // The stream's walk comes round to the top of those, past its own steps.
  s.deck(
    [
      [-18, 316],
      [-14.1, 315.85],
      outNorth(0.85, 7.4),
      outNorth(0.85, 6.5),
      outNorth(0.55, 5.4),
      [-15.5, 313.6],
      [-18.2, 314.8],
    ],
    1.535,
    { foot: UNDER, side: FACE },
    0x808080
  );
  s.use(STEEL).railing(
    [
      [-18.95, 313.35],
      [-18.45, 314.75],
    ],
    (i) => (i ? 1.54 : 2.05),
    { gap: 3, tall: 0.95, rails: [0.95], thick: 0.06 }
  );

  // Through the gap, to a slab that's a seat from the boards.
  s.steps(
    [outNorth(6.6, 5.9), outNorth(8.4, 5.9)],
    [outNorth(6.6, 4.75), outNorth(8.4, 4.75)],
    [BLOCK, walkAt(outNorth(7.5, 4))],
    3,
    { foot: UNDER, nose: NOSE },
    0x8a8a8a
  );
  s.deck(patch([6.5, 8.5], [3.8, 4.75]), walkAt, { foot: 1.2 }, 0x868686);
  slab(s, [6.35, 9.1], [5.85, 6.75], BLOCK, { thick: 0.2 });

  // East of it: a level with boards let into it, two steps, a landing, and
  // wide slabs down to the water.
  slab(s, [8.4, 12.7], [4.7, 6.05], UPPER);
  planks(
    s,
    [
      outNorth(9, 5),
      outNorth(12.2, 5),
      outNorth(12.2, 5.95),
      outNorth(9, 5.95),
    ],
    UPPER + 0.025,
    any
  );
  s.steps(
    [outNorth(13.4, 4.9), outNorth(13.4, 6.05)],
    [outNorth(12.6, 4.9), outNorth(12.6, 6.05)],
    [MID, UPPER],
    2,
    { foot: UNDER, nose: NOSE },
    0x8a8a8a
  );
  slab(s, [13.35, 18.3], [4.7, 6.1], MID);

  for (const [i, [l, r]] of [
    [18, 19.1],
    [18.8, 19.95],
    [19.6, 20.8],
  ].entries())
    slab(s, [l, r], [4.7, 6.35 + i * 0.12], MID - 0.222 * (i + 1), {
      thick: 0.13,
      back: 0.1,
    });

  // Boards nearer the water, all along, on a concrete wall.
  s.deck(
    patch([0.9, 17.1], [5.2, 7.25]),
    BOARDS - 0.16,
    { foot: UNDER, side: FACE },
    SHADE
  );
  planks(
    s,
    [
      outNorth(0.85, 5.5),
      outNorth(15.6, 5.5),
      outNorth(15.6, 7.4),
      outNorth(0.85, 7.4),
    ],
    BOARDS,
    any
  );
  s.use(0x6a6a6a).bar(
    [outNorth(0.85, 7.4), outNorth(15.6, 7.4)],
    [0, 0.05],
    [BOARDS - 0.14, BOARDS],
    [0, -0.005]
  );
  s.use(SHADE).soffit(patch([0.85, 15.6], [7.2, 7.4]), BOARDS - 0.14, 0);
  s.deck(
    patch([15.6, 16.4], [5.5, 7.4]),
    BOARDS,
    { foot: UNDER, side: FACE },
    PALE
  );
  s.steps(
    [outNorth(17.2, 5.9), outNorth(17.2, 7.4)],
    [outNorth(16.4, 5.9), outNorth(16.4, 7.4)],
    [LOW, BOARDS],
    2,
    { foot: UNDER, nose: NOSE },
    0x8a8a8a
  );

  // The two landings just over the water, each held up well back from its edge.
  for (const [ring, post] of [
    [patch([3.4, 11.5], [7.2, 8.5]), patch([4.4, 10.5], [7, 7.9])],
    [
      [
        ...patch([14.7, 23.6], [4.9, 8.5]).slice(1),
        outNorth(14.7, 7.2),
        outNorth(17, 7.2),
        outNorth(17, 4.9),
      ],
      patch([15.7, 22.4], [4.9, 7.7]),
    ],
  ]) {
    s.deck(ring, LOW, { foot: LOW - 0.26, side: 0x858585 }, 0x8e8e8e);
    s.use(SHADE).soffit(ring, LOW - 0.26, 0);
    s.deck(post, LOW - 0.27, { foot: UNDER, side: 0x505050 }, SHADE);
  }
}

/** Boards under the building, seats along their edge, and its beam. */
function boardwalk(s: Shore) {
  const any = chance(19);
  const [from, to, edge] = [-0.1, 45.5, 1.85];

  planks(
    s,
    [
      inHarbour(from, edge),
      inHarbour(to, edge),
      inHarbour(to, 6.6),
      inHarbour(from, 6.6),
    ],
    FLOOR,
    any
  );

  s.use(0x9a9a9a).bar(
    [inHarbour(from, edge), inHarbour(to, edge)],
    [0, 0.4],
    [FLOOR - 0.38, FLOOR],
    [0, 0.03]
  );
  // What's behind the rocks, in the dark.
  s.use(0x2c2c2c).bar(
    [inHarbour(from, 2.6), inHarbour(to, 2.6)],
    [0, 0.05],
    [UNDER, FLOOR - 0.1]
  );
  s.use(SHADE).soffit(
    [
      inHarbour(from, 1.45),
      inHarbour(to, 1.45),
      inHarbour(to, 2.6),
      inHarbour(from, 2.6),
    ],
    FLOOR - 0.38,
    0
  );

  // A bracket under it by each column.
  s.use(0x8a8a8a);

  for (const along of COLUMNS)
    if (along < to)
      s.deck(
        [
          inHarbour(along - 0.32, 1.5),
          inHarbour(along + 0.32, 1.5),
          inHarbour(along + 0.32, 2.6),
          inHarbour(along - 0.32, 2.6),
        ],
        FLOOR - 0.3,
        { foot: FLOOR - 0.62 }
      );

  const benches = 13;
  const pitch = (to - 3.6) / benches;

  for (let i = 0; i < benches; i++) {
    const [l, r] = [3.4 + i * pitch, 3.4 + (i + 1) * pitch - 0.35];

    for (const [near, tone] of [
      [2.02, 0x6c6c6c],
      [2.31, 0x747474],
    ])
      s.use(tone).beam(
        s.at(inHarbour(l, near + 0.13), FLOOR, 0.38),
        s.at(inHarbour(r, near + 0.13), FLOOR, 0.38),
        0.27,
        0.12
      );
    s.use(STEEL);

    for (const u of [l + 0.35, r - 0.35])
      s.beam(
        s.at(inHarbour(u, 2.3), FLOOR, 0),
        s.at(inHarbour(u, 2.3), FLOOR, 0.33),
        0.09,
        0.4
      );
  }
}

/** The ground along the quay's side, in to the glass. */
function quaySide(s: Shore) {
  const ring: Plan[] = [
    [-37.9, 264.95],
    [-12.75, 253.37],
    inHarbour(-0.1, 1.45),
    inHarbour(1.6, 1.45),
    inHarbour(1.6, 6.6),
    GLASS[0],
  ];

  s.deck(
    ring,
    ([e]) => 2.28 - 0.2 * Math.min(Math.max((e + 37) / 20, 0), 1),
    { foot: 0.6, side: FACE },
    0x7e7e7e
  );
}

/** Over to the promenade: boards on heavy beams, and a kerb on one side. */
function bridge(s: Shore) {
  const any = chance(41);

  const [southWest, northWest] = [SILL[2], SILL[3]];

  const [southEast, northEast]: Plan[] = [
    [11.4, 292.9],
    [13.6, 299],
  ];

  // Up to where the promenade's deck is drawn.
  const long = Math.hypot(
    northEast[0] - northWest[0],
    northEast[1] - northWest[1]
  );

  const top = ([e, n]: Plan) =>
    FLOOR +
    (0.16 *
      ((e - northWest[0]) * (northEast[0] - northWest[0]) +
        (n - northWest[1]) * (northEast[1] - northWest[1]))) /
      long ** 2;

  planks(s, [northWest, northEast, southEast, southWest], top, any, 0.26);
  s.deck(SILL, FLOOR, { foot: 1.5 }, 0xa2a2a2);

  const side = (a: Plan, b: Plan) => {
    s.use(0x8e8e8e).bar(
      [a, b],
      [-0.08, 0.14],
      [(i) => top(i ? b : a) - 0.24, (i) => top(i ? b : a) + 0.01]
    );
  };

  side(southWest, southEast);
  side(northWest, northEast);

  s.use(SHADE).soffit(
    [northWest, northEast, southEast, southWest],
    FLOOR - 0.22,
    0
  );

  // Joists, and the beams they lie on.
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;

    const [a, b] = [
      between(northWest, northEast, t),
      between(southWest, southEast, t),
    ];

    s.use(0x5c5c5c).beam(
      s.at(a, FLOOR, -0.34),
      s.at(b, FLOOR, -0.34),
      0.22,
      0.2
    );
  }

  for (const t of [0.04, 0.5, 0.96])
    s.use(0x666666).beam(
      s.at(between(northWest, southWest, t), FLOOR, -0.62),
      s.at(between(northEast, southEast, t), FLOOR, -0.62),
      0.3,
      0.34
    );

  // A timber kerb, on the side by the steps.
  const [a, b] = [
    between(northWest, northEast, 0.07),
    between(northWest, northEast, 0.97),
  ];

  s.use(0x707070).beam(s.at(a, top(a), 0.1), s.at(b, top(b), 0.1), 0.22, 0.24);

  s.b.sides = 7;
  s.use(0x484848);

  for (const t of [0.3, 0.78])
    for (const u of [0.06, 0.5, 0.94]) {
      const p = between(
        between(northWest, northEast, t),
        between(southWest, southEast, t),
        u
      );

      s.b.cylinder(s.at(p, UNDER), s.at(p, FLOOR, -0.45), 0.17);
    }
}

const walk: Monument = {
  id: "meridianWalk",
  name: "the walk round the Meridian building",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    paving(s);
    terraces(s);
    bridge(s);

    return s.build();
  },
};

const boards: Monument = {
  id: "meridianBoards",
  name: "the boards under the Meridian building",
  site: Shore.site([-9, 276]),
  create() {
    const s = new Shore([-9, 276]);
    boardwalk(s);
    quaySide(s);

    return s.build();
  },
};

const rocks: Monument = {
  id: "meridianRocks",
  name: "the rocks by the Meridian building",
  site: Shore.site([-3, 276]),
  create() {
    const s = new Shore([-3, 276]);
    s.rocks([inHarbour(46.4, 1.9), inHarbour(24, 1.9), inHarbour(-1, 1.9)], {
      wide: 5,
      top: 1.5,
      size: 0.85,
      toe: 3,
      seed: 53,
    });

    return s.build();
  },
};

/** North to south: what's round and under the Meridian building. */
export const meridianWalk: readonly Monument[] = [walk, boards, rocks];
