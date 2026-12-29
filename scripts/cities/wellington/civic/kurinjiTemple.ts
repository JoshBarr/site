import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import { edging, wallAt } from "./stMarysKarori";
import type { Civic } from "./types";

// The Kurinji Kumaran Temple in Newlands: a big pale hall with a raised roof
// over its shrine, and an east front in dark red and white stripes, like the
// walls of temples in South India, with three small gabled porches.
//
// All of it is off the council's aerial photos of 2022 and 2025. They show no
// carved towers, so there are none here. What stands on the middle porch is a
// dark box with something pale in it, about 1 m wide: it's drawn as a small
// shrine with a figure, and its cap and finial are guessed. So is how deep the
// red panels in the porches are.

const WHITE = 0xc8c8c8;
const RED = 0x4e4e4e;
const STONE = 0x8a8a8a;

type Up = (down: number) => number;

/** Heights on the east front's picture, on the north's, and on the gable's. */
const up: Up = (down) => 6.21 - down;
const north: Up = (down) => 7.48 - down;
const west: Up = (down) => 9.04 - down;

/** White stripes down a dark red wall, over a grey base. */
function stripes(
  side: Elevation,
  red: readonly (readonly [Span, Span])[],
  white: readonly (readonly [Span, Span])[]
) {
  const { b } = side;
  b.use(RED);

  for (const [span, [top, foot]] of red)
    side.block(span, [up(foot), up(top)], 0.03);

  b.use(WHITE);

  for (const [span, [top, foot]] of white)
    side.block(span, [up(foot), up(top)], 0.07);
}

/** A porch's front: a red panel in a white frame, between two white posts. */
function porch(
  side: Elevation,
  [l, r]: Span,
  [top, sill]: Span,
  posts: readonly Span[]
) {
  const { b } = side;
  const middle = (l + r) / 2;
  const peak = up(top);
  const shoulder = peak - (r - l) * 0.19;

  // The panel's head follows the porch's gable.
  b.use(RED, 0x1c1c1c);

  side.face(
    [
      [l, up(sill), 0.03],
      [r, up(sill), 0.03],
      [r, shoulder, 0.03],
      [middle, peak, 0.03],
      [l, shoulder, 0.03],
    ],
    [0, 0, 1]
  );

  // A pair of doors in it.
  b.use(0x3e3e3e);
  side.block([middle - 0.02, middle + 0.02], [up(sill), peak - 0.12], 0.05);

  for (const d of [-0.42, 0.42])
    side.block(
      [middle + d * (r - l) - 0.03, middle + d * (r - l) + 0.03],
      [up(sill), shoulder],
      0.05
    );

  b.use(WHITE);
  side.block([l - 0.18, l], [up(sill), shoulder], 0.12);
  side.block([r, r + 0.18], [up(sill), shoulder], 0.12);
  side.block([l - 0.18, r + 0.18], [up(sill + 0.12), up(sill)], 0.14);

  for (const [from, to, low, high] of [
    [l - 0.18, middle, shoulder, peak],
    [middle, r + 0.18, peak, shoulder],
  ])
    side.shape(
      [
        [from, low],
        [to, high],
        [to, high + 0.1],
        [from, low + 0.1],
      ],
      0.12
    );

  for (const span of posts) {
    side.block(span, [up(5.75), up(3.32)], 0.1);
    side.block([span[0] - 0.04, span[1] + 0.04], [up(3.44), up(3.32)], 0.14);
    side.block([span[0] - 0.04, span[1] + 0.04], [up(5.85), up(5.7)], 0.14);
  }

  b.use(STONE);
  side.block([l - 0.3, r + 0.3], [up(sill + 0.24), up(sill + 0.12)], 0.2);
}

/** The small shrine on the middle porch's roof, against the hall's gable. */
function shrine(side: Elevation) {
  const { b } = side;
  const [l, r] = [24.08, 25.13];
  const middle = (l + r) / 2;
  b.use(0x6e6e6e);
  side.block([l, r], [up(2.95), up(2.3)], 0.62);
  side.block([l + 0.06, l + 0.22], [up(2.3), up(1.35)], 0.55);
  side.block([r - 0.22, r - 0.06], [up(2.3), up(1.35)], 0.55);
  b.use(0x484848);
  side.block([l + 0.22, r - 0.22], [up(2.3), up(1.35)], 0.3);
  b.use(0x808080);
  side.block([l - 0.07, r + 0.07], [up(1.35), up(1.2)], 0.68);
  side.block([l + 0.08, r - 0.08], [up(1.2), up(1.06)], 0.56);
  side.block([l + 0.26, r - 0.26], [up(1.06), up(0.92)], 0.42);

  // A figure in it, sitting, and a finial on top.
  b.use(0xa8a8a8);
  side.block([middle - 0.22, middle + 0.22], [up(2.3), up(2.08)], 0.5, 0.3);
  side.block([middle - 0.13, middle + 0.13], [up(2.08), up(1.78)], 0.45, 0.3);
  side.disc(middle, up(1.67), 0.1, 0.42, { sides: 8, back: 0.3 });
  b.use(0x9a9a9a);

  const ring = (y: number, r: number): Vec[] =>
    [0, 1, 2, 3, 4, 5].map((i) => {
      const turn = (i / 3) * Math.PI;

      return side.at([
        middle + r * Math.cos(turn),
        up(0.92) + y,
        0.2 + r * Math.sin(turn),
      ]);
    });

  b.loft([ring(0, 0.09), ring(0.08, 0.13), ring(0.17, 0.05), ring(0.36, 0.01)]);
}

