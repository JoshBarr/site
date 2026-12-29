import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { Front, type Hole, type Spot } from "./joinery";
import type { Place } from "./plan";
import type { PaneBuilder } from "./shapes";
import {
  BASALT,
  CONCRETE,
  CREAM,
  DARK_STONE,
  PALE_STONE,
  panes,
  roll,
  WHITE,
} from "./tePapaParts";

// The long dark wall of Te Papa from the harbour back along the lagoon: its
// stones, the prow and the lookout at its end, the glass boxes that hang on it,
// and the leaning stone wall under the marae's terrace.
//
// The council's block takes all that hangs over down to the ground, so the
// boxes, the lookout and the wall's end were towers. Where things are is off
// the council's 2022 survey with photos on it, which has them as they are. The
// wall's steps, its courses and its darker stones are off Jasmax's photo from
// over the harbour, laid flat on the wall by the camera that fits the survey's
// corners to a few centimetres. Past the boxes, where the photo can't see, the
// stones are only like it, and so are the small windows low down.

/** The wall's face, from the prow's foot back along the lagoon. */
const FACE = { from: [62.16, -78.73], to: [-31, -2.72] } as const;

/** Where the wall gives way to the shaded glass at its city end. */
const END = 88.9;

/** Its stones: how high and wide they are, and where a joint each way is. */
const COURSE = 0.89;
const STONE = 1.745;
const JOINT = { along: 13.65, up: 15.05 };

/** How wide the prow and the wall's end over it are, and its other steps. */
const WIDE = 4.42;
const THICK = 0.9;

/** The terrace's paving. */
export const TERRACE = 14.4;

/**
 * The wall's edge against the sky, from the water up: the prow, the end that
 * leans in and out again, and the steps up to the city.
 */
const EDGE: Spot[] = [
  [0, -4],
  [0, -1],
  [1.1, 2.65],
  [10.7, 3.2],
  [12.75, 9.8],
  [10.95, 15.15],
  [29.9, 15.15],
  [29.2, 16.5],
  [39, 16.5],
  [37.9, 19.95],
  [56.6, 19.95],
  [56.3, 21.45],
  [65.6, 21.45],
  [64.2, 25.9],
];

/** Its darker stones. */
const DARKER: Hole[] = [
  [3.2, 6.7, -0.1, 0.9],
  [19, 25.9, 2.5, 3.5],
  [27.6, 39.8, 4.3, 5.2],
  [11, 15.4, 5.2, 6.1],
  [33, 39.2, 7.9, 8.8],
  [18.9, 29.3, 8.8, 9.7],
  [11, 20.6, 11.4, 12.4],
  [27.6, 32.9, 11.4, 12.4],
  [31.1, 43.4, 14.1, 15.1],
  [41.6, 45, 16.8, 17.8],
  [54.2, 61.1, 14.1, 15.1],
  [54, 64.8, 11.4, 12.4],
  [68.5, 75.7, 12.3, 13.3],
  [59.5, 70, 18.6, 19.6],
  [73.8, 80.7, 15, 16],
  [66.7, 77.2, 22.2, 23.2],
  [78.9, 87.6, 19.4, 20.5],
  [80.7, 86, 13.2, 14.2],
];

const STONES = [
  BASALT,
  BASALT,
  BASALT,
  BASALT,
  BASALT,
  0x5f5f5f,
  0x515151,
  0x666666,
];

export const darkFace = (b: ModelBuilder, glass: PaneBuilder) =>
  new Front(b, glass, FACE.from, FACE.to);

/** Where the wall's edge is at a height, just over it or just under. */
function edgeAt(y: number, over: boolean) {
  for (let i = 1; i < EDGE.length; i++) {
    const [p, q] = [EDGE[i - 1], EDGE[i]];

    if (p[1] < q[1] && (over ? y >= p[1] && y < q[1] : y > p[1] && y <= q[1]))
      return p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]);
  }

  return END;
}

