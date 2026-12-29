import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { strip } from "./chapelParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { hipped, painted, square } from "./shopParts";
import type { Civic } from "./types";

// The shelter at the end of Oriental Bay's tram line, 1904, by William Morton
// for the council: boarded on three sides, open to the road between four fat
// turned posts with an arch in the middle, and brackets in pairs under a hipped
// iron roof. The trams stopped in 1950.
//
// All of it is modelled, as the council's block is as high as the tree over it.
// Its roof's size is off that block and the aerial photos of 2022 and 2025, and
// the rest off a photo on Wikimedia Commons of 2017 and three in Heritage New
// Zealand's list. Its gutters were white in those three and are dark in the
// newer one, which is what's drawn.
//
// The scene's ground climbs through it, where in life it's cut into the bank, so
// it stands a little higher than it should and its paving slopes.
//
// Guessed: the back, which is only seen from the air through trees, and drawn as
// the sides. The clock that stood on its roof went long ago.

const CREAM = 0xb4b4b4;
const INSIDE = 0xacacac;
const CEILING = 0x9a9a9a;
const GREEN = 0x464646;
const IRON = 0x404040;
const RIB = 0x4a4a4a;
const GUTTER = 0x505050;
const PAVING = 0x868686;
const KERB = 0x747474;
const SIGN = 0xbebebe;

const MIDDLE: Place = [0.05, 0.04];

/** The way along its front, from the left as the road sees it. */
const WAY: Place = [-0.868, 0.496];

/** Half its walls' length and depth, and how far its eaves are out. */
const [LONG, DEEP] = [3.2, 1.3];
const EAVES = 0.45;

/** The paving at the front, and at the back wall. */
const FLOOR = -0.25;
const BACK = 0.26;

const BEAM = FLOOR + 2.45;
const FRIEZE = BEAM + 0.13;
const TOP = FRIEZE + 0.4;
const FOOT = -1.2;

/** Along its front and out to the road, from its middle. */
const plan = (u: number, v: number): Place => [
  MIDDLE[0] + WAY[0] * u - WAY[1] * v,
  MIDDLE[1] + WAY[1] * u + WAY[0] * v,
];

/** The middle of each post, on the front's line. */
const POSTS = [0.1, 1.68, 4.72, 6.3];

/** A turned post: rings of a height and a radius, between square blocks. */
const TURNED: Span[] = [
  [0.98, 0.1],
  [1.03, 0.065],
  [1.08, 0.095],
  [1.14, 0.065],
  [1.19, 0.095],
  [1.25, 0.065],
  [1.3, 0.095],
  [1.56, 0.095],
  [1.61, 0.06],
  [1.68, 0.1],
  [1.75, 0.06],
  [1.81, 0.092],
  [1.86, 0.06],
  [1.91, 0.085],
  [1.97, 0.065],
  [2.05, 0.08],
];

function post(e: Elevation, u: number) {
  const { b } = e;
  const v = -0.1;

  const block = (half: number, [low, high]: Span) =>
    b.loft(
      [low, high].map((y) => square(e, [u, v], half, FLOOR + y)),
      { caps: true }
    );

  b.use(GREEN);
  block(0.16, [-0.8, 0.24]);
  b.loft([
    square(e, [u, v], 0.16, FLOOR + 0.24),
    square(e, [u, v], 0.105, FLOOR + 0.29),
  ]);
  block(0.105, [0.28, 0.9]);
  block(0.13, [0.88, 0.95]);
  block(0.09, [0.95, 0.99]);
  block(0.1, [2.03, 2.46]);
  b.loft(
    TURNED.map(([y, radius]) =>
      Array.from({ length: 8 }, (_, i): Vec => {
        const angle = ((i + 0.5) / 4) * Math.PI;

        return e.at([
          u + Math.cos(angle) * radius,
          FLOOR + y,
          v + Math.sin(angle) * radius,
        ]);
      })
    ),
    { caps: false }
  );
}

/** A carved bracket from the beam out to the soffit, from its side. */
const BRACKET: Span[] = [
  [0, FRIEZE - 0.03],
  [0.07, FRIEZE - 0.02],
  [0.11, FRIEZE + 0.06],
  [0.08, FRIEZE + 0.14],
  [0.1, FRIEZE + 0.21],
  [0.2, FRIEZE + 0.24],
  [0.3, FRIEZE + 0.2],
  [0.36, FRIEZE + 0.26],
  [0.36, TOP - 0.02],
  [0, TOP - 0.02],
];

function bracket(e: Elevation, u: number) {
  const { b } = e;
  const half = 0.052;
  b.use(GREEN);
  e.moulding([u - half, u + half], BRACKET.slice(0, -1), false);

  for (const way of [-1, 1])
    e.face(
      [BRACKET[9], ...BRACKET.slice(0, 9)].map(([v, y]): Vec => [
        u + way * half,
        y,
        v,
      ]),
      [way, 0, 0]
    );
}

