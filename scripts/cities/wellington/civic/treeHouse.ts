import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Front, type Spot } from "./joinery";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Tree House in the Botanic Garden (1991), a visitor centre held out over
// the bush: three wings under a shingled mansard with rounded skylights, a
// long balcony round the outside, and at its east end a square lattice tower
// under a shingled dome that comes to a point.
//
// All of it's off two photos from the path below to the north, one on Encircle
// Photos and one on Eventfinda's page for the place, which has the dark edge
// along the top of the roof. They have the tower, the north-east wing and a
// little of the north one. The council's 2022 block has the roof and the balcony. The tower's a
// block of its own there, a plain post with a steep roof, so this one goes over
// it. The skylights on every side are off the council's 2025 aerial photo.
//
// The tower's creeper is left off, and its lattice is coarser than it is. How
// far down it goes is hidden in the photo, as are the timbers under most of
// the balcony. The block's solid down to the gully, so that's painted dark.
// The courtyard side's only seen from above: it has shingles and nothing else.
//
// Set out on each wall by metres along it, up and out: see joinery.ts.

// Greys.
const SHINGLE = 0x626262;
const COURSE = 0x4c4c4c;
const CEDAR = 0xb0b0b0;
const JOINT = 0x8a8a8a;
const CREAM = 0xc6c6c6;
const GUTTER = 0xa2a2a2;
const BROWN = 0x525252;
const LATTICE = 0xd2d2d2;
const DARK = 0x3c3c3c;

const minus = (p: Vec, q: Vec): Vec => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];

/**
 * One side of the mansard, laid out along its foot and up its slope. `foot` and
 * `head` are its corners left to right as seen from outside.
 */
class Slope {
  readonly length: number;
  readonly rise: number;
  private readonly way: Vec;
  private readonly up: Vec;
  private readonly out: Vec;

  constructor(
    private readonly b: ModelBuilder,
    private readonly foot: [Vec, Vec],
    private readonly head: [Vec, Vec]
  ) {
    const unit = (v: Vec): Vec => {
      const size = Math.hypot(...v);

      return [v[0] / size, v[1] / size, v[2] / size];
    };

    const [p, q] = foot;
    this.length = Math.hypot(...minus(q, p));
    this.way = unit(minus(q, p));
    const [wx, , wz] = this.way;

    // Straight up the slope, square to its foot.
    const [hx, hy, hz] = minus(head[0], p);
    const along = hx * wx + hz * wz;
    const slant: Vec = [hx - along * wx, hy, hz - along * wz];
    this.rise = Math.hypot(...slant);
    this.up = unit(slant);
    this.out = [
      this.way[1] * this.up[2] - wz * this.up[1],
      wz * this.up[0] - wx * this.up[2],
      wx * this.up[1] - this.way[1] * this.up[0],
    ];

    // Whichever way that came out, it's to face the sky.
    if (this.out[1] < 0) this.out = [-this.out[0], -this.out[1], -this.out[2]];
  }

  at(u: number, v: number, off: number): Vec {
    const on = (k: 0 | 1 | 2) =>
      this.foot[0][k] + this.way[k] * u + this.up[k] * v + this.out[k] * off;

    return [on(0), on(1), on(2)];
  }

  shape(tone: number, spots: Spot[], off: number, glow = 0) {
    this.b.use(tone, glow);
    this.b.polygon(
      this.at(spots[0][0], spots[0][1], -5),
      spots.map(([u, v]) => this.at(u, v, off))
    );
  }

  /** Where the hips have cut it back to at a height, from the left and right. */
  span(v: number): Spot {
    const k = v / this.rise;

    const ends = [0, 1].map((side) => {
      const [x, , z] = minus(this.head[side], this.foot[0]);

      return x * this.way[0] + z * this.way[2];
    });

    return [ends[0] * k, this.length + (ends[1] - this.length) * k];
  }

