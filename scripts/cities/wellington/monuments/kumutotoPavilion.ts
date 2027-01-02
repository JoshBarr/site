import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Spot } from "./forms";
import { between, Shore } from "./shore";
import type { Monument } from "./types";

// The cedar pavilion at North Kumutoto, by Studio Pacific and Isthmus, 2018: a
// three cornered roof of upright battens that folds down to the ground at its
// south west corner, on two pairs of steel legs, over a long table.
//
// Its plan's off the council's aerial photo of 2025 and its heights are the
// lidar's. How its edges dip and where its legs stand are measured off
// photos by Isthmus and L T McGuinness, and the battens are as big and as far
// apart as in the architects' drawing. Over the roof and under it there's a row
// of slats for every two in life. The seats' places at the table are guesses.

const MIDDLE: Plan = [-17.4, 341];

/** The paving there. */
const GROUND = 2.05;

const SOUTH_WEST: Plan = [-22.3, 336.7];
const SOUTH_EAST: Plan = [-13.1, 332.7];
const NORTH: Plan = [-15.2, 351.9];

const CEDAR = 0x868686;
const WORN = 0x7c7c7c;
const BEHIND = 0x333333;
const STEEL = 0x484848;

/** Battens, and from one to the next. */
const BATTEN = 0.065;
const PITCH = 0.1;

/** Heights by how far along an edge they are, m. */
type Profile = readonly (readonly [along: number, height: number])[];

// East is from its south end, west and south from the corner that's down.
const EAST_TOP: Profile = [
  [0, 7.18],
  [1.3, 7.14],
  [6.1, 6.68],
  [7.3, 6.6],
  [9.1, 6.77],
  [11.8, 7.15],
  [14.5, 7.4],
  [19.4, 7.5],
];

const EAST_FOOT: Profile = [
  [0, 5.95],
  [3.7, 5.43],
  [6.9, 5.07],
  [9, 5.36],
  [13, 5.86],
  [19.4, 6.45],
];

const WEST_TOP: Profile = [
  [0, 6.85],
  [7.1, 7],
  [16.8, 7.5],
];

const WEST_FOOT: Profile = [
  [0, GROUND],
  [4.6, GROUND],
  [7.1, 5.1],
  [16.8, 6.45],
];

const SOUTH_TOP: Profile = [
  [0, 6.85],
  [10.1, 7.18],
];

const SOUTH_FOOT: Profile = [
  [0, GROUND],
  [0.6, GROUND],
  [1.7, 5.25],
  [10.1, 5.95],
];

function read(profile: Profile, at: number) {
  const i = Math.max(
    1,
    profile.findIndex(([own]) => own >= at)
  );

  const [[a, low], [b, high]] = [profile[i - 1], profile[i]];

  return low + ((high - low) * (at - a)) / (b - a);
}

const length = ([a, b]: Plan, [c, d]: Plan) => Math.hypot(c - a, d - b);

