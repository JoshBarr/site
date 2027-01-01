import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";

// Two sculptures on Lambton Quay's corners. "Rūaumoko", by Ralph Hotere and
// Mary McFarlane, 1998: columns off the old State Fire building, one standing
// and one fallen, at Stout Street. And "Shells", two big ribbed ones on edge
// with long ones at their feet, at Waring Taylor Street.
//
// The columns' sizes are publicart.nz's and their places the council's aerial
// photo's of 2025; what both look like is off photos on Wikimedia Commons.
// Guessed: how Shells is turned to ten degrees or so, and its sizes to 20 cm,
// by the people going past. The column's letters are left off, and so is the
// small upper half of the fallen one, which no photo places.

const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const unit = (v: Vec): Vec => {
  const long = Math.hypot(...v);

  return [v[0] / long, v[1] / long, v[2] / long];
};

/** Something turned on a lathe: how far along it, how wide, how deep it's fluted. */
function turned(
  s: Shore,
  from: Vec,
  way: Vec,
  profile: readonly (readonly [at: number, r: number, flute?: number])[],
  sides = 40
) {
  const axis = unit(way);
  const u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(axis, u);

  s.b.loft(
    profile.map(([at, r, flute = 0]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = (i / sides) * Math.PI * 2;
        const own = r * (i % 2 ? 1 - flute : 1);
        const [c, d] = [Math.cos(angle) * own, Math.sin(angle) * own];

        return [
          from[0] + axis[0] * at + u[0] * c + v[0] * d,
          from[1] + axis[1] * at + u[1] * c + v[1] * d,
          from[2] + axis[2] * at + u[2] * c + v[2] * d,
        ];
      })
    )
  );
}

/** Where on the corner, and the drawn footpath there. */
const CORNER: Plan = [-251.5, 489];
const STOUT = 1.77;

