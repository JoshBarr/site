import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  bar,
  barges,
  boards,
  light,
  ruled,
  slopeAt,
  strip,
} from "./chapelParts";
import type { Elevation, Span } from "./elevation";
import type { Place } from "./plan";
import { panelled, sash } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Inverlochy House on Inverlochy Place, Thomas Turnbull's of 1878 for Thomas
// Kennedy Macdonald: an art school since 1980, in pale weatherboards.
//
// The council's block of 2022 has its roofs and its walls. Its front has a
// two-storey bay as a plain prism and no porch, so both are cut out of it. The
// bay, the quoins, the bracketed gable, the porch with its balcony, the wing's
// windows and the steps down the bank are off Tom Ackroyd's photo (2020) and
// Ballofstring's (2014), both on Wikimedia Commons.
//
// Guessed: how far in the porch and the balcony go, and how the steps meet the
// bank, which is drawn lower than it is.

const WALL = 0x868686;
const JOINT = 0x646464;
const TRIM = 0xc4c4c4;
const PANEL = 0xb4b4b4;
const DOOR = 0x505050;
const DOOR_PANEL = 0x5e5e5e;
const STONE = 0x6e6e6e;
const TREAD = 0x7c7c7c;
const FLOOR = 0x707070;
const DIM = 0x767676;
const STEEL = 0xa8a8a8;
const EDGE = 0x4c4c4c;

const FRAME = { trim: TRIM, across: 1, up: 2, wide: 0.1, glow: 0x74 };

/** `along` the front to the north-east, and `out` from it, down the bank. */
const on = (along: number, out: number): Place => [
  along * 0.4108 + out * 0.9117,
  along * -0.9117 + out * 0.4108,
];

const at = (along: number, out: number, y: number): Vec => {
  const [x, z] = on(along, out);

  return [x, y, z];
};

/** The front's three walls: the gabled wing's, the porch's and the plain wing's. */
const GABLED = 10.71;
const PORCH = 10.57;
const PLAIN = 11.89;

/** The porch runs from one wing to the other. */
const LEFT = 0.08;
const RIGHT = 2.31;

const LOW = -3;
const DECK = 0.35;
const BALCONY = 4.2;

const HEIGHTS = { sill: 1.5, head: 3.72, cornice: 4.2, apron: 4.5 } as const;

/** The bay's corners on plan, `more` m out from the smaller storey's walls. */
const ring = (more: number): Span[] => [
  [-4.8 - more * 1.2, GABLED],
  [-3.95 - more * 0.53, 11.97 + more],
  [-2.17 + more * 0.53, 11.97 + more],
  [-1.34 + more * 1.2, GABLED],
];

/** What's between two of the bay's lines, `under` where it looks down. */
function skirt(
  b: ModelBuilder,
  [low, y]: Span,
  [high, top]: Span,
  under = false
) {
  const [p, q] = [ring(low), ring(high)];
  const inside = under ? at(-3.07, 10.7, top + 3) : at(-3.07, 10.7, y - 0.5);

  for (let i = 1; i < p.length; i++)
    b.quad(
      inside,
      at(...p[i - 1], y),
      at(...p[i], y),
      at(...q[i], top),
      at(...q[i - 1], top)
    );
}

/** One of its three sides, as a wall of its own. */
const facet = (b: ModelBuilder, more: number, i: number) => {
  const line = ring(more);
  const e = ruled(b, on(...line[i]), on(...line[i + 1]));

  const [from, to] = [line[i], line[i + 1]].map(([along, out]) =>
    on(along, out)
  );

  const way = [(to[0] - from[0]) / e.length, (to[1] - from[1]) / e.length];
  const u = from[0] * way[0] + from[1] * way[1];

  return { e, middle: u + e.length / 2, half: e.length / 2 };
};