function front(b: ModelBuilder) {
  // The hall's wall between the porches.
  const hall = wallAt(b, [4.47, 0.11], [6.71, -11.37], 18.76);

  stripes(
    hall,
    [
      [
        [19.4, 20.76],
        [3.12, 5.72],
      ],
      [
        [20.76, 22.7],
        [4.5, 5.72],
      ],
      [
        [26.5, 28.45],
        [4.5, 5.72],
      ],
      [
        [28.45, 29.9],
        [3.12, 5.72],
      ],
    ],
    [
      [
        [19.78, 20.2],
        [3.12, 5.72],
      ],
      [
        [20.58, 20.76],
        [3.12, 5.72],
      ],
      [
        [20.76, 20.95],
        [4.55, 5.72],
      ],
      [
        [21.32, 21.72],
        [4.55, 5.72],
      ],
      [
        [22.04, 22.48],
        [4.55, 5.72],
      ],
      [
        [26.74, 27.18],
        [4.55, 5.72],
      ],
      [
        [27.5, 27.93],
        [4.55, 5.72],
      ],
      [
        [28.25, 28.45],
        [4.55, 5.72],
      ],
      [
        [28.45, 28.67],
        [3.12, 5.72],
      ],
      [
        [29.02, 29.42],
        [3.12, 5.72],
      ],
    ]
  );

  // White frames round the paired windows, and small panes over them.
  for (const [l, r] of [
    [20.8, 22.65],
    [26.6, 28.4],
  ]) {
    const middle = (l + r) / 2;
    b.use(WHITE);
    side(hall, [l - 0.05, r + 0.05], [3.12, 3.2], 0.09);
    side(hall, [l - 0.05, r + 0.05], [4.45, 4.55], 0.12);
    side(hall, [middle - 0.05, middle + 0.05], [3.2, 4.45], 0.09);
    b.use(0x8c8c8c);

    for (let i = 1; i < 8; i++)
      if (i !== 4) {
        const u = l + ((r - l) * i) / 8;
        side(hall, [u - 0.012, u + 0.012], [3.2, 4.45], 0.05);
      }

    for (let i = 1; i < 4; i++) {
      const down = 3.2 + 0.3125 * i;
      side(hall, [l, r], [down - 0.012, down + 0.012], 0.05);
    }
  }

  shrine(hall);

  porch(
    wallAt(b, [4.92, 3.21], [5.65, -0.24], 15.82),
    [16.98, 18.67],
    [2.95, 4.7],
    [
      [16.15, 16.38],
      [18.86, 19.1],
    ]
  );

  porch(
    wallAt(b, [6.07, -3.61], [6.84, -7.2], 22.73),
    [23.92, 25.6],
    [2.93, 4.85],
    [
      [23.13, 23.36],
      [25.82, 26.06],
    ]
  );

  porch(
    wallAt(b, [7.18, -10.72], [7.93, -14.23], 29.92),
    [31.2, 32.83],
    [3, 4.82],
    [
      [30.32, 30.58],
      [32.97, 33.25],
    ]
  );

  // The north end is the other way about: white, with red stripes.
  const end = wallAt(b, [6.23, -11.46], [7.38, -17.29], 30.45);
  b.use(WHITE);
  end.block([33.55, 36.36], [up(3.9), up(3.3)], 0.03);
  end.block([34.1, 36.36], [up(4.4), up(3.9)], 0.03);
  end.block([33.55, 36.36], [up(5.9), up(4.4)], 0.03);
  b.use(RED);

  for (const [l, r, top] of [
    [33.88, 34.12, 4.5],
    [34.63, 34.93, 3.42],
    [35.4, 35.67, 3.42],
  ])
    end.block([l, r], [up(5.9), up(top)], 0.05);
}

/** A block standing on a wall, between two depths down the picture. */
function side(
  wall: Elevation,
  span: Span,
  [top, foot]: Span,
  out: number,
  measure = up
) {
  wall.block(span, [measure(foot), measure(top)], out);
}