const ruaumoko: Monument = {
  id: "ruaumoko",
  name: "Rūaumoko",
  site: Shore.site(CORNER),
  create() {
    const s = new Shore(CORNER);

    // Standing, on a round of stone.
    const foot: Plan = [-248.3, 490.3];
    const up: Vec = [0, 1, 0];
    s.use(0x8a8a8a);
    turned(
      s,
      s.at(foot, STOUT),
      up,
      [
        [-0.2, 0.72],
        [0.22, 0.72],
      ],
      24
    );
    s.use(0x4e4e4e);
    turned(s, s.at(foot, STOUT), up, [
      [0.2, 0.66],
      [0.36, 0.66],
      [0.42, 0.6],
      [0.56, 0.62],
      [0.64, 0.56],
      [0.98, 0.56],
      [1.02, 0.6],
      [1.12, 0.6],
      [1.16, 0.55, 0.07],
      [5.05, 0.5, 0.07],
      [5.09, 0.54],
      [5.2, 0.54],
      [5.3, 0.6],
      [5.6, 0.64],
    ]);

    // Fallen: its foot is the thick end, and lies nearest the building.
    const thick: Plan = [-253.2, 487.7];
    const thin: Plan = [-255.3, 489.2];
    const [a, b] = [s.at(thick, STOUT, 0.6), s.at(thin, STOUT, 0.47)];
    s.use(0x565656);
    turned(
      s,
      a,
      [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      [
        [0, 0.66],
        [0.14, 0.66],
        [0.2, 0.6],
        [0.32, 0.57],
        [0.66, 0.55],
        [0.7, 0.59],
        [0.86, 0.59],
        [0.9, 0.54, 0.08],
        [2.3, 0.52, 0.08],
        [2.33, 0.54],
        [2.58, 0.54],
      ]
    );

    // And the stone one of them stood on.
    s.use(0x8a8a8a);
    turned(
      s,
      s.at([-251.6, 487.1], STOUT),
      up,
      [
        [-0.15, 0.62],
        [0.37, 0.62],
      ],
      24
    );

    return s.build();
  },
};

const WARING: Plan = [-251.5, 430.6];
const PATH = 1.47;

/** Across the two big shells, and the way they face. */
const ALONG: Plan = [0.3, 0.954];
const FACE: Plan = [0.954, -0.3];

const shells: Monument = {
  id: "lambtonShells",
  name: "Shells",
  site: Shore.site(WARING),
  create() {
    const s = new Shore(WARING);

    const at = (along: number, out: number, up: number) =>
      s.at(
        [
          WARING[0] + ALONG[0] * along + FACE[0] * out,
          WARING[1] + ALONG[1] * along + FACE[1] * out,
        ],
        PATH,
        up
      );

    /** On edge: its outline, how thick, and its ribs from `from` on one edge. */
    const upright = (
      outline: [along: number, up: number][],
      out: number,
      ribs: [from: [number, number], to: [number, number]][]
    ) => {
      s.use(0x707070);
      s.b.loft(
        [-0.14, 0.14].map((k) => outline.map(([x, y]) => at(x, out + k, y)))
      );
      s.use(0x8c8c8c);

      for (const side of [-0.15, 0.15])
        for (const [[a, b], [c, d]] of ribs)
          s.cable(at(a, out + side, b), at(c, out + side, d), 0.045);
    };

    // A scallop, its ribs out from the hinge.
    const fan = Array.from({ length: 25 }, (_, i): [number, number] => {
      const angle = -1.15 + (i / 24) * (Math.PI + 2.3);

      return [Math.cos(angle) * 1.06, 1.3 + Math.sin(angle) * 1.02];
    });

    upright(
      [...fan, [-0.38, -0.2], [0.38, -0.2]],
      0.42,
      fan
        .filter((_, i) => i > 1 && i < 23)
        .map(([x, y]) => [
          [x * 0.22, 0.12],
          [x * 0.98, 1.3 + (y - 1.3) * 0.98],
        ])
    );

    // And a taller one behind it, ribbed straight up.
    const tall = Array.from({ length: 15 }, (_, i): [number, number] => {
      const angle = (i / 14) * Math.PI;

      return [0.12 + Math.cos(angle) * 0.68, 2.72 + Math.sin(angle) * 0.72];
    });

    upright(
      [...tall, [-0.5, -0.2], [0.78, -0.2]],
      -0.28,
      Array.from({ length: 10 }, (_, i) => {
        const x = -0.56 + (i / 9) * 1.24;
        const edge = Math.sqrt(1 - ((x + 0) / 0.68 - 0.17) ** 2 * 0.98);

        return [
          [x * 0.92, 0],
          [x + 0.03, 2.72 + edge * 0.68],
        ];
      })
    );

    // Long ones, lying about their feet.
    for (const [[x, y], [c, d], r] of [
      [[-1.1, 1.35], [1.35, 0.9], 0.34],
      [[1.15, -0.1], [2.6, -0.9], 0.3],
      [[-0.75, -0.2], [-2.3, -0.75], 0.36],
      [[0.2, -0.75], [1.5, -1.5], 0.28],
    ] as const) {
      // The open end's the nearer to the middle for all but the front one.
      const [from, to] =
        y > 1
          ? [at(c, d, r * 0.8), at(x, y, 0.06)]
          : [at(x, y, r * 0.8), at(c, d, 0.06)];

      const way: Vec = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const long = Math.hypot(...way);
      const turns = 11;
      s.use(0x7c7c7c);
      turned(
        s,
        from,
        way,
        Array.from({ length: turns * 2 + 1 }, (_, i) => {
          const t = i / (turns * 2);

          return [
            t * long,
            Math.max(r * (1 - t) ** 0.85 * (i % 2 ? 1 : 0.88), 0.02),
          ] as const;
        }),
        12
      );
    }

    return s.build();
  },
};

export const lambtonSculpture: Monument[] = [ruaumoko, shells];