/** The bay: boards, tall sashes in white, and a heavy cornice, then less of it. */
function bay(b: ModelBuilder, glass: PaneBuilder) {
  const { sill, head, cornice, apron } = HEIGHTS;
  const big = 0.14;

  b.use(WALL);
  skirt(b, [big, LOW], [big, sill - 0.1]);

  for (const i of [0, 1, 2]) {
    const { e, middle, half } = facet(b, big, i);
    boards(e, [-2, sill - 0.12], () => [middle - half, middle + half], {
      paint: JOINT,
      every: 0.2,
    });
  }

  b.use(TRIM);
  skirt(b, [big, sill - 0.1], [big + 0.1, sill - 0.1], true);
  skirt(b, [big + 0.1, sill - 0.1], [big + 0.08, sill + 0.04]);
  skirt(b, [big + 0.08, sill + 0.04], [big, sill + 0.06]);
  b.use(PANEL);
  skirt(b, [big, sill + 0.06], [big, head + 0.12]);
  b.use(TRIM);
  skirt(b, [big, head + 0.12], [big + 0.05, head + 0.14], true);
  skirt(b, [big + 0.05, head + 0.14], [big + 0.07, cornice - 0.16]);
  skirt(b, [big + 0.07, cornice - 0.16], [big + 0.38, cornice - 0.13], true);
  skirt(b, [big + 0.38, cornice - 0.13], [big + 0.46, cornice + 0.06]);
  skirt(b, [big + 0.46, cornice + 0.06], [0.06, apron]);

  // Over the cornice it's white all the way up to the next one.
  skirt(b, [0.04, apron], [0.04, 5.12]);
  skirt(b, [0.04, 5.12], [0.14, 5.12], true);
  skirt(b, [0.14, 5.12], [0.1, 5.24]);
  skirt(b, [0.1, 5.24], [0, 5.26]);
  b.use(PANEL);
  skirt(b, [0, 5.26], [0, 7.06]);
  b.use(TRIM);
  skirt(b, [0, 7.06], [0.05, 7.08], true);
  skirt(b, [0.05, 7.08], [0.07, 7.28]);
  skirt(b, [0.07, 7.28], [0.3, 7.3], true);
  skirt(b, [0.3, 7.3], [0.38, 7.48]);
  b.use(DIM);
  skirt(b, [0.38, 7.48], [-0.35, 7.8]);

  for (const i of [0, 1, 2]) {
    const lower = facet(b, big, i);
    const upper = facet(b, 0, i);
    const wide = i === 1 ? 0.56 : 0.36;

    for (const [{ e, middle }, span] of [
      [lower, [sill + 0.12, head]],
      [upper, [5.34, 6.96]],
    ] as const)
      sash(
        e,
        glass,
        { u: [middle - wide, middle + wide], y: [span[0], span[1]] },
        FRAME
      );

    // The corners between the sides, and a panel under each upper window.
    b.use(TRIM);

    for (const [{ e, middle, half }, low, high] of [
      [lower, sill, head + 0.12],
      [upper, 5.24, 7.06],
    ] as const)
      for (const side of [-1, 1])
        e.block(
          [
            middle + side * (half - 0.05) - 0.05,
            middle + side * (half - 0.05) + 0.05,
          ],
          [low, high],
          0.03,
          0,
          "upright"
        );

    b.use(PANEL);
    strip(
      upper.e,
      [upper.middle - upper.half + 0.18, upper.middle + upper.half - 0.18],
      [4.66, 5],
      0.055
    );

    // Paired brackets under the big cornice.
    b.use(TRIM);

    for (const side of [-1, 1])
      for (const more of [0.12, 0.27]) {
        const u = lower.middle + side * (lower.half - more);
        lower.e.block(
          [u - 0.035, u + 0.035],
          [cornice - 0.38, cornice - 0.14],
          0.3,
          0.05
        );
      }
  }
}

/** White blocks up a corner, long and short, from `side` of `u`. */
function quoins(e: Elevation, u: number, side: number, [low, high]: Span) {
  let long = true;

  for (let y = low; y < high - 0.1; y += 0.3) {
    const to = u + side * (long ? 0.52 : 0.34);
    e.block([Math.min(u, to), Math.max(u, to)], [y, y + 0.19], 0.05, 0.01);
    long = !long;
  }
}

