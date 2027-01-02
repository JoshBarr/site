import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { byFoxglove as at, fromFoxglove } from "../waterfront/foxglove";
import { between, chance, planks, Shore, UNDER } from "./shore";
import type { Monument } from "./types";

// The boards between Foxglove's verandah and the water on Queens Wharf: a
// landing at each end, a ramp and steps down from both to a low terrace, heavy
// timbers along its edge and a ledge under them. South of the bridge, the bank
// has timbers to sit on and three steel balls.
//
// The plan's off the council's aerial photo of 2025 and the heights off its
// lidar. The rails, the mesh, the timbers and the balls are from the venue's
// own photo. What's under the boards and how the rails are fixed are guesses.

const MIDDLE = at(20.5, -3);

/** The landing to the south, level with the verandah, and the terrace. */
const HIGH = 2.235;
const LOW = 1.38;
const BANK = 2.03;

const FACE = 0x8a8a8a;
const SHADE = 0x404040;
const STEEL = 0x4a4a4a;
const RAIL = 0x9a9a9a;
const BLOCK = 0x6e6e6e;

type Span = readonly [from: number, to: number];

/** Across the boards, from the verandah out. */
const LEDGE = 18.62;
const RAMP = 20.5;
const INNER = 22.85;
const EDGE = 23.2;
const OUTER = 23.75;

/** A patch on the building's own axes, whose first side runs north. */
const patch = ([l, r]: Span, [s, n]: Span): [Plan, Plan, Plan, Plan] => [
  at(l, s),
  at(l, n),
  at(r, n),
  at(r, s),
];

/** A height that goes evenly from one place to another, along the sheds. */
const slope =
  ([from, low]: Span, [to, high]: Span) =>
  (p: Plan) =>
    low +
    (high - low) *
      Math.min(Math.max((fromFoxglove(p)[1] - from) / (to - from), 0), 1);

/** The paved deck across to the promenade, which the port's wharves draw. */
const paved = (p: Plan) =>
  1.97 + (0.25 * Math.max(fromFoxglove(p)[0] - 12.5, 0)) / 15.4;

const rampSouth = slope([-13.1, HIGH], [-2, LOW]);
const rampNorth = slope([13, LOW], [18.25, 2.11]);

function landings(s: Shore, any: () => number) {
  planks(s, patch([18.25, EDGE], [-18.3, -13.1]), HIGH, any);

  // Down to the paving by the funnel, and to the foot of the bridge.
  for (const [u, v, low] of [
    [[11.85, 15], [-18.1, -17.15], 2.14],
    [[15, 20.6], [-20.2, -17.15], 2.14],
  ] satisfies [Span, Span, number][])
    planks(s, patch(u, v), slope([v[0], low], [v[1], HIGH]), any);

  planks(
    s,
    patch([20.6, 22.35], [-21.2, -18.3]),
    (p) => {
      const t = (fromFoxglove(p)[0] - 20.6) / 1.75;
      const own = slope([-21.2, 2.03], [-18.3, HIGH])(p);

      return own + (HIGH - own) * t;
    },
    any,
    0.3,
    0.12
  );

  // The one to the north is on the paved deck's own slope.
  planks(s, patch([14.4, LEDGE], [16.75, 18.25]), paved, any);
  planks(
    s,
    patch([14.4, EDGE], [18.25, 18.95]),
    (p) => paved(p) + 0.03,
    any,
    0.235
  );
}