  shingles() {
    const [l, r] = this.span(this.rise);
    this.shape(
      SHINGLE,
      [
        [0, 0],
        [this.length, 0],
        [r, this.rise],
        [l, this.rise],
      ],
      0.04
    );

    for (let v = 0.22; v < this.rise - 0.1; v += 0.27) {
      const [from, to] = this.span(v);
      this.shape(
        COURSE,
        [
          [from, v],
          [to, v],
          [to, v + 0.045],
          [from, v + 0.045],
        ],
        0.05
      );
    }
  }

  /** A skylight, square at its head and round at its foot. */
  skylight(u: number) {
    const outline = (half: number, foot: number, head: number): Spot[] => [
      [u - half, head],
      [u - half, foot + half * 0.7],
      [u - half * 0.75, foot + half * 0.22],
      [u - half * 0.3, foot],
      [u + half * 0.3, foot],
      [u + half * 0.75, foot + half * 0.22],
      [u + half, foot + half * 0.7],
      [u + half, head],
    ];

    const [foot, head] = [this.rise * 0.36, this.rise - 0.16];
    const ring = outline(0.6, foot, head);
    this.b.use(CREAM);
    this.b.loft([
      ring.map(([p, q]) => this.at(p, q, 0.03)),
      ring.map(([p, q]) => this.at(p, q, 0.15)),
    ]);
    this.shape(
      0x909090,
      outline(0.46, foot + 0.13, head - 0.12),
      0.16,
      0x7c7c7c
    );
  }

  /** The dark edge along its top, standing out over the shingles. */
  cap() {
    const [l, r] = this.span(this.rise);
    this.b.use(DARK);
    this.b.loft(
      [l - 0.08, r + 0.08].map((u): Vec[] => [
        this.at(u, this.rise - 0.16, 0.02),
        this.at(u, this.rise - 0.16, 0.2),
        this.at(u, this.rise + 0.06, 0.2),
        this.at(u, this.rise + 0.06, 0.02),
      ])
    );
  }

  /** A pale strap from the ridge to the gutter. */
  strap(u: number) {
    this.shape(
      CREAM,
      [
        [u - 0.05, 0],
        [u + 0.05, 0],
        [u + 0.05, this.rise],
        [u - 0.05, this.rise],
      ],
      0.09
    );
  }
}

/** The mansard, side by side round the building. */
function mansard(b: ModelBuilder) {
  const sides: [[Vec, Vec], [Vec, Vec], number[], number[]][] = [
    // The north-east wing, over the path.
    [
      [
        [15.15, 3.45, -1.85],
        [2.45, 3.45, -15.8],
      ],
      [
        [14, 6.08, -1.3],
        [1.8, 6.03, -14.5],
      ],
      [2.2, 5.25, 8.3, 11.4, 14.4, 17.3],
      [3.7, 9.85, 15.9],
    ],
    [
      [
        [2.45, 3.45, -15.8],
        [-12.1, 3.45, -16.3],
      ],
      [
        [1.8, 6.03, -14.5],
        [-11.7, 6.03, -15],
      ],
      [3, 6.2, 9.3, 12.5],
      [1.5, 4.6, 7.7, 10.9],
    ],
    [
      [
        [-12.1, 3.45, -16.3],
        [-26.7, 3.45, -2.7],
      ],
      [
        [-11.7, 6.03, -15],
        [-24.9, 6.08, -2.7],
      ],
      [2.6, 5.5, 9.2, 12.5, 15.5],
      [4, 7.4, 10.9, 14],
    ],
    [
      [
        [-26.7, 3.45, -2.7],
        [-19.1, 3.45, 5.3],
      ],
      [
        [-24.9, 6.08, -2.7],
        [-19.4, 6.03, 3.3],
      ],
      [],
      [],
    ],
    [
      [
        [-19.1, 3.45, 5.3],
        [-8, 3.45, -5.5],
      ],
      [
        [-19.4, 6.03, 3.3],
        [-8.5, 6.08, -6.9],
      ],
      [],
      [],
    ],
    [
      [
        [-8, 3.45, -5.5],
        [-1.7, 3.45, -5.1],
      ],
      [
        [-8.5, 6.08, -6.9],
        [-1.8, 6.08, -6.4],
      ],
      [],
      [],
    ],
    [
      [
        [-1.7, 3.45, -5.1],
        [7.45, 3.45, 4.95],
      ],
      [
        [-1.8, 6.08, -6.4],
        [8.1, 6.08, 4.4],
      ],
      [],
      [],
    ],
    // Over the terrace by the way in.
    [
      [
        [8.45, 4.1, 5.75],
        [15.4, 4.1, -1],
      ],
      [
        [8.1, 6.08, 4.4],
        [14, 6.08, -1.3],
      ],
      [2, 4.85, 7.7],
      [3.4, 6.3],
    ],
  ];

  for (const [foot, head, lights, straps] of sides) {
    const slope = new Slope(b, foot, head);
    slope.shingles();

    for (const u of lights) slope.skylight(u);

    for (const u of straps) slope.strap(u);
    slope.cap();
  }
}