function gabledWing(b: ModelBuilder) {
  const front = ruled(b, on(-6.29, GABLED), on(LEFT, GABLED));
  const south = ruled(b, on(-6.29, 5), on(-6.29, GABLED));

  // The wall that the block's own bay was in front of.
  b.use(WALL);
  strip(front, [-4.95, -1.2], [LOW, 8.06], 0.012);
  boards(front, [-2, 8], () => [-4.95, -1.2], {
    paint: JOINT,
    every: 0.2,
    v: 0.02,
  });

  b.use(TRIM);
  quoins(front, -6.29, 1, [-1.6, 7.3]);
  quoins(front, LEFT, -1, [-1.6, 7.3]);
  quoins(south, GABLED, -1, [-1.6, 7.3]);

  const gable = {
    middle: -3.02,
    top: 9.22,
    pitch: 0.405,
    reach: 3.66,
    out: 0.47,
  };

  barges(front, gable, { wide: 0.22, paint: TRIM, edge: EDGE });

  // Pairs of brackets all the way up the slope of the eaves.
  b.use(TRIM);

  for (const from of [0.12, 1.12, 2.12, 3.02])
    for (const more of [0, 0.24])
      for (const side of [-1, 1]) {
        const u = gable.middle + side * (from + more);
        const top = slopeAt(gable, u) - 0.16;
        front.block([u - 0.04, u + 0.04], [top - 0.56, top], 0.09, 0);
        front.block([u - 0.04, u + 0.04], [top - 0.3, top], 0.26, 0.09);
        front.block([u - 0.04, u + 0.04], [top - 0.14, top], 0.46, 0.26);
      }
}

/** Three sashes in one frame, or three lights with small panes over them. */
function triple(
  e: Elevation,
  glass: PaneBuilder,
  middle: number,
  [sill, top]: Span,
  small = 0
) {
  const { b } = e;
  const [wide, gap] = [0.5, 0.15];
  const half = wide * 1.5 + gap;

  for (const i of [-1, 0, 1]) {
    const u = middle + i * (wide + gap);
    const span: Span = [u - wide / 2, u + wide / 2];
    light(
      e,
      glass,
      { u: span, y: [sill, top] },
      { v: 0.05, glow: 0x74, across: 1 }
    );
    b.use(TRIM);
    const y = small ? top - small : (sill + top) / 2;
    strip(e, span, [y - 0.04, y + 0.04], 0.07);
  }

  for (let i = 0; i <= 3; i++) {
    const u = middle - half - gap / 2 + i * (wide + gap);
    const thick = i % 3 ? gap / 2 : gap / 2 + 0.03;
    e.block([u - thick, u + thick], [sill, top], 0.1, 0, "upright");
  }

  const reach = half + gap + 0.03;
  e.block([middle - reach, middle + reach], [top, top + 0.14], 0.1, 0);
  e.block(
    [middle - reach - 0.05, middle + reach + 0.05],
    [sill - 0.12, sill],
    0.16,
    0
  );
}

/** The plain wing, added later, flat along its top. */
function plainWing(b: ModelBuilder, glass: PaneBuilder) {
  const [l, r] = [RIGHT, 6.78];
  const front = ruled(b, on(l, PLAIN), on(r, PLAIN));
  const inner = ruled(b, on(l, PORCH), on(l, PLAIN));
  const outer = ruled(b, on(r, PLAIN), on(r, 8.9));

  triple(front, glass, 4.85, [5.42, 6.62]);
  triple(front, glass, 4.85, [1.58, 3.3], 0.42);

  // A shelf over the lower ones on small blocks.
  front.block([3.72, 5.98], [3.56, 3.64], 0.4, 0);

  for (const u of [3.95, 4.55, 5.15, 5.75])
    front.block([u - 0.03, u + 0.03], [3.42, 3.56], 0.3, 0.1);

  b.use(TRIM);
  front.block([l, l + 0.16], [LOW, 6.7], 0.05, 0.01, "upright");
  front.block([r - 0.16, r], [LOW, 6.7], 0.05, 0.01, "upright");
  outer.block([-PLAIN, -PLAIN + 0.14], [LOW, 6.7], 0.05, 0.01, "upright");

  const cornice: Span[] = [
    [0.03, 6.68],
    [0.12, 6.72],
    [0.12, 6.84],
    [0.28, 6.88],
    [0.3, 7.06],
    [0, 7.08],
  ];

  front.moulding([l - 0.28, r + 0.28], cornice);
  outer.moulding([-PLAIN - 0.28, -8.9], cornice);
  inner.moulding(
    [PORCH + 0.2, PLAIN + 0.28],
    cornice.map(([v, y]): Span => [v, y - 0.01])
  );

  // The pipe down its corner.
  front.block([r - 0.3, r - 0.21], [-1.6, 6.8], 0.14, 0.05, "upright");
}

