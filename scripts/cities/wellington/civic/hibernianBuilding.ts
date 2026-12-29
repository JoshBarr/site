import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { type Mitre, ledge } from "./ampBuilding";
import { Elevation, type Span } from "./elevation";
import { around, ends, patch, sheet } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Hibernian House on the corner of Willis and Bond Streets, Francis Drummond
// Stewart's of 1930: dark brick between pale uprights, and a pale parapet
// with ribs and a crown over the cut-off corner. What it looks like is from
// photos on Wikimedia Commons by Pipjohn (2017) and DB Thats-Me; where the
// windows are and their heights are from the council's aerial photos of 2022.
// Guessed: how far things stand out, the brickwork's pattern, and how the
// fire escape goes. The shop's name has changed since, and is left out. The
// sides without windows on the streets are left plain.

const BRICK = 0x4e4e4e;
const DEEP = 0x3e3e3e;
const CREAM = 0x969696;
const PALE = 0xa4a4a4;
const GROOVE = 0x6c6c6c;
const SLATE = 0x4a4a4a;
const IRON = 0x3a3a3a;
const LETTER = 0xe4e4e4;

/** The top of the canopy, and the foot, ribs and coping of the parapet. */
const CANOPY = 5.3;
const FOOT = 20.4;
const RIBS = 22.65;
const COPING = 23.2;

/** The top of the brick, and of the windows of the corner. */
const HEAD = 19.5;

/** Four floors of windows, from the sill to the head. */
const FLOORS: Span[] = [
  [5.45, 7.8],
  [9.3, 11.7],
  [13.5, 15.8],
  [17.05, 19.4],
];

/** Pale uprights either side of a bay, and a slatted panel over its top window. */
function bay(wall: Elevation, [l, r]: Span) {
  const { b } = wall;

  b.use(CREAM);

  for (const u of [l - 0.11, r + 0.11])
    wall.block(around(u, 0.11), [CANOPY, FOOT + 0.1], 0.2, 0, "upright");

  b.use(PALE);

  for (const [low] of FLOORS)
    wall.moulding(
      [l, r],
      [
        [0, low - 0.16],
        [0.14, low - 0.08],
        [0.14, low],
        [0, low],
      ],
      false
    );

  b.use(SLATE);
  patch(wall, [l, r], [19.42, FOOT], 0.06);
  b.use(PALE);
  patch(wall, [l + 0.16, r - 0.16], [19.66, 19.78], 0.075);
  patch(wall, [l + 0.16, r - 0.16], [19.96, 20.08], 0.075);
}

/** The ribs of the parapet, each line with a chevron at its head. */
function ribs(wall: Elevation, [l, r]: Span, v: number, top = RIBS) {
  const { b } = wall;
  const n = Math.max(2, Math.round((r - l) / 0.36));
  const step = (r - l) / n;

  b.use(GROOVE);

  for (let i = 0; i <= n; i++) {
    const u = l + step * i;
    const head = top - 0.5;

    if (i > 0 && i < n) patch(wall, around(u, 0.025), [FOOT + 0.2, head], v);

    if (i === n) continue;

    // Up from this line to a point, and down to the next.
    for (const [p, q] of [
      [u, u + step / 2],
      [u + step, u + step / 2],
    ])
      sheet(
        wall,
        [
          [p, head - 0.03],
          [p, head + 0.03],
          [q, head + 0.25],
          [q, head + 0.19],
        ],
        v
      );
  }
}

/** The pale parapet from end to end, with a dark coping and scrolls. */
function parapet(wall: Elevation, span: Span, piers: number[], mitre: Mitre) {
  const { b } = wall;

  b.use(CREAM);
  ledge(
    wall,
    span,
    [
      [0.1, FOOT],
      [0.26, FOOT + 0.05],
      [0.26, FOOT + 0.16],
      [0.18, FOOT + 0.2],
      [0.18, RIBS],
    ],
    mitre
  );
  b.use(SLATE);
  ledge(
    wall,
    span,
    [
      [0.18, RIBS - 0.04],
      [0.34, RIBS + 0.04],
      [0.34, RIBS + 0.26],
      [0.24, RIBS + 0.3],
      [0.24, COPING],
      [-0.4, COPING + 0.04],
    ],
    mitre
  );

  const edges = [span[0], ...piers, span[1]];

  for (let i = 1; i < edges.length; i++)
    if (edges[i] - edges[i - 1] > 1.2)
      ribs(wall, [edges[i - 1] + 0.42, edges[i] - 0.42], 0.192);

  for (const u of piers) {
    b.use(PALE);
    wall.block(around(u, 0.4), [FOOT - 0.1, RIBS], 0.3, 0.1, "all");
    b.use(SLATE);
    wall.moulding(around(u, 0.17), [
      [0.3, 21],
      [0.38, 21.05],
      [0.4, 21.5],
      [0.58, 21.8],
      [0.58, 22.3],
      [0.3, 22.4],
    ]);
    wall.block(around(u, 0.62), [COPING - 0.1, COPING + 0.26], 0.32, -0.3);
  }
}