/** The dark moulding all round over the walls and posts, and the frieze. */
function beam(e: Elevation) {
  const { b, length } = e;
  b.use(GREEN);
  e.moulding(
    [-0.05, length + 0.05],
    [
      [0, BEAM],
      [0.03, BEAM],
      [0.03, BEAM + 0.05],
      [0.07, BEAM + 0.08],
      [0.07, FRIEZE - 0.02],
      [0, FRIEZE],
    ]
  );
  b.use(CREAM);
  strip(e, [0, length], [FRIEZE, TOP], 0);
}

function front(b: ModelBuilder, e: Elevation) {
  beam(e);

  for (const u of POSTS) post(e, u);

  for (const u of [
    0.06,
    0.36,
    POSTS[1] - 0.15,
    POSTS[1] + 0.13,
    POSTS[2] - 0.13,
    POSTS[2] + 0.15,
    6.04,
    6.34,
  ])
    bracket(e, u);

  // The beam's underside and its back.
  b.use(CEILING);
  e.face(
    [
      [0, BEAM, 0],
      [e.length, BEAM, 0],
      [e.length, BEAM, -0.2],
      [0, BEAM, -0.2],
    ],
    [0, -1, 0]
  );

  // The board with an arch cut in it, between the middle two.
  const arch: Opening = {
    u: [POSTS[1] + 0.1, POSTS[2] - 0.1],
    y: [FLOOR, BEAM - 0.08],
    rise: 0.32,
  };

  const line = head(arch);

  for (let i = 1; i < line.length; i++) {
    const [[l, low], [r, high]] = [line[i - 1], line[i]];
    b.use(CREAM);

    for (const [v, facing] of [
      [-0.07, 1],
      [-0.13, -1],
    ])
      e.face(
        [
          [l, low, v],
          [r, high, v],
          [r, BEAM, v],
          [l, BEAM, v],
        ],
        [0, 0, facing]
      );
    b.use(CEILING);
    e.face(
      [
        [l, low, -0.07],
        [r, high, -0.07],
        [r, high, -0.13],
        [l, low, -0.13],
      ],
      [0, -1, 0]
    );
  }

  // Its name.
  const [l, r] = [2.4, 4];
  b.use(GREEN);
  e.block([l, r], [FRIEZE + 0.05, FRIEZE + 0.33], 0.02);
  b.use(SIGN);
  strip(e, [l + 0.02, r - 0.02], [FRIEZE + 0.07, FRIEZE + 0.31], 0.028);
  b.use(GREEN);
  e.letters("ORIENTAL BAY", [(l + r) / 2, FRIEZE + 0.115, 0.034], 0.15, {
    depth: 0,
    flat: true,
    font: "slab",
  });
}

/** One of its three walls, from outside, and the board at each of its ends. */
function wall(
  e: Elevation,
  [from, to]: Span,
  ends: readonly Span[],
  seed: number
) {
  const { b } = e;
  b.use(CREAM);
  strip(e, [0, e.length], [FOOT, FLOOR + 0.12], 0);
  painted(e, [FLOOR + 0.12, BEAM], [from, to], 0xb4, {
    every: 0.2,
    v: 0.004,
    seed,
  });
  b.use(GREEN);

  for (const [u, high] of ends)
    e.block([u - 0.05, u + 0.05], [FOOT, high], 0.03, 0, "upright");
}