/** A slim post with a square foot and a spreading head. */
function post(
  e: Elevation,
  u: number,
  v: number,
  [foot, top]: Span,
  thin: number
) {
  for (const [more, low, high] of [
    [0.05, foot, foot + 0.5],
    [0.075, foot + 0.5, foot + 0.56],
    [0, foot + 0.56, top - 0.24],
    [0.03, top - 0.24, top - 0.18],
    [0.06, top - 0.1, top],
    [0.02, top - 0.18, top - 0.1],
  ])
    e.block(
      [u - thin - more, u + thin + more],
      [low, high],
      v + thin + more,
      v - thin - more
    );
}

/** The ornament in the corner between a post and what's over it. */
function corner(e: Elevation, u: number, way: number, v: number, top: number) {
  e.shape(
    [
      [u, top],
      [u + way * 0.24, top],
      [u + way * 0.1, top - 0.09],
      [u + way * 0.03, top - 0.26],
      [u, top - 0.3],
    ],
    v + 0.03,
    v - 0.03
  );
}

/** Two rooms cut back into the front: the way in, and the balcony over it. */
function recesses(b: ModelBuilder, glass: PaneBuilder) {
  for (const { back, foot, top, floor, glow } of [
    { back: 8.7, foot: DECK, top: 3.98, floor: FLOOR, glow: 0x262626 },
    { back: 9.2, foot: BALCONY, top: 6.75, floor: DIM, glow: 0 },
  ]) {
    const wall = ruled(b, on(LEFT, back), on(RIGHT, back));
    b.use(WALL, glow);
    strip(wall, [LEFT, RIGHT], [foot, top], 0);

    for (const [p, q, span] of [
      [on(LEFT, GABLED), on(LEFT, back), [-GABLED, -back]],
      [on(RIGHT, back), on(RIGHT, PORCH), [back, PORCH]],
    ] as const) {
      // The way they look is into the porch, so each is ruled from its far end.
      const side = ruled(b, q, p);

      const [l, r] = [
        Math.min(-span[0], -span[1]),
        Math.max(-span[0], -span[1]),
      ];

      b.use(WALL, glow);
      side.face(
        [
          [l, foot, 0],
          [r, foot, 0],
          [r, top, 0],
          [l, top, 0],
        ],
        [0, 0, 1]
      );
      boards(side, [foot, top], () => [l, r], { paint: JOINT, every: 0.2 });
    }

    boards(wall, [foot, top], () => [LEFT, RIGHT], {
      paint: JOINT,
      every: 0.2,
    });

    for (const [y, paint, away] of [
      [foot, floor, -5],
      [top, 0x8c8c8c, 5],
    ]) {
      b.use(paint, glow);
      b.quad(
        at(1, 10, y + away),
        at(LEFT, back, y),
        at(RIGHT, back, y),
        at(RIGHT, GABLED, y),
        at(LEFT, GABLED, y)
      );
    }
  }

  const hall = ruled(b, on(LEFT, 8.7), on(RIGHT, 8.7));
  const upper = ruled(b, on(LEFT, 9.2), on(RIGHT, 9.2));

  panelled(hall, [0.48, 1.88], [DECK, 2.72], {
    door: DOOR,
    panel: DOOR_PANEL,
    trim: TRIM,
  });
  b.use(0x3c3c3c);
  strip(hall, [1.17, 1.19], [DECK, 2.72], 0.05);
  light(
    hall,
    glass,
    { u: [0.48, 1.88], y: [2.86, 3.36] },
    { v: 0.05, glow: 0xa0, across: 1 }
  );
  b.use(TRIM);
  hall.block([0.36, 2], [3.36, 3.5], 0.1, 0);
  hall.block([0.36, 0.48], [2.72, 3.36], 0.08, 0, "upright");
  hall.block([1.88, 2], [2.72, 3.36], 0.08, 0, "upright");
  sash(upper, glass, { u: [0.35, 1.05], y: [4.35, 6.2] }, FRAME);

  // The lamp over the door.
  b.use(0x808080, 0xffffff);
  hall.block([1.08, 1.28], [3.8, 3.9], 1.4, 1.2);
}