/**
 * Three narrow windows between pale mullions that go right up: there's one of
 * these on the corner and one each side of it. `lights` are their middles, and
 * `posts` the middles of the pale posts at its ends, over the brick.
 */
function shaft(
  wall: Elevation,
  lights: readonly [number, number, number],
  half: number,
  posts: Span,
  top: number
) {
  const { b } = wall;
  const [first, second, third] = lights;
  const middles = [(first + second) / 2, (second + third) / 2];
  const [l, r] = [first - half, third + half];

  b.use(PALE);

  for (const u of middles)
    wall.block(around(u, 0.1), [CANOPY, top + 0.12], 0.3, 0, "all");

  for (const [i, [low, high]] of FLOORS.entries()) {
    b.use(PALE);
    wall.block([l, r], [low - 0.12, low], 0.14);

    const next = FLOORS[i + 1]?.[0];

    if (!next) continue;

    // Bricks laid in arrows between the floors.
    b.use(DEEP);

    for (const u of lights)
      for (let y = high + 0.12; y < next - 0.45; y += 0.24)
        for (const side of [-1, 1])
          sheet(
            wall,
            [
              [u, y + 0.2],
              [u, y + 0.26],
              [u + side * half, y + 0.06],
              [u + side * half, y],
            ],
            0.02
          );
  }

  // Squares in dark frames over the top windows, and a pale ledge on them.
  const span: Span = [posts[0], posts[1]];

  b.use(CREAM);
  wall.block(span, [HEAD, top - 0.75], 0.2, 0, "all");
  b.use(PALE);
  wall.block(span, [20.62, 20.7], 0.24, 0.2);

  const squares: Span[] = lights.map((u) => around(u, half * 0.94));

  for (const u of squares) {
    b.use(SLATE);
    wall.block(u, [HEAD + 0.06, 20.56], 0.23, 0.2);
    b.use(PALE);
    patch(wall, [u[0] + 0.13, u[1] - 0.13], [HEAD + 0.24, 20.4], 0.235);
  }

  honeycomb(wall, lights, half, [20.72, top - 0.75]);

  // Three dark steps under the top.
  b.use(SLATE);
  wall.moulding(span, [
    [0.2, top - 0.75],
    [0.27, top - 0.75],
    [0.27, top - 0.5],
    [0.22, top - 0.47],
    [0.22, top - 0.25],
    [0.16, top - 0.22],
    [0.16, top - 0.04],
    [-0.35, top],
  ]);

  // The posts stand on the brick piers, and rise over the top.
  b.use(PALE);

  for (const u of posts)
    wall.block(around(u, 0.17), [HEAD - 0.12, top + 0.3], 0.36, -0.2, "all");
}

/** Long six-sided shapes cut into the pale wall over each window. */
function honeycomb(
  wall: Elevation,
  lights: readonly number[],
  half: number,
  [low, high]: Span
) {
  const [foot, head] = [low + (high - low) * 0.33, low + (high - low) * 0.68];

  wall.b.use(GROOVE);

  for (const u of lights) {
    patch(wall, around(u - half * 0.5, 0.018), [low, high - 0.05], 0.206);
    patch(wall, around(u + half * 0.5, 0.018), [low, high - 0.05], 0.206);

    for (const [y, up] of [
      [foot, -0.16],
      [head, 0.16],
    ])
      for (const side of [-1, 1])
        sheet(
          wall,
          [
            [u, y + up],
            [u, y + up + 0.05],
            [u + side * half * 0.5, y + 0.05],
            [u + side * half * 0.5, y],
          ],
          0.208
        );
  }
}