/** The face, stone by stone, with those alike side by side as one. */
function face(front: Front) {
  const steps = new Set(EDGE.map(([, y]) => y));
  const [foot, top] = [EDGE[0][1], EDGE[EDGE.length - 1][1]];

  for (let y = JOINT.up - 30 * COURSE; y < top; y += COURSE)
    if (y > foot) steps.add(y);

  const levels = [...steps].sort((p, q) => p - q);

  for (let i = 1; i < levels.length; i++) {
    const [low, high] = [levels[i - 1], levels[i]];

    if (high - low < 0.02) continue;

    const [l, k] = [edgeAt(low, true), edgeAt(high, false)];
    const middle = (low + high) / 2;
    const row = Math.floor((middle - JOINT.up) / COURSE);
    const joint = Math.ceil((Math.max(l, k) + 0.35 - JOINT.along) / STONE);

    const toneOf = (column: number) => {
      const u = JOINT.along + (column + 0.5) * STONE;

      return DARKER.some(
        ([from, to, down, up]) =>
          u > from && u < to && middle > down && middle < up
      )
        ? DARK_STONE
        : STONES[
            Math.floor(roll(column * 31 + row * 977 + 40_000) * STONES.length)
          ];
    };

    const at = (column: number) =>
      Math.min(JOINT.along + column * STONE, END - 0.02);

    front.shape(
      0x343434,
      [
        [l, low],
        [END, low],
        [END, high],
        [k, high],
      ],
      -0.04
    );

    const last = Math.ceil((END - JOINT.along) / STONE);
    let from = joint - 1;

    for (let column = joint; column <= last; column++) {
      if (column < last && toneOf(column) === toneOf(from)) continue;

      const first = from < joint;
      front.shape(
        toneOf(from),
        [
          [first ? l : at(from), low],
          [at(column) - 0.03, low],
          [at(column) - 0.03, high - 0.03],
          [first ? k : at(from), high - 0.03],
        ],
        0
      );
      from = column;
    }
  }
}

/** A strip of the wall's edge from `p` to `q`, `wide` m back, in stones. */
function facet(
  b: ModelBuilder,
  front: Front,
  [p, q]: [Spot, Spot],
  wide: number,
  [across, up]: [number, number],
  tones: number[]
) {
  const [du, dy] = [q[0] - p[0], q[1] - p[1]];

  const at = (i: number, j: number): Vec =>
    front.at(p[0] + (du * j) / up, p[1] + (dy * j) / up, (-wide * i) / across);

  const inside = front.at(
    (p[0] + q[0]) / 2 + dy * 5,
    (p[1] + q[1]) / 2 - du * 5,
    -wide / 2
  );

  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const pick = roll(i * 13 + j * 71 + Math.round(p[1] * 10) + 900);
      b.use(tones[Math.floor(pick * tones.length)]);
      b.quad(inside, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1));
    }
}

/** The prow, the end over it, and the tops and backs of the steps. */
function edges(b: ModelBuilder, front: Front) {
  const prow = [0x505050, 0x565656, 0x4a4a4a];
  const step = (i: number): [Spot, Spot] => [EDGE[i], EDGE[i + 1]];
  facet(b, front, step(0), WIDE, [1, 1], [0x464646]);
  facet(b, front, step(1), WIDE, [3, 4], prow);
  facet(b, front, step(2), WIDE, [3, 5], [0x484848, 0x4e4e4e]);
  facet(
    b,
    front,
    step(3),
    WIDE,
    [3, 7],
    [0x545454, 0x565656, 0x585858, 0x525252, 0x3c3c3c]
  );
  facet(b, front, step(4), WIDE, [3, 6], [0x3c3c3c, 0x3f3f3f, 0x393939]);

  for (let i = 6; i < EDGE.length - 1; i++)
    facet(b, front, step(i), THICK, [1, 1], [BASALT]);
  facet(b, front, [EDGE[13], [END, 25.9]], THICK, [1, 1], [BASALT]);

  // Its other side, down to the leaning wall and the ground.
  const back = (spots: Spot[], off: number) => {
    b.use(0x545454);
    b.polygon(
      front.at(spots[0][0] + 0.5, spots[0][1] + 0.5, 0),
      spots.map(([u, y]) => front.at(u, y, off))
    );
  };

  back(
    [
      [0, -1],
      [13.6, -1],
      [13.6, 3.2],
      [10.7, 3.2],
      [1.1, 2.65],
    ],
    -WIDE
  );
  back(
    [
      [10.7, 2],
      [13.6, 2],
      [15.7, 9.8],
      [12.75, 9.8],
    ],
    -WIDE
  );
  back(
    [
      [12.75, 9.8],
      [15.7, 9.8],
      [17.4, 15.15],
      [10.95, 15.15],
    ],
    -WIDE
  );

  for (const [l, r, low, high] of [
    [11.2, 29.9, TERRACE, 15.15],
    [56.4, 65.4, 20.1, 21.45],
    [64.4, END, 24.6, 25.9],
  ])
    back(
      [
        [l, low],
        [r, low],
        [r, high],
        [l, high],
      ],
      -THICK
    );

  // The walk behind it, and a gutter where it's lower than the roofs.
  b.use(0xa4a4a4);
  b.quad(
    front.at(20, 0, -2),
    front.at(11, TERRACE, -0.8),
    front.at(47, TERRACE, -0.8),
    front.at(47, TERRACE, -5.2),
    front.at(11, TERRACE, -WIDE)
  );
  b.use(0x505050);
  b.quad(
    front.at(45, 0, -2),
    front.at(37.6, 19.85, -0.8),
    front.at(57, 19.85, -0.8),
    front.at(57, 19.85, -2.7),
    front.at(37.6, 19.85, -2.7)
  );
}