/** Thin posts in pairs, a balcony on them, and thinner ones on that. */
function porch(b: ModelBuilder) {
  const front = ruled(b, on(LEFT, 0), on(RIGHT, 0));
  const face = 11.35;
  const [l, r] = [-0.32, RIGHT - 0.03];
  const pairs = [-0.14, 0.24, 1.78, 2.12];
  const beam = 3.52;

  b.use(FLOOR);
  front.block([l, r], [DECK - 0.14, DECK], face + 0.25, GABLED - 0.3);
  b.use(STONE);
  front.block([l + 0.05, r], [LOW, DECK - 0.14], face + 0.18, GABLED - 0.3);
  b.use(TRIM);

  for (const [i, u] of pairs.entries()) {
    post(front, u, face, [DECK, beam], 0.05);
    corner(front, u + (i % 2 ? 0.05 : -0.05), i % 2 ? 1 : -1, face, beam);
    corner(front, u + (i % 2 ? -0.05 : 0.05), i % 2 ? -1 : 1, face, beam);
  }

  front.moulding(
    [l, r],
    [
      [GABLED, beam],
      [face + 0.1, beam],
      [face + 0.1, beam + 0.36],
      [face + 0.26, beam + 0.42],
      [face + 0.3, beam + 0.56],
      [GABLED, beam + 0.62],
    ]
  );
  front.row(
    [l + 0.05, r - 0.05],
    [beam + 0.24, beam + 0.36],
    face + 0.17,
    0.17,
    0.08,
    face + 0.1
  );

  // Its little pediment, with a curl to either side.
  const middle = (l + r) / 2;
  const top = beam + 0.58;
  front.shape(
    [
      [middle - 0.62, top],
      [middle + 0.62, top],
      [middle, top + 0.3],
    ],
    face + 0.26,
    face + 0.16
  );
  front.disc(middle, top + 0.3, 0.09, face + 0.27, { back: face + 0.15 });

  // The rail, crossed between its uprights.
  const rail = face + 0.12;
  const [foot, high] = [top + 0.08, top + 0.52];

  for (const y of [foot, high])
    front.block(
      [l + 0.05, r],
      [y - 0.025, y + 0.025],
      rail + 0.03,
      rail - 0.03
    );

  const ends = [l + 0.1, 0.24, 0.72, 1.24, 1.78, r - 0.08];

  for (const [i, u] of ends.entries()) {
    if (i) {
      const from = ends[i - 1];

      for (const [p, q] of [
        [foot, high],
        [high, foot],
      ])
        bar(
          b,
          front.at([from, p, rail]),
          front.at([u, q, rail]),
          0.016,
          on(0, 1)
        );
    }

    if (i === 2 || i === 3) continue;

    front.block(
      [u - 0.04, u + 0.04],
      [top, high + 0.06],
      rail + 0.05,
      rail - 0.05
    );
    front.disc(u, high + 0.14, 0.07, rail + 0.04, {
      sides: 8,
      back: rail - 0.04,
    });
    front.shape(
      [
        [u - 0.04, high + 0.19],
        [u + 0.04, high + 0.19],
        [u, high + 0.34],
      ],
      rail + 0.03,
      rail - 0.03
    );
  }

  // Side rails back to the house.
  front.block([l + 0.07, l + 0.13], [high - 0.025, high + 0.025], rail, GABLED);

  // The balcony's own posts, by the gabled wing.
  const upper = PORCH - 0.02;

  for (const [u, way] of [
    [0.2, 1],
    [0.56, 1],
    [2.2, -1],
  ]) {
    post(front, u, upper, [BALCONY, 6.42], 0.04);
    corner(front, u + way * 0.04, way, upper, 6.42);
    corner(front, u - way * 0.04, -way, upper, 6.42);
  }

  front.block([LEFT, RIGHT], [6.42, 6.7], upper + 0.06, upper - 0.1);
  front.moulding(
    [LEFT, RIGHT],
    [
      [upper, 6.66],
      [upper + 0.26, 6.72],
      [upper + 0.3, 6.96],
      [upper, 6.98],
    ]
  );
}