/** What's inside: boards, the bench, the paving and a bare lamp. */
function inside(b: ModelBuilder) {
  const thick = 0.1;
  const [l, r, back] = [-LONG + thick, LONG - thick, -DEEP + thick];

  const walls = [
    new Elevation(b, plan(l, back), plan(r, back)),
    new Elevation(b, plan(l, DEEP - 0.2), plan(l, back)),
    new Elevation(b, plan(r, back), plan(r, DEEP - 0.2)),
  ];

  for (const e of walls) {
    b.use(INSIDE);
    strip(e, [0, e.length], [FLOOR, BEAM + 0.02], 0);
    b.use(0x969696);

    for (let y = FLOOR + 0.16; y < BEAM; y += 0.16)
      strip(e, [0, e.length], [y - 0.005, y + 0.005], 0.004);
  }

  const [e] = walls;
  b.use(GREEN);
  strip(e, [0, e.length], [BACK, BACK + 0.05], 0.012);
  e.block([0, e.length], [BACK + 0.4, BACK + 0.44], 0.36);

  for (let u = 0.6; u < e.length; u += 1.2)
    e.moulding(
      [u - 0.03, u + 0.03],
      [
        [0, BACK],
        [0.09, BACK],
        [0.13, BACK + 0.22],
        [0.27, BACK + 0.4],
        [0, BACK + 0.4],
      ]
    );

  const edge = DEEP + 0.1;

  const flat = (u: Span, v: Span, height: (v: number) => number, up: boolean) =>
    b.polygon(
      [0, up ? -20 : 20, 0],
      [
        [u[0], v[0]],
        [u[1], v[0]],
        [u[1], v[1]],
        [u[0], v[1]],
      ].map(([along, out]): Vec => {
        const [x, z] = plan(along, out);

        return [x, height(out), z];
      })
    );

  const paving = (v: number) =>
    FLOOR + ((BACK - FLOOR) * (edge - v)) / (edge + DEEP);

  const joint = (v: number) => paving(v) + 0.004;

  b.use(CEILING);
  flat([l, r], [back, DEEP - 0.1], () => BEAM + 0.01, false);

  // Slabs, with their joints.
  b.use(PAVING);
  flat([-LONG, LONG], [-DEEP, edge], paving, true);
  b.use(KERB);

  for (let u = l + 0.8; u < r; u += 0.8)
    flat([u - 0.008, u + 0.008], [back, edge], joint, true);

  for (const v of [-0.35, 0.5])
    flat([l, r], [v - 0.008, v + 0.008], joint, true);

  const kerb = new Elevation(b, plan(-LONG, edge), plan(LONG, edge));
  strip(kerb, [0, kerb.length], [FOOT, FLOOR], 0);

  for (const [from, to] of [
    [plan(-LONG, -DEEP), plan(-LONG, edge)],
    [plan(LONG, edge), plan(LONG, -DEEP)],
  ]) {
    const end = new Elevation(b, from, to);
    strip(end, [0, end.length], [FOOT, FLOOR], 0);
  }

  // The lamp.
  const [x, z] = plan(0, 0.1);
  b.use(0x808080, 0xffffff);
  b.box([x - 0.05, BEAM - 0.13, z - 0.05], [x + 0.05, BEAM - 0.02, z + 0.05]);
}

function create() {
  const b = new ModelBuilder();
  const road = new Elevation(b, plan(-LONG, DEEP), plan(LONG, DEEP));
  const right = new Elevation(b, plan(LONG, DEEP), plan(LONG, -DEEP));
  const left = new Elevation(b, plan(-LONG, -DEEP), plan(-LONG, DEEP));
  const behind = new Elevation(b, plan(LONG, -DEEP), plan(-LONG, -DEEP));
  const deep = right.length;

  front(b, road);
  wall(right, [0.2, deep - 0.05], [[deep - 0.05, TOP]], 3);
  wall(left, [0.05, deep - 0.2], [[0.05, TOP]], 5);
  wall(
    behind,
    [0.05, behind.length - 0.05],
    [
      [0.05, BEAM],
      [behind.length - 0.05, BEAM],
    ],
    7
  );

  // The bare edge of each side by the front's posts.
  b.use(CREAM);
  strip(right, [0.16, 0.24], [FOOT, BEAM], 0.012);
  strip(left, [deep - 0.24, deep - 0.16], [FOOT, BEAM], 0.012);

  for (const e of [right, left, behind]) beam(e);

  for (const u of [0.06, 0.34, deep - 0.06]) bracket(right, u);

  for (const u of [0.06, deep - 0.34, deep - 0.06]) bracket(left, u);
  inside(b);

  // The soffit's edge under the gutter, all round.
  const reach = DEEP + EAVES;
  const far = LONG + EAVES;

  for (const [from, to] of [
    [plan(-far, reach), plan(far, reach)],
    [plan(far, reach), plan(far, -reach)],
    [plan(far, -reach), plan(-far, -reach)],
    [plan(-far, -reach), plan(-far, reach)],
  ]) {
    const e = new Elevation(b, from, to);
    b.use(CREAM);
    e.moulding(
      [0, e.length],
      [
        [-0.1, TOP - 0.05],
        [-0.03, TOP],
        [-0.03, TOP + 0.05],
      ],
      false
    );
  }

  hipped(
    right,
    { middle: DEEP, top: TOP + 0.17 + 0.87, pitch: 0.5, reach },
    [-LONG - 1.9, -LONG + 1.9],
    [-LONG - far, -LONG + far],
    { paint: IRON, line: RIB, edge: GUTTER, under: CREAM, ribs: 0.2 }
  );

  // Pipes down from the front's gutter.
  b.use(GUTTER);

  for (const [e, u] of [
    [right, 0.62],
    [left, deep - 0.62],
  ] satisfies [Elevation, number][])
    e.block([u - 0.035, u + 0.035], [FOOT, TOP], 0.12, 0.05, "upright");

  return { solid: b.build() };
}

export const tramShelter: Civic = {
  id: "tram-shelter",
  name: "Oriental Bay Tram Shelter",
  osm: 331715752,
  site: [1750709.8, 5427670.2, 3.5],
  instead: "building",
  create,
};