/** Steel rails from spot to spot at the wall's end. */
function railing(
  front: Front,
  spots: [along: number, off: number][],
  foot: number
) {
  for (let i = 1; i < spots.length; i++) {
    const [p, q] = [spots[i - 1], spots[i]];

    for (const [y, half] of [
      [1.08, 0.035],
      [0.7, 0.018],
      [0.35, 0.018],
    ])
      front.bar(0xb0b0b0, [p[0], foot + y, p[1]], [q[0], foot + y, q[1]], half);

    const posts = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1])));

    for (let j = i > 1 ? 1 : 0; j <= posts; j++) {
      const [u, off] = [0, 1].map((k) => p[k] + ((q[k] - p[k]) * j) / posts);
      front.bar(0x9a9a9a, [u, foot, off], [u, foot + 1.08, off], 0.03);
    }
  }
}

/** The balcony over the prow, on red beams and two struts. */
function lookout(front: Front) {
  const red = 0x565656;
  const [out, back] = [9.17, 11.9];
  const [near, far] = [-4.24, -0.8];
  front.box(0x8a8a8a, [out, back], [14.1, TERRACE], [near, far]);

  for (const off of [near + 0.35, (near + far) / 2, far - 0.35])
    front.box(red, [out - 0.7, back], [13.86, 14.1], [off - 0.08, off + 0.08]);
  front.box(red, [9.75, 9.95], [13.7, 13.86], [near - 0.4, far + 0.4]);

  for (const off of [near + 0.6, far - 0.6])
    front.bar(red, [9.85, 13.75, off], [12.55, 10.5, -2.5], 0.09);
  front.box(0xa0a0a0, [12.3, 12.8], [10.1, 10.7], [-2.8, -2.2]);

  railing(
    front,
    [
      [back, far],
      [out, far],
      [out, near],
      [back, near],
      [17.4, near],
    ],
    TERRACE
  );
}

/** One of the white boxes on the wall: a window, and a panel beside it. */
function box(
  b: ModelBuilder,
  glass: PaneBuilder,
  front: Front,
  [l, r, low, high]: Hole
) {
  const out = 0.82;
  const t = 0.24;
  const middle = l + (r - l) * 0.48;
  front.box(WHITE, [l, r], [high - t, high], [0, out]);
  front.box(WHITE, [l, r], [low, low + t], [0, out]);
  front.box(WHITE, [l, l + 0.12], [low, high], [0, out]);
  front.box(WHITE, [middle, r], [low, high], [0, out]);
  panes(b, glass, front, [l + 0.12, middle], low + t, () => high - t, {
    across: 5,
    rise: (high - low) / 2,
    off: out - 0.25,
  });

  // A pleated skirt, and the strip of window under it.
  front.box(0x8a8a8a, [l + 0.1, r - 0.1], [low - 0.3, low], [0, 0.4]);

  for (let u = l + 0.15; u < r - 0.3; u += 0.44)
    front.panel(0xbcbcbc, [u, u + 0.25], [low - 0.3, low], 0.42);

  panes(b, glass, front, [l + 0.3, l + 3.5], low - 2.6, () => low - 2, {
    across: 2,
    rise: 0,
    off: 0.03,
  });
}