export const kumutotoPavilion: Monument = {
  id: "kumutotoPavilion",
  name: "North Kumutoto's pavilion",
  site: Shore.site(MIDDLE),
  // The council has a hut there, with windows.
  gone: [
    {
      outline: [
        [-6.9, 6],
        [3, 10.2],
        [6.4, 10.2],
        [6.4, -12.8],
        [0.6, -12.8],
      ],
      high: 12,
      dark: true,
    },
  ],
  create() {
    const s = new Shore(MIDDLE);
    const { b } = s;
    const at = (p: Plan, h: number) => s.at(p, GROUND, h - GROUND);

    /** One side: battens over what's seen between them. */
    const side = (
      from: Plan,
      to: Plan,
      foot: Profile,
      top: Profile,
      inside: Plan
    ) => {
      const long = length(from, to);
      const [x, y] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
      const turn = (inside[0] - from[0]) * y - (inside[1] - from[1]) * x;
      // The way out from it.
      const [e, n] = turn > 0 ? [-y, x] : [y, -x];

      const place = (u: number, out: number): Plan => [
        from[0] + x * u + e * out,
        from[1] + y * u + n * out,
      ];

      const behind = at(inside, 5);

      const cuts = [
        ...new Set([...foot, ...top].map(([u]) => Math.min(u, long))),
      ];

      cuts.sort((p, q) => p - q);
      s.use(BEHIND);

      cuts.slice(1).forEach((v, i) => {
        const u = cuts[i];

        if (v - u < 0.01) return;
        const [p, q] = [place(u, -0.07), place(v, -0.07)];

        b.quad(
          behind,
          at(p, read(foot, u)),
          at(q, read(foot, v)),
          at(q, read(top, v) - 0.05),
          at(p, read(top, u) - 0.05)
        );
      });

      const count = Math.floor((long - BATTEN) / PITCH);

      for (let k = 0; k <= count; k++) {
        const u = (k * (long - BATTEN)) / count;
        const [low, high] = [read(foot, u), read(top, u)];
        // Each weathers its own way.
        s.use(k % 3 ? (k % 7 ? CEDAR : 0x8e8e8e) : WORN);

        const [p, q, r, t] = [
          place(u, 0),
          place(u + BATTEN, 0),
          place(u + BATTEN, -0.07),
          place(u, -0.07),
        ];

        const middle = at(place(u + BATTEN / 2, -0.04), (low + high) / 2);

        for (const [c, d] of [
          [p, q],
          [q, r],
          [t, p],
        ])
          b.quad(middle, at(c, low), at(d, low), at(d, high), at(c, high));

        b.quad(at(p, 0), at(p, high), at(q, high), at(r, high), at(t, high));
      }
    };

    side(SOUTH_EAST, NORTH, EAST_FOOT, EAST_TOP, SOUTH_WEST);
    side(SOUTH_WEST, NORTH, WEST_FOOT, WEST_TOP, SOUTH_EAST);
    side(SOUTH_WEST, SOUTH_EAST, SOUTH_FOOT, SOUTH_TOP, NORTH);

    const [east, west, south] = [
      length(SOUTH_EAST, NORTH),
      length(SOUTH_WEST, NORTH),
      length(SOUTH_WEST, SOUTH_EAST),
    ];

    const onEast = (u: number): Plan => between(SOUTH_EAST, NORTH, u / east);
    const onWest = (u: number): Plan => between(SOUTH_WEST, NORTH, u / west);

    const onSouth = (u: number): Plan =>
      between(SOUTH_WEST, SOUTH_EAST, u / south);

    // The roof and what's under it, across from the west side to the east's.
    const rows = 60;

    /** Both ends of a line across it, `t` of the way to the north corner. */
    const across = (t: number, top: boolean): [Vec, Vec] => {
      const [u, v] = [t * west, t * east];

      if (top)
        return [
          at(onWest(u), read(WEST_TOP, u) - 0.06),
          at(onEast(v), read(EAST_TOP, v) - 0.06),
        ];

      // It starts from where the folded corner comes up to it.
      const start = Math.max(1.7 * (1 - u / 7.1), 0);
      const p = between(onWest(u), onEast(v), start / south);
      const h = u < 7.1 ? 5.25 - (0.15 * u) / 7.1 : read(WEST_FOOT, u);

      return [at(p, h + 0.05), at(onEast(v), read(EAST_FOOT, v) + 0.05)];
    };

    for (const top of [true, false]) {
      const way = top ? 1 : -1;
      const over = (p: Vec, by: number): Vec => [p[0], p[1] + by * way, p[2]];

      for (let i = 0; i < rows; i++) {
        const [a, c] = across(i / rows, top);
        const [d, f] = across((i + 1) / rows, top);
        const inside = over(a, -5);
        s.use(BEHIND);
        b.quad(inside, a, c, f, d);

        // A slat on each half.
        for (const from of [0.08, 0.58]) {
          const line = (t: number) =>
            [
              [a, d],
              [c, f],
            ].map(([p, q]): Vec => [
              p[0] + (q[0] - p[0]) * t,
              p[1] + (q[1] - p[1]) * t,
              p[2] + (q[2] - p[2]) * t,
            ]);

          const [[p, q], [r, t]] = [line(from), line(from + 0.3)];
          s.use((i + (from > 0.5 ? 1 : 0)) % 3 ? CEDAR : WORN);
          b.quad(
            inside,
            over(p, 0.06),
            over(q, 0.06),
            over(t, 0.06),
            over(r, 0.06)
          );

          const mid: Vec = [
            (p[0] + t[0]) / 2,
            (p[1] + t[1]) / 2,
            (p[2] + t[2]) / 2,
          ];

          b.quad(mid, p, q, over(q, 0.06), over(p, 0.06));
          b.quad(mid, r, t, over(t, 0.06), over(r, 0.06));
        }
      }
    }

    // Inside the folded corner: the battens' ends, up a slope from the ground.
    const [low, lowSouth] = [onWest(4.6), onSouth(0.6)];
    const [high, highSouth] = [onWest(7.1), onSouth(1.7)];

    const slats = 44;
    const inside = at(SOUTH_WEST, 5.5);

    for (let k = 0; k < slats; k++) {
      const up = (t: number): [Vec, Vec] => [
        at(between(low, lowSouth, t), GROUND - 0.1),
        at(between(high, highSouth, t), 5.1 + 0.15 * t),
      ];

      const [[p, q], [r, t], [u, v]] = [
        up(k / slats),
        up((k + 0.62) / slats),
        up((k + 1) / slats),
      ];

      s.use(k % 3 ? 0x707070 : 0x666666);
      b.quad(inside, p, q, t, r);
      s.use(BEHIND);
      b.quad(inside, r, t, v, u);
    }

    // Steel over the roof, in lines along it and across.
    s.use(0xa4a4a4);

    for (const t of [0.04, 0.27, 0.5, 0.73, 0.94]) {
      const start = onSouth(t * south);
      // Square with the west side, till it comes to the east one.
      const end = between(NORTH, SOUTH_EAST, t);
      const u = (1 - t) * east;
      const first = at(start, read(SOUTH_TOP, t * south) + 0.03);
      const last = at(end, read(EAST_TOP, u) + 0.03);

      // It follows the roof's dip.
      const bends = [0, 0.25, 0.5, 0.75, 1].map((k): Vec => {
        const p = between(start, end, k);
        const v = (k * (1 - t) * west) / west;
        const [a, c] = across(Math.min(v, 1), true);

        const far =
          length(p, onWest(v * west)) / Math.max((1 - v) * south, 0.1);

        const h = a[1] + (c[1] - a[1]) * Math.min(far, 1) + 0.09;

        return k === 0 ? first : k === 1 ? last : [at(p, 0)[0], h, at(p, 0)[2]];
      });

      bends.slice(1).forEach((q, i) => s.beam(bends[i], q, 0.07, 0.04));
    }

    for (const v of [0.22, 0.46, 0.7]) {
      const [p, q] = across(v, true);
      s.beam([p[0], p[1] + 0.09, p[2]], [q[0], q[1] + 0.09, q[2]], 0.05, 0.03);
    }

    // Two pairs of legs, each from one foot.
    for (const [foot, tops] of [
      [
        2.55,
        [
          [2.55, 5.62],
          [0.4, 5.9],
        ],
      ],
      [
        14.3,
        [
          [14.3, 6],
          [12.75, 5.85],
        ],
      ],
    ] as const)
      for (const [i, [u, h]] of tops.entries()) {
        const stand = onEast(foot - (i ? 0.16 : -0.06));

        const inward = (p: Plan, by: number): Plan => [
          p[0] - by,
          p[1] - by * 0.1,
        ];

        s.use(i ? STEEL : 0x404040);
        s.beam(
          at(inward(stand, 0.62), GROUND - 0.2),
          at(inward(onEast(u), 0.62), h + 0.15),
          0.15,
          0.2
        );
      }

    table(s, at);

    return s.build();
  },
};