/** Wide steps down the bank between curving walls, with four stone piers. */
function steps(b: ModelBuilder) {
  const middle = 0.98;
  const start = 11.6;
  const [rise, going] = [0.165, 0.33];
  const n = 21;

  // It widens as it goes down.
  const half = (out: number) => {
    const t = Math.min(Math.max((out - 13) / 5.4, 0), 1);

    return 1.18 + 1.95 * t * t * (3 - 2 * t);
  };

  const height = (out: number) =>
    DECK - 0.1 - Math.max(0, out - start) * (rise / going);

  const front = ruled(b, on(-1, 0), on(1, 0));

  for (let i = 0; i < n; i++) {
    const out = start + i * going;
    const wide = half(out + going / 2);
    b.use(i % 2 ? TREAD : 0x767676);
    front.block(
      [middle - wide, middle + wide],
      [-5, DECK - 0.1 - rise * (i + 0.5)],
      out + going + 0.03,
      out
    );
  }

  const line = Array.from(
    { length: 12 },
    (_, i) => start + (n * going * i) / 11
  );

  for (const side of [-1, 1])
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];

      const edge = (out: number, more: number) =>
        middle + side * (half(out) + more);

      for (const [paint, inner, outer, low, high] of [
        [STONE, 0, 0.3, -6, 0.3],
        [0x808080, -0.04, 0.34, 0.3, 0.38],
      ]) {
        const section = (out: number) => {
          const y = height(out);
          const foot = low < 0 ? low : y + low;

          return [
            at(edge(out, inner), out, foot),
            at(edge(out, inner), out, y + high),
            at(edge(out, outer), out, y + high),
            at(edge(out, outer), out, foot),
          ];
        };

        b.use(paint);
        b.loft([section(p), section(q)], {
          caps: i === 1 || i === line.length - 1,
        });
      }
    }

  for (const out of [13, start + n * going + 0.2])
    for (const side of [-1, 1]) {
      const u = middle + side * (half(out) + 0.36);
      const y = height(out);

      for (const [paint, wide, low, high] of [
        [STONE, 0.42, -6, y + 0.36],
        [0x7a7a7a, 0.34, y + 0.36, y + 1.18],
        [0x808080, 0.4, y + 1.18, y + 1.26],
        [STONE, 0.45, y + 1.26, y + 1.38],
      ]) {
        b.use(paint);
        front.block([u - wide, u + wide], [low, high], out + wide, out - wide);
      }

      b.use(0x646464);
      strip(front, [u - 0.22, u + 0.22], [y + 0.5, y + 1.05], out + 0.35);
    }

  // The steel rail down the middle of it.
  b.use(STEEL);
  b.sides = 6;

  const rail = (from: number, to: number, u: number) => {
    const [p, q] = [from, to].map((out) => at(u, out, height(out) + 0.92));
    b.cylinder(p, q, 0.028);

    for (const out of [from + 0.1, (from + to) / 2, to - 0.1])
      b.cylinder(
        at(u, out, height(out) - 0.1),
        at(u, out, height(out) + 0.92),
        0.024
      );
  };

  rail(12, 13.6, middle + 0.1);
  rail(13.6, 18, middle + 0.35);
}

/** The old fountain on the grass: a round basin, and a bowl on a stem. */
function fountain(b: ModelBuilder) {
  const [x, z] = on(-5.9, 14.2);
  const ground = -1.95;
  const turns = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);

  const circle = (radius: number, y: number) =>
    turns.map((turn): Vec => [
      x + Math.cos(turn) * radius,
      ground + y,
      z + Math.sin(turn) * radius,
    ]);

  b.use(0x808080);
  b.loft([
    circle(1.4, -0.8),
    circle(1.4, 0.5),
    circle(1.48, 0.52),
    circle(1.48, 0.62),
  ]);
  b.use(0x5a5a5a);
  b.polygon([x, ground - 2, z], circle(1.25, 0.64));
  b.use(0x8c8c8c);
  b.loft([
    circle(0.3, 0.6),
    circle(0.26, 1.35),
    circle(0.34, 1.4),
    circle(0.16, 1.5),
    circle(0.14, 2),
    circle(0.56, 2.25),
    circle(0.6, 2.32),
  ]);
  b.loft([
    circle(0.1, 2.32),
    circle(0.07, 2.75),
    circle(0.13, 2.8),
    circle(0.03, 2.95),
  ]);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  bay(b, glass);
  gabledWing(b);
  plainWing(b, glass);
  recesses(b, glass);
  porch(b);
  steps(b);
  fountain(b);

  return { solid: b.build(), glass: glass.build() };
}

export const inverlochy: Civic = {
  id: "inverlochy",
  name: "Inverlochy House",
  osm: 258560813,
  site: [1748199.3, 5427074, 31.8],
  gone: [
    {
      outline: [
        on(-4.9, 10.92),
        on(-1.3, 10.92),
        on(-1.3, 12.3),
        on(-4.9, 12.3),
      ],
      high: 8.08,
    },
    {
      outline: [on(0.15, 10.3), on(2.25, 10.3), on(2.25, 10.8), on(0.15, 10.8)],
      high: 7,
    },
  ],
  create,
};