/** The tall glass box where the bridge comes in, and the long one across it. */
function lanterns(b: ModelBuilder, glass: PaneBuilder, front: Front) {
  const out = 2.2;
  const [l, m, r] = [39.1, 45, 48.05];

  // What the bridge comes into.
  front.box(0xa4a4a4, [42, r], [2.4, 7.8], [0, out - 0.05]);

  for (const [from, low, high] of [
    [l, 7.75, 8.05],
    [l, 11.25, 11.54],
    [m - 0.1, 18.35, 18.81],
  ])
    front.box(WHITE, [from, r + 0.05], [low, high], [-THICK, out + 0.04]);

  const ahead = new Front(b, glass, front.place(l, out), front.place(r, out));
  const wide = r - l;
  panes(b, glass, ahead, [0.12, 5], 8.05, () => 11.25, {
    across: 6,
    rise: 0,
    off: -0.1,
  });
  ahead.panel(WHITE, [5, wide], [8, 11.3], 0);
  panes(b, glass, ahead, [m - l + 0.1, wide - 0.6], 11.54, () => 18.35, {
    across: 2,
    rise: 3.4,
    lit: 0x505050,
    off: -0.1,
  });
  ahead.box(WHITE, [wide - 0.6, wide], [11.5, 18.4], [-0.4, 0]);

  for (const [u, low, high, up] of [
    [l, 8.05, 11.25, 0],
    [m, 11.54, 18.35, 1.7],
  ]) {
    const side = new Front(b, glass, front.place(u, 0), front.place(u, out));
    panes(b, glass, side, [0.05, out - 0.08], low, () => high, {
      across: 2,
      rise: up,
      lit: up ? 0x505050 : undefined,
      off: -0.08,
    });
  }

  const far = new Front(b, glass, front.place(r, out), front.place(r, 0));
  far.panel(CONCRETE, [0, out], [2.4, 18.8], 0);
}

/** The pale stone wall that leans back under the terrace, over the block's. */
function leaning(b: ModelBuilder) {
  const [across, up] = [11, 14];
  const inside: Vec = [50, -10, -45];

  // Its foot, out from the block's by a little, and how far back it leans.
  const [p, q]: [Place, Place] = [
    [67.2, -51.86],
    [54.67, -66.76],
  ];

  const lean: Place = [-3.3, 2.7];

  const at = (i: number, j: number, off = 0): Vec => {
    const [u, v] = [i / across, j / up];

    const [x, z] = ([0, 1] as const).map(
      (k) => p[k] * (1 - u) + q[k] * u + lean[k] * v
    );

    return [x - off, 2.27 + 12.05 * v - off / 3, z + off * 0.8];
  };

  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const pick = roll(i * 17 + j * 83 + 3_000);

      // A few at its foot are newer.
      const tone =
        j < 2 && i > 5 && i < 10
          ? 0xa0a0a0
          : [0x848484, 0x808080, 0x7c7c7c, 0x888888][Math.floor(pick * 4)];

      b.use(tone);

      const [r, s] = [at(i + 1, j + 1), at(i, j + 1)];
      r[1] -= 0.04;
      s[1] -= 0.04;
      b.quad(inside, at(i, j), at(i + 1, j), r, s);
    }

  b.use(0x4c4c4c);
  b.quad(
    inside,
    at(0, 0, 0.04),
    at(across, 0, 0.04),
    at(across, up, 0.04),
    at(0, up, 0.04)
  );
}

export function harbourWall(b: ModelBuilder, glass: PaneBuilder) {
  const front = darkFace(b, glass);
  face(front);
  edges(b, front);
  lookout(front);
  leaning(b);
  lanterns(b, glass, front);

  for (const at of [
    [49.3, 56.4, 7.55, 11.1],
    [58, 65.1, 6.91, 10.46],
    [66.7, 73.8, 6.32, 9.87],
    [75.5, 82.6, 5.68, 9.23],
  ] as const)
    box(b, glass, front, at);

  // The skirting of the wall's paler stones by the water.
  front.panel(PALE_STONE, [0.05, 60], [-0.98, -0.8], 0.02);
  front.panel(CREAM, [18.95, 20.7], [10.65, 11.45], 0.02);
}