/** The long table, and the seats both sides of it. */
function table(s: Shore, at: (p: Plan, h: number) => Vec) {
  const [from, to]: [Plan, Plan] = [
    [-16.55, 336.2],
    [-17.45, 346.5],
  ];

  const long = length(from, to);

  const bearing =
    (Math.atan2(to[0] - from[0], to[1] - from[1]) * 180) / Math.PI;

  const t = new Spot(s.b, { at: at(from, GROUND), facing: bearing });

  // Concrete, with a solid end to the south and blocks under the rest.
  t.use(0xa0a0a0).block([-0.5, 0.64, 0], [0.5, 0.76, long]);
  t.use(0x8c8c8c).block([-0.48, -0.1, 0.02], [0.48, 0.64, 0.9]);

  for (const z of [3.1, 5.6, 8.1])
    t.use(0x6e6e6e).block([-0.3, -0.1, z], [0.3, 0.64, z + 0.6]);

  for (const x of [-1.05, 1.05])
    for (const [i, z] of [0.9, 2.5, 4.1, 5.7, 7.3, 8.9].entries()) {
      // One of them's yellow.
      t.use(x > 0 && i === 3 ? 0xb4b4b4 : 0x3e3e3e);
      t.block([x - 0.24, -0.1, z - 0.62], [x + 0.24, 0.43, z + 0.62]);
    }
}