/** The balcony's rail, its edge, and the timbers under it. */
function balcony(b: ModelBuilder, glass: PaneBuilder) {
  for (const [p, q] of [
    [
      [16.94, -2.16],
      [2.9, -17.13],
    ],
    [
      [2.9, -17.13],
      [-12.64, -17.67],
    ],
    [
      [-12.64, -17.67],
      [-28.66, -2.9],
    ],
    [
      [-28.66, -2.9],
      [-20.64, 5.64],
    ],
  ] satisfies [Place, Place][]) {
    const front = new Front(b, glass, p, q);
    const { length } = front;
    front.panel(0x6c6c6c, [0, length], [1.25, 2.34], 0.03);
    front.box(BROWN, [0, length], [0.94, 1.27], [0.02, 0.12]);
    front.box(CREAM, [0, length], [2.32, 2.42], [-0.06, 0.12]);
    const count = Math.round(length / 0.3);

    for (let i = 0; i < count; i++) {
      const u = (length * (i + 0.5)) / count;
      front.panel(DARK, [u - 0.025, u + 0.025], [1.27, 2.32], 0.045);
    }

    const posts = Math.round(length / 3);

    for (let i = 0; i <= posts; i++) {
      const u = 0.08 + ((length - 0.16) * i) / posts;
      front.box(CREAM, [u - 0.07, u + 0.07], [1, 2.5], [0.03, 0.19]);
    }

    // A truss under it, zigzag between two rails.
    const [low, high] = [-0.75, 0.86];
    const bays = Math.round(length / 1.9);

    for (const y of [low, high])
      front.stick(0x787878, [0, y], [length, y], 0.09, {
        off: -0.5,
        deep: 0.07,
      });

    for (let i = 0; i < bays; i++) {
      const [l, r] = [i, i + 1].map((n) => (length * n) / bays);
      const middle = (l + r) / 2;

      for (const [from, to] of [
        [
          [l, high],
          [middle, low],
        ],
        [
          [middle, low],
          [r, high],
        ],
      ] satisfies [Spot, Spot][])
        front.stick(0x787878, from, to, 0.07, { off: -0.5, deep: 0.06 });
    }
  }

  // The walls under it, in the dark, and the gutter over the windows.
  for (const [p, q] of [
    [
      [18.14, 1.17],
      [2.37, -15.8],
    ],
    [
      [3.01, -15.77],
      [-12.15, -16.29],
    ],
    [
      [-12.15, -16.29],
      [-26.73, -2.72],
    ],
  ] satisfies [Place, Place][]) {
    const front = new Front(b, glass, p, q);
    front.panel(DARK, [0, front.length], [-12.6, 0.94], 0.03);
    front.box(GUTTER, [0, front.length], [3.5, 3.68], [0.05, 0.42]);
  }

  // A spar leaning out from each corner over the bush.
  b.use(BROWN);
  b.cylinder([2.8, 3.5, -16.4], [3.7, 5.3, -18.6], 0.09);
  b.cylinder([-12.4, 3.5, -16.9], [-13.4, 5.3, -19], 0.09);
}

