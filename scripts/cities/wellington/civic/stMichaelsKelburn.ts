import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { buttress, edging, headAt, leaded, wallAt } from "./stMarysKarori";
import type { Civic } from "./types";

// St Michael's in Kelburn, a small red brick church with dark brick bands,
// under big pōhutukawa at the corner of the village.
//
// The east gable, with its three lancets and the stepped panel under them, is
// from a photo on Wikimedia Commons by DB Thats-Me; how high its bands are is
// off the council's aerial photos of 2022, and so are the lancets that show on
// the south side. The trees hide nearly all of the north side and the west
// end, so nothing's been added there but the bands that go on round from the
// east. The church's own pictures of its inside show the same three lancets.

const BAND = 0x464646;
const STONE = 0x969696;
const PLINTH = 0x545454;

const lancet = (l: number, r: number, y: Span, rise: number): Opening => ({
  u: [l, r],
  y,
  rise,
  pointed: true,
});

const LIGHTS = [
  lancet(2.72, 3.46, [3.84, 6.2], 0.72),
  lancet(3.62, 4.48, [3.84, 6.68], 0.84),
  lancet(4.64, 5.38, [3.84, 6.2], 0.72),
];

/** The bands that go all round, up from the ground. */
const LEVELS = [1.12, 1.46, 1.78, 2.08];

function band(side: Elevation, [l, r]: Span, y: number) {
  side.block([l, r], [y - 0.06, y + 0.06], 0.05);
}

function plinth(side: Elevation, [l, r]: Span) {
  side.b.use(PLINTH);

  side.moulding(
    [l, r],
    [
      [0.16, -2],
      [0.16, 0.22],
      [0.02, 0.4],
    ]
  );
}

function eastGable(b: ModelBuilder) {
  const side = new Elevation(b, [12.1, 2.36], [11, -5.67]);
  const { length } = side;
  plinth(side, [-0.14, length + 0.14]);

  // The foundation stone.
  b.use(STONE);
  side.block([3.55, 4.35], [-0.25, 0.2], 0.18);

  b.use(BAND);

  for (const y of LEVELS) band(side, [0, length], y);

  // The line that steps down round the panel, and up to the window.
  const [low, sill, top] = [3, 3.58, 4.43];
  const [inner, outer] = [2.4, 1.88];

  for (const mirrored of [false, true]) {
    const at = (u: number) => (mirrored ? length - u : u);

    const across = (from: number, to: number, y: number) =>
      band(side, [Math.min(at(from), at(to)), Math.max(at(from), at(to))], y);

    const down = (u: number, from: number, to: number) =>
      side.block([at(u) - 0.06, at(u) + 0.06], [from, to], 0.05);

    across(0, outer, low);
    down(outer, low - 0.06, sill + 0.06);
    across(outer, 4.05, sill);
    across(0, inner, top);
    down(inner, sill, top + 0.06);
    across(outer, inner, low);
    down(inner, low - 0.42, low + 0.06);
    across(inner, 4.05, low - 0.36);
    across(0.75, inner + 0.1, 5.85);
  }

  // The dark hood that runs over the three heads.
  const hoods = LIGHTS.map(({ u: [l, r], y: [foot, top], rise = 0 }) =>
    lancet(l - 0.24, r + 0.24, [foot, top + 0.27], rise + 0.2)
  );

  const [from, to] = [hoods[0].u[0], hoods[2].u[1]];

  const line = Array.from({ length: 45 }, (_, i): Span => {
    const u = from + 0.001 + ((to - from - 0.002) * i) / 44;
    let y = 0;

    for (const hood of hoods)
      if (u >= hood.u[0] && u <= hood.u[1]) y = Math.max(y, headAt(hood, u));

    return [u, y];
  });

  side.band(line, 0.14, 0.07);

  // Stone between the lights and round them.
  b.use(STONE);
  side.block([2.58, 5.52], [3.64, 3.8], 0.16);

  for (const [l, r, y] of [
    [2.6, 2.74, 5.5],
    [3.44, 3.64, 5.9],
    [4.46, 4.66, 5.9],
    [5.36, 5.5, 5.5],
  ])
    side.block([l, r], [3.8, y], 0.08);

  for (const light of LIGHTS)
    leaded(side, light, {
      day: 0x646464,
      night: 0x9a9a9a,
      bar: 0x808080,
      thick: 0.018,
      across: 3,
      rise: 0.3,
      frame: STONE,
      wide: 0.06,
      v: 0.04,
      proud: 0.05,
    });

  // Under the coping, up both sides of the gable.
  b.use(BAND);

  for (const points of [
    [
      [0.2, 5.35],
      [length / 2, 9.75],
    ],
    [
      [length / 2, 9.75],
      [length - 0.2, 5.35],
    ],
  ] satisfies Span[][])
    side.band(points, 0.14, 0.05);
}

/** The gabled vestry by the road: the bands and a buttress at its corner. */
function vestry(b: ModelBuilder) {
  const east = new Elevation(b, [9.53, -5.47], [9.16, -8.12]);
  const north = new Elevation(b, [9.61, -8.18], [2.97, -7.27]);
  const nave = new Elevation(b, [11, -5.67], [9.5, -5.46]);
  plinth(east, [0, east.length]);
  plinth(north, [0, north.length]);
  plinth(nave, [0, nave.length]);

  b.use(BAND);

  for (const y of LEVELS.slice(2)) {
    band(east, [0, east.length], y);
    band(north, [0, north.length], y);
  }

  for (const y of [...LEVELS, 3]) band(nave, [0, nave.length], y);

  b.use(0x6a6a6a);
  buttress(east, east.length - 0.3, 0.6, [-2, 2.1], 0.3, { slope: 0.4 });

  // White rafters' ends under the eaves.
  b.use(0xc8c8c8);
  east.block([0, 2.4], [2.5, 2.62], 0.42);

  for (const u of [0.3, 0.9, 1.5, 2.1])
    east.block([u, u + 0.08], [2.3, 2.5], 0.36, 0, "hung");
}

function southSide(b: ModelBuilder) {
  const side = wallAt(b, [-10.21, 5.93], [2.48, 4.18], 5.53);

  for (const u of [7.9, 11.55])
    leaded(side, lancet(u - 0.34, u + 0.34, [2.5, 5.38], 0.62), {
      frame: STONE,
      wide: 0.1,
      night: 0x8a8a8a,
      rise: 0.45,
    });
}

/** The copings of the gables, from the left as they're seen from outside. */
const COPINGS: [Vec, Vec][] = [
  [
    [12.55, 5.26, 2.3],
    [12.02, 10.14, -1.61],
  ],
  [
    [12.02, 10.14, -1.61],
    [11.38, 4.72, -6.18],
  ],
  [
    [9.55, 2.68, -8.63],
    [6.47, 6.44, -8.21],
  ],
  [
    [6.47, 6.44, -8.2],
    [2.91, 2.68, -7.72],
  ],
];

export const stMichaelsKelburn: Civic = {
  id: "stMichaelsKelburn",
  name: "St Michael's Anglican Church, Kelburn",
  osm: 256926762,
  site: [1747599.6, 5427611.6, 131.6],
  create: () => {
    const b = new ModelBuilder();
    eastGable(b);
    vestry(b);
    southSide(b);

    b.use(STONE);

    for (const [p, q] of COPINGS) edging(b, p, q, 0.3, 0.08);

    return { solid: b.build() };
  },
};