function terrace(s: Shore, any: () => number) {
  planks(s, patch([RAMP, INNER], [-11.4, -2]), LOW, any);
  planks(s, patch([LEDGE, INNER], [-2, 13]), LOW, any);
  planks(s, patch([RAMP, INNER], [13, 16.5]), LOW, any);
  planks(s, patch([LEDGE, RAMP], [-13.1, -2]), rampSouth, any);
  planks(s, patch([LEDGE, RAMP], [13, 18.25]), rampNorth, any);

  s.steps(
    [at(RAMP, -11.4), at(INNER, -11.4)],
    [at(RAMP, -13.1), at(INNER, -13.1)],
    [LOW, HIGH],
    5,
    { foot: 1.2, nose: 0xa8a8a8 },
    0x7c7c7c
  );
  s.steps(
    [at(RAMP, 16.5), at(INNER, 16.5)],
    [at(RAMP, 18.25), at(INNER, 18.25)],
    [LOW, 2.13],
    4,
    { foot: 1.2, nose: 0xa8a8a8 },
    0x7c7c7c
  );

  // The side of each ramp, and the concrete the verandah's on.
  for (const [[from, to], top] of [
    [[-13.1, -2], rampSouth],
    [[13, 18.25], rampNorth],
  ] satisfies [Span, (p: Plan) => number][]) {
    const line = [at(RAMP, from), at(RAMP, to)];

    s.use(FACE).bar(
      line,
      [-0.06, 0.06],
      [LOW - 0.1, (i) => top(line[i]) + 0.03]
    );
  }

  s.deck(
    patch([18.1, LEDGE], [-17, 16.75]),
    HIGH - 0.01,
    { foot: 1.1, side: FACE },
    0x9a9a9a
  );

  // The timbers along its edge, with a ledge a step down from them.
  const count = 10;
  const long = (16.5 + 11.4) / count;

  for (let i = 0; i < count; i++) {
    const [a, b] = [-11.4 + i * long + 0.02, -11.4 + (i + 1) * long - 0.02];
    const middle = (INNER + EDGE) / 2;

    s.use(i % 2 ? BLOCK : 0x767676).beam(
      s.at(at(middle, a), LOW, -0.13),
      s.at(at(middle, b), LOW, -0.13),
      EDGE - INNER,
      0.36
    );
  }

  s.use(SHADE).bar(
    [at(INNER + 0.1, -11.4), at(INNER + 0.1, 18.25)],
    [0, 0.05],
    [UNDER, LOW - 0.1]
  );

  for (const [u, tone] of [
    [EDGE + 0.1, 0x787878],
    [EDGE + 0.4, 0x6a6a6a],
  ])
    s.use(tone).beam(
      s.at(at(u, -11.4), LOW, -0.5),
      s.at(at(u, 18.2), LOW, -0.5),
      0.28,
      0.2
    );

  s.use(0x5a5a5a);

  for (let v = -10.6; v < 18; v += 2.4)
    s.post(at(OUTER - 0.25, v), UNDER, (LOW - UNDER) * 1.15 - 0.6, 0.26);
}

/** The landing's side to the water: boards on end, and mesh over them. */
function side(s: Shore) {
  const top = (v: number) =>
    v < -13.1 ? HIGH : HIGH + ((LOW - HIGH) * (v + 13.1)) / 1.7;

  const [from, to] = [-18.3, -11.4];
  const count = 23;

  for (let i = 0; i < count; i++) {
    const [a, b] = [i, i + 1].map((k) => from + ((to - from) * k) / count);

    s.use([0x5e5e5e, 0x686868, 0x565656][i % 3]).bar(
      [at(EDGE, a), at(EDGE, b)],
      [-0.03, 0.05],
      [UNDER, (k) => top(k ? b : a) - 0.02]
    );
  }

  const line = [-18.2, -13.1, -11.35];

  const mesh = {
    gap: 1,
    tall: 1.12,
    rails: Array.from({ length: 10 }, (_, i) => 0.08 + i * 0.105),
    thick: 0.02,
  };

  const own = line.map((v) => at(EDGE + 0.04, v));
  const heights = line.map(top);

  s.use(0xb0b0b0).railing(own, (i) => heights[i], mesh);
  s.use(STEEL).railing(own, (i) => heights[i], {
    gap: 1,
    tall: 1.14,
    rails: [1.12],
    thick: 0.05,
  });
}