function back(b: ModelBuilder) {
  // The west gable's white frames round its threes of windows.
  const gable = wallAt(b, [-16.19, -20.59], [-20.19, -0.17], 0);

  for (const [l, r, top, foot] of [
    [7.48, 9.54, 3.45, 4.2],
    [11.56, 13.64, 3.43, 4.22],
    [14.57, 16.65, 4.28, 5.12],
  ]) {
    const pane = (r - l) / 3;
    b.use(WHITE);
    side(gable, [l, r], [top, top + 0.09], 0.07, west);
    side(gable, [l, r], [foot - 0.1, foot], 0.09, west);

    for (const i of [0, 1, 2, 3])
      side(
        gable,
        [l + pane * i - 0.055, l + pane * i + 0.055],
        [top, foot],
        0.07,
        west
      );
  }

  // The pale panel up its middle, with a sign on it.
  b.use(0xbcbcbc);
  side(gable, [9.75, 11.35], [2.95, 5.05], 0.05, west);
  b.use(0xd8d8d8);
  side(gable, [9.95, 11.15], [3.5, 3.9], 0.09, west);
  b.use(WHITE);
  side(gable, [0.05, 20.75], [5.18, 5.3], 0.07, west);

  // A handrail beside the path down the north side.
  const path = wallAt(b, [0.03, -17.41], [-16.19, -20.59], 10.53);
  b.use(0x7a7a7a);
  const rail = (u: number) => north(6.45 - ((u - 17.3) * 0.95) / 9.2);

  for (const u of [17.3, 18.84, 20.37, 21.9, 23.44, 24.97, 26.5])
    path.block([u - 0.03, u + 0.03], [rail(u) - 1.6, rail(u)], 1.46, 1.4);

  for (const drop of [0, 0.45])
    path.shape(
      [
        [17.3, rail(17.3) - drop - 0.06],
        [26.5, rail(26.5) - drop - 0.06],
        [26.5, rail(26.5) - drop],
        [17.3, rail(17.3) - drop],
      ],
      1.45,
      1.41
    );
}

/** White boards along the roofs, from the left as seen from outside. */
const EDGES: Vec[][] = [
  // The hall's east gable, and the lower roofs either side of it.
  [
    [4.84, 4.75, 0.64],
    [6.04, 6.71, -5.65],
    [7.26, 4.81, -11.72],
  ],
  [
    [3.98, 3.12, 4.54],
    [4.83, 4.58, 0.18],
  ],
  [
    [6.67, 4.61, -11.38],
    [7.49, 3.18, -15.52],
    [7.91, 3, -17.63],
    [-0.43, 3, -19.32],
  ],
  // The porches.
  [
    [5.36, 2.75, 3.31],
    [5.74, 3.4, 1.56],
    [6.19, 2.59, -0.58],
  ],
  [
    [6.52, 2.76, -3.51],
    [6.89, 3.42, -5.28],
    [7.38, 2.6, -7.55],
  ],
  [
    [7.62, 2.76, -10.63],
    [8, 3.42, -12.42],
    [8.46, 2.59, -14.58],
  ],
  // The hall's west gable and its long eaves.
  [
    [0.12, 3.39, -17.85],
    [-16.55, 3.39, -21.11],
    [-18.62, 6.75, -10.47],
    [-20.71, 3.38, 0.18],
    [-3.63, 3.38, 3.52],
  ],
  // The raised roof.
  [
    [-13.3, 7.42, -4.34],
    [-7.31, 7.43, -3.15],
    [-6.33, 9.15, -8.04],
    [-5.36, 7.43, -12.91],
    [-11.36, 7.43, -14.1],
    [-12.33, 9.15, -9.24],
    [-13.3, 7.42, -4.34],
  ],
  // The rooms to the south.
  [
    [2.99, 2.13, 10.58],
    [3.64, 3.35, 7.45],
    [3.95, 2.76, 5.9],
  ],
  [
    [-7.42, 2.72, 17.26],
    [-4.51, 3.19, 17.87],
    [-1.37, 2.72, 18.52],
    [-0.31, 2.71, 13.43],
  ],
];

function temple(b: ModelBuilder) {
  front(b);
  back(b);
  b.use(WHITE);

  for (const line of EDGES)
    for (let i = 1; i < line.length; i++) edging(b, line[i - 1], line[i], 0.18);

  // The terrace's white coping, and the low walls of the ramp up to it.
  const terrace = wallAt(b, [5.14, 10.11], [6.66, 2.88], 0);
  terrace.block([0, terrace.length], [1.86, 2.1], 0.06);
  terrace.block([0, 0.2], [-2.4, 2.1], 0.08);
  terrace.block([terrace.length - 0.2, terrace.length], [-2.4, 2.1], 0.08);
}

export const kurinjiTemple: Civic = {
  id: "kurinjiTemple",
  name: "Kurinji Kumaran Temple",
  osm: 627900358,
  site: [1752738.6, 5434911.3, 191.1],
  create: () => {
    const b = new ModelBuilder();
    temple(b);

    return { solid: b.build() };
  },
};