/** The tower: lattice under a shingled dome with four curved sides. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const middle: Place = [19.095, -1.2];

  // Half its sides: along the north-east wing, and square out from that.
  const along: Place = [1.235, 1.384];
  const out: Place = [1.573, -1.407];

  const corner = (a: number, o: number, size: number): Place => [
    middle[0] + (along[0] * a + out[0] * o) * size,
    middle[1] + (along[1] * a + out[1] * o) * size,
  ];

  const turns = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ];

  const ring = (size: number, y: number) =>
    turns.map(([a, o]): Vec => {
      const [x, z] = corner(a, o, size);

      return [x, y, z];
    });

  // Dark inside, with a ledge at the balcony and one under the dome.
  b.use(0x4e4e4e);
  b.loft([ring(1, -14), ring(1, 3.6)]);
  b.use(BROWN);
  b.loft([ring(1.09, 0.98), ring(1.12, 1.24)]);
  b.loft([ring(1.12, 3.52), ring(1.15, 3.8)]);

  for (let side = 0; side < 4; side++) {
    const [p, q] = [turns[side], turns[(side + 1) % 4]];

    const wall = new Front(
      b,
      glass,
      corner(p[0], p[1], 1),
      corner(q[0], q[1], 1)
    );

    const { length } = wall;

    for (const [low, high] of [
      [1.24, 3.55],
      [-3.4, 0.98],
    ]) {
      const across = 9;
      const up = Math.round((high - low) / 0.33);

      for (let i = 0; i <= across; i++) {
        const u = 0.12 + ((length - 0.24) * i) / across;
        wall.panel(LATTICE, [u - 0.06, u + 0.06], [low, high], 0.02);
      }

      for (let i = 0; i <= up; i++) {
        const y = low + 0.06 + ((high - low - 0.12) * i) / up;
        wall.panel(LATTICE, [0.06, length - 0.06], [y - 0.06, y + 0.06], 0.024);
      }

      for (const u of [0.06, length / 2, length - 0.06])
        wall.stick(0x7c7c7c, [u, low], [u, high], 0.14, {
          off: 0.02,
          deep: 0.05,
        });

      const rail = low < 0 ? -1.2 : 2.35;
      wall.stick(0x6a6a6a, [0, rail], [length, rail], 0.14, {
        off: 0.02,
        deep: 0.06,
      });
    }
  }

  const dome = [
    [3.8, 1.04],
    [4.5, 1.04],
    [5.15, 0.98],
    [5.7, 0.86],
    [6.25, 0.64],
    [6.7, 0.37],
    [7.05, 0.02],
  ];

  b.use(CEDAR);

  for (let i = 1; i < dome.length; i++)
    b.loft(
      [ring(dome[i - 1][1], dome[i - 1][0]), ring(dome[i][1], dome[i][0])],
      {
        caps: false,
      }
    );

  // A shadow under each course of shingles.
  b.use(JOINT);

  for (let y = 3.98; y < 6.85; y += 0.2) {
    const i = dome.findIndex(([high]) => high > y + 0.03);
    const [[low, wide], [high, narrow]] = [dome[i - 1], dome[i]];

    const half = (up: number) =>
      wide + ((narrow - wide) * (up - low)) / (high - low) + 0.012;

    const [foot, head] = [ring(half(y), y), ring(half(y + 0.035), y + 0.035)];

    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      b.quad([middle[0], y - 1, middle[1]], foot[k], foot[n], head[n], head[k]);
    }
  }

  b.use(CREAM);
  b.cylinder([middle[0], 7, middle[1]], [middle[0], 8.8, middle[1]], 0.035);
}

export const treeHouse: Civic = {
  id: "tree-house",
  name: "The Tree House",
  osm: 258589302,
  site: [1747903.6, 5428415.2, 74.8],
  create: () => {
    const solid = new ModelBuilder();

    // The windows are the block's own, so nothing's put in this.
    const unused = new PaneBuilder();

    mansard(solid);
    balcony(solid, unused);
    tower(solid, unused);

    return { solid: solid.build() };
  },
};