function rails(s: Shore) {
  // Along the concrete by the verandah, on flat posts with wires.
  const guard = [at(18.42, -17), at(18.42, 16.6)];

  s.use(STEEL).railing(guard, HIGH, {
    gap: 1.85,
    tall: 1,
    rails: [],
    thick: 0.09,
  });
  s.use(STEEL).railing(guard, HIGH, {
    gap: 40,
    rails: [0.18, 0.36, 0.54, 0.72, 0.88],
    thick: 0.014,
  });
  s.use(RAIL).railing(guard, HIGH, { gap: 40, rails: [1.03], thick: 0.055 });

  for (const [line, top] of [
    [[at(RAMP, -12.9), at(RAMP, -2)], rampSouth],
    [[at(RAMP, 13), at(RAMP, 18.1)], rampNorth],
  ] satisfies [Plan[], (p: Plan) => number][])
    s.use(STEEL).railing(line, (i) => top(line[i]), {
      gap: 1.8,
      tall: 0.95,
      rails: [0.95],
      thick: 0.055,
    });

  // And down both flights of steps.
  for (const [line, heights] of [
    [
      [at(20.95, -13.7), at(20.95, -13.1), at(20.95, -11.3)],
      [HIGH, HIGH, LOW],
    ],
    [
      [at(21.7, 18.7), at(21.7, 18.25), at(21.7, 16.3)],
      [2.14, 2.14, LOW],
    ],
  ] satisfies [Plan[], number[]][])
    s.use(STEEL).railing(line, (i) => heights[i], {
      gap: 1.8,
      tall: 0.95,
      rails: [0.95],
      thick: 0.055,
    });
}

/** The bridge's kerbs, and the bank to the south of it. */
function bank(s: Shore) {
  for (const v of [-18.5, -21.1])
    s.use(0x828282).beam(
      s.at(at(22.35, v), HIGH, 0.1),
      s.at(at(31, v), HIGH, 0.1),
      0.3,
      0.26
    );

  s.deck(
    patch([18.8, 23.5], [-27.4, -21.25]),
    BANK,
    { foot: UNDER, side: 0x8e8e8e },
    0x868686
  );

  for (const [from, to] of [
    [-26.9, -24.3],
    [-24.2, -21.5],
  ]) {
    s.use(0x626262);

    for (const v of [from + 0.4, to - 0.4])
      s.beam(s.at(at(23.25, v), BANK, 0), s.at(at(23.25, v), BANK, 0.14), 0.26);

    s.use(BLOCK).beam(
      s.at(at(23.25, from), BANK, 0.31),
      s.at(at(23.25, to), BANK, 0.31),
      0.38,
      0.34
    );
  }

  const radius = 0.46;

  for (const v of [-22.7, -24.8, -26.9]) {
    const ring = (turn: number): Vec[] => {
      const wide = Math.cos(turn) * radius;

      return Array.from({ length: 16 }, (_, i) => {
        const way = (i / 16) * Math.PI * 2;

        return s.at(
          between(
            at(22.5, v),
            at(22.5 + Math.cos(way), v + Math.sin(way)),
            wide
          ),
          BANK,
          radius * (1 + Math.sin(turn)) - 0.02
        );
      });
    };

    s.use(0x707070);
    s.b.loft([-1.4, -1, -0.6, -0.2, 0.2, 0.6, 1, 1.4].map(ring));
    s.use(0x3a3a3a);
    s.b.loft(
      [-0.035, 0.035].map((turn) =>
        ring(turn).map(([x, y, z]): Vec => {
          const [cx, , cz] = s.at(at(22.5, v), BANK);

          return [cx + (x - cx) * 1.01, y, cz + (z - cz) * 1.01];
        })
      ),
      { caps: false }
    );
  }
}

export const foxgloveWalk: Monument = {
  id: "foxgloveWalk",
  name: "the boards by 33 Queens Wharf",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const any = chance(73);
    landings(s, any);
    terrace(s, any);
    side(s);
    rails(s);
    bank(s);

    return s.build();
  },
};