/** A rod from a pier down to the canopy's edge, and the lump that holds it. */
function rod(wall: Elevation, u: number, out: number) {
  const { b } = wall;

  b.use(PALE);
  wall.block(around(u, 0.11), [7.02, 7.2], 0.4, 0.1, "all");
  b.use(IRON);

  const [from, to] = [
    [0.38, 7.1],
    [out, 5.22],
  ];

  for (const [across, down] of [
    [0.02, 0],
    [0, 0.02],
  ])
    wall.face(
      [
        [u - across, from[1] - down, from[0]],
        [u + across, from[1] + down, from[0]],
        [u + across, to[1] + down, to[0]],
        [u - across, to[1] - down, to[0]],
      ],
      [down ? 1 : 0, across ? 1 : 0, 0]
    );
}

/** Letters one under another, down a mullion. */
function name(wall: Elevation, u: number, top: number) {
  wall.b.use(LETTER);

  for (const [i, letter] of [..."HIBERNIAN HOUSE"].entries())
    if (letter !== " ")
      wall.letters(letter, [u, top - i * 0.4, 0.31], 0.27, {
        weight: 0.2,
        depth: 0.05,
      });
}

/** The fire escape on Bond Street: three landings, and stairs between. */
function fireEscape(wall: Elevation) {
  const { b } = wall;
  const out = 0.95;

  const landings: { u: Span; y: number }[] = [
    { u: [2.4, 5.3], y: 8.75 },
    { u: [6.2, 8.6], y: 12.75 },
    { u: [9.7, 12], y: 16.55 },
  ];

  b.use(IRON);

  for (const [i, { u, y }] of landings.entries()) {
    wall.block(u, [y - 0.08, y], out, 0.05);

    for (const up of [0.5, 0.98])
      wall.block(u, [y + up, y + up + 0.045], out, out - 0.045);

    wall.row([u[0], u[1]], [y, y + 0.98], out + 0.002, 0.42, 0.035);

    for (const end of u)
      wall.face(
        [
          [end, y - 0.1, 0.05],
          [end, y - 0.1, out],
          [end, y - 0.75, 0.05],
        ],
        [end === u[0] ? -1 : 1, 0, 0]
      );

    const above = landings[i + 1];

    if (!above) continue;

    // Up from this landing to the next, along the wall.
    const [from, to]: [Span, Span] = [
      [u[1] - 0.9, y],
      [above.u[0] + 0.5, above.y],
    ];

    const n = 13;

    for (const v of [0.3, 0.86])
      for (const [off, thick] of [
        [0, 0.16],
        [0.85, 0.04],
      ])
        wall.shape(
          [
            [from[0], from[1] + off],
            [to[0], to[1] + off],
            [to[0], to[1] + off + thick],
            [from[0], from[1] + off + thick],
          ],
          v,
          v - 0.035
        );

    for (let k = 1; k < n; k++) {
      const [p, q] = [
        from[0] + ((to[0] - from[0]) * k) / n,
        from[1] + ((to[1] - from[1]) * k) / n + 0.08,
      ];

      wall.moulding(
        around(p, 0.11),
        [
          [0.3, q],
          [0.86, q],
          [0.86, q + 0.03],
          [0.3, q + 0.03],
        ],
        false
      );
    }
  }
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  const bond = new Elevation(b, [14, 2.62], [-3.02, -17.94]);
  const corner = new Elevation(b, [-3.02, -17.94], [-5.74, -17.92]);
  const willis = new Elevation(b, [-5.74, -17.92], [-8.46, -11.58]);

  // Bond Street falls away from the corner.
  const ground = (u: number) => -1.1 + (u / bond.length) * 0.95;

  const bays: Span[] = [
    [1.08, 3.85],
    [5.02, 6.48],
    [7.6, 10.1],
    [11.22, 13.78],
    [14.9, 17.4],
    [18.45, 21.05],
    [22.22, 23.68],
  ];

  const piers = [0.42, 4.44, 7.04, 10.66, 14.34, 17.92, 21.64, 24.2];

  for (const u of bays) bay(bond, u);

  b.use(BRICK);

  for (const [i, u] of piers.entries())
    bond.block(
      around(u, i === piers.length - 1 ? 0.36 : 0.3),
      [CANOPY, FOOT],
      0.12,
      0,
      "upright"
    );

  parapet(bond, [0, 24.5], piers.slice(0, -1), [0, 0]);

  // Willis Street has one bay past the corner.
  bay(willis, [3.1, 5.2]);
  b.use(BRICK);
  willis.block([2.05, 2.86], [CANOPY, FOOT], 0.12, 0, "upright");
  willis.block([5.44, 6.05], [CANOPY, FOOT], 0.12, 0, "upright");
  parapet(willis, [2.1, 6.2], [2.62, 5.72], [0, 0]);

  // The corner, and what's either side of it.
  shaft(bond, [25, 25.62, 26.24], 0.21, [24.6, bond.length - 0.04], 23.5);
  shaft(corner, [0.74, 1.37, 2], 0.24, [0.13, corner.length - 0.13], 24.05);
  shaft(willis, [0.45, 1.01, 1.57], 0.2, [0.04, 1.96], 23.5);

  // The corner's own windows, which the city has none of.
  for (const y of FLOORS)
    for (const u of [0.74, 1.37, 2])
      corner.glaze(
        glass,
        { u: around(u, 0.24), y },
        { v: 0.07, rise: 0.8, lit: 0.45, seed: y[0] }
      );

  b.use(BRICK);

  for (const [wall, l, r] of [
    [corner, -0.12, 0.42],
    [corner, 2.32, 2.86],
    [bond, 24.5, 24.76],
    [willis, 1.8, 2.06],
  ] as const) {
    wall.block([l, r], [CANOPY, HEAD], 0.26, 0, "upright");
    b.use(DEEP);

    // Every few courses, a brick that stands out at its edge.
    for (let y = CANOPY + 0.4; y < 19.3; y += 0.8)
      patch(wall, [l, r], [y, y + 0.05], 0.265);

    b.use(BRICK);
  }

  name(corner, 1.685, 14.9);
  fireEscape(bond);

  // The council's block has the canopy: this is its dark fascia, and rods
  // from the piers that hold it up.
  const edges: [Span, Span, Mitre][] = [
    [
      [16.09, 0.6],
      [-1.76, -21.13],
      [0, 0.45],
    ],
    [
      [-1.76, -21.13],
      [-7.89, -21.04],
      [0.45, 0.6],
    ],
    [
      [-7.89, -21.04],
      [-10.88, -13.24],
      [0.6, 0],
    ],
  ];

  for (const [start, end, mitre] of edges) {
    const edge = new Elevation(b, start, end);

    b.use(IRON);
    ledge(
      edge,
      [0, edge.length],
      [
        [0.03, 4.62],
        [0.06, 4.62],
        [0.06, 5.2],
        [0.03, 5.2],
      ],
      mitre
    );
    b.use(GROOVE);
    ledge(
      edge,
      [0, edge.length],
      [
        [0.06, 5.18],
        [0.1, 5.18],
        [0.1, 5.25],
        [-0.08, 5.25],
      ],
      mitre
    );
  }

  for (const u of piers) rod(bond, u, 2.35);

  for (const [wall, u] of [
    [corner, 0.12],
    [corner, 2.6],
    [willis, 2.45],
    [willis, 5.72],
  ] as const)
    rod(wall, u, 2.7);

  // The shop under it, all glass between the piers.
  const shops: [Elevation, Span, number][] = [
    ...bays.map(([l, r]): [Elevation, Span, number] => [
      bond,
      [l - 0.15, r + 0.15],
      ground(l) + 0.55,
    ]),
    [bond, [24.6, 26.55], 0.45],
    [corner, [0.2, 2.52], 0.45],
    [willis, [0.2, 2], 0.45],
    [willis, [2.9, 5.3], 0.05],
  ];

  // Dark piers between them, down to the pavement, and dark over them.
  b.use(DEEP);

  for (const wall of [bond, corner, willis]) {
    let from = 0;

    for (const [on, [l, r], foot] of shops) {
      if (on !== wall) continue;

      wall.block([from, l], [foot - 0.8, 4.68], 0.07, 0, "upright");
      from = r;
    }

    wall.block([from, wall.length], [-0.4, 4.68], 0.07, 0, "upright");
    wall.block([0, wall.length], [4.2, 4.68], 0.06, 0, "upright");
  }

  for (const [wall, u, foot] of shops) {
    wall.glaze(
      glass,
      { u, y: [foot, 4.1] },
      {
        v: 0.1,
        across: Math.max(1, Math.round((u[1] - u[0]) / 1.1)),
        lit: 1,
        glow: 0x94,
      }
    );
    b.use(SLATE);
    wall.surround({ u, y: [foot, 4.1] }, 0.1, 0.14);
    wall.block([u[0] - 0.1, u[1] + 0.1], [foot - 0.1, foot], 0.18);
  }

  ends(bond, [0, 0], [CANOPY, FOOT], 0.12);

  return { solid: b.build(), glass: glass.build() };
}

export const hibernianBuilding: Civic = {
  id: "hibernianBuilding",
  name: "Hibernian Building",
  osm: 269100706,
  site: [1748641.4, 5427651, 3.4],
  create: build,
};
