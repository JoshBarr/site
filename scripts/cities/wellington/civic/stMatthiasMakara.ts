import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  barges,
  cross,
  ends,
  framed,
  type Gable,
  gableWall,
  lancet,
  pitched,
  rim,
  ruled,
  slopeAt,
  strip,
} from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Matthias's Anglican Church, Mākara: a small church of roughcast concrete
// by Frederick de Jersey Clere, 1921, with a square tower that leans in as it
// goes up and a steep roof of red tiles.
//
// All of it is modelled, as the block's tower is straight. The walls, the
// tower, its windows and the door are off two photos on Heritage New Zealand's
// list, from the road and from the graves behind; sizes are off the council's
// aerial photos of 2022.
//
// Guessed: the far gable, over the altar, which trees hide in every picture.
// Only its cross shows, so it's blank.

const WALL = 0xa4a4a4;
const PLINTH = 0xb4b4b4;
const TRIM = 0x4c4c4c;
const LOUVRE = 0x3e3e3e;
const TILE = 0x6c6c6c;
const COURSE = 0x565656;
const GUTTER = 0xc0c0c0;
const DOOR = 0x4e4e4e;
const STEP = 0x7c7c7c;
const STONE = 0x9a9a9a;

/** `along` the church from the tower to the altar, and `over` to the north-east. */
const on = (along: number, over: number): Place => [
  along * 0.482 + over * 0.876,
  along * 0.876 - over * 0.482,
];

/** The tower's foot and its top, and how far in it leans over that. */
const TOP = 9.55;
const LEAN = 0.14 / TOP;

/** A side of the tower, which leans in all round. */
class Leaning extends Elevation {
  constructor(
    b: ModelBuilder,
    [p, q]: [Place, Place],
    private readonly span: Span
  ) {
    super(b, ...ends(p, q));
  }

  override at([u, y, v]: Vec): Vec {
    const [l, r] = this.span;
    const middle = (l + r) / 2;
    const less = 1 - (2 * LEAN * y) / (r - l);

    return super.at([middle + (u - middle) * less, y, v - LEAN * y]);
  }
}

const LOW = -2.5;

/** How deep the windows are set in. */
const DEEP = -0.16;

function tower(b: ModelBuilder, glass: PaneBuilder) {
  const [near, far, left, right] = [-1.5, -5.45, -1.85, 2.15];

  const louvres = (middle: number) =>
    [-0.69, 0, 0.69].map((k) => lancet(middle + k, 0.46, [7.85, 9.22], 0.42));

  const door: Opening = { u: [2.16, 2.94], y: [0.8, 3.05] };

  const sides: {
    line: [Place, Place];
    span: Span;
    windows: Opening[];
    open?: Opening;
  }[] = [
    {
      line: [on(near, right), on(far, right)],
      span: [-near, -far],
      windows: [
        lancet(3.42, 0.42, [5.7, 7.18], 0.4),
        lancet(4.28, 0.42, [2.1, 3.55], 0.4),
      ],
      open: door,
    },
    {
      line: [on(far, right), on(far, left)],
      span: [-right, -left],
      windows: [
        lancet(-0.24, 0.42, [5.85, 7.3], 0.4),
        ...[-0.93, -0.24, 0.45].map((u) => lancet(u, 0.4, [2.35, 3.72], 0.38)),
      ],
    },
    {
      line: [on(far, left), on(near, left)],
      span: [far, near],
      windows: [
        lancet(-3.3, 0.42, [5.75, 7.22], 0.4),
        lancet(-2.52, 0.56, [2.25, 4.15], 0.5),
      ],
    },
    {
      line: [on(near, left), on(near, right)],
      span: [left, right],
      windows: [],
    },
  ];

  for (const { line, span, windows, open } of sides) {
    const e = new Leaning(b, line, span);
    const middle = (span[0] + span[1]) / 2;
    const bells = louvres(middle);

    b.use(WALL);
    e.skin(
      span,
      [LOW, TOP],
      0,
      [...bells, ...windows, ...(open ? [open] : [])],
      DEEP * 1.6
    );
    b.use(PLINTH);
    e.moulding(
      [span[0] - 0.08, span[1] + 0.08],
      [
        [0.09, LOW],
        [0.09, 0.42],
        [0, 0.52],
      ],
      false
    );

    // The slats of the belfry, sloping out and down.
    for (const bell of bells) {
      const [l, r] = bell.u;
      b.use(0x3a3a3a);
      strip(e, bell.u, bell.y, DEEP * 1.5);
      b.use(LOUVRE);

      for (let y = bell.y[0] + 0.03; y < bell.y[1] - 0.1; y += 0.125) {
        const tuck = Math.max((y - (bell.y[1] - 0.42)) / 0.42, 0) ** 1.5 * 0.2;

        e.face(
          [
            [l + tuck, y, -0.05],
            [r - tuck, y, -0.05],
            [r - tuck, y + 0.1, -0.09],
            [l + tuck, y + 0.1, -0.09],
          ],
          [0, 1, 1]
        );
      }

      b.use(TRIM);
      rim(e, { ...bell, u: [l + 0.05, r - 0.05] }, 0.05, 0.015, -0.1);
    }

    for (const [i, hole] of windows.entries()) {
      framed(
        e,
        glass,
        {
          ...hole,
          u: [hole.u[0] + 0.05, hole.u[1] - 0.05],
          y: [hole.y[0] + 0.05, hole.y[1] - 0.05],
        },
        {
          paint: TRIM,
          wide: 0.05,
          out: 0.015,
          back: -0.1,
          v: -0.08,
          glow: 0x70 + i * 0x0c,
          leads: 0.19,
        }
      );
    }

    if (open) {
      b.use(DOOR);
      strip(e, open.u, open.y, DEEP * 1.5);
      b.use(0x3a3a3a);

      for (const u of [2.36, 2.55, 2.74])
        strip(e, [u - 0.008, u + 0.008], open.y, DEEP * 1.5 + 0.01);

      b.use(STEP);

      for (const [i, top] of [0.78, 0.5, 0.2].entries())
        e.block([2.02, 3.3 + i * 0.05], [-0.8, top], 0.55 + i * 0.32);
    }

    // The parapet, with a small gable in the middle of each side.
    b.use(PLINTH);
    e.block([span[0] - 0.05, span[1] + 0.05], [TOP - 0.02, 9.92], 0.05, -0.2);
    e.shape(
      [
        [middle - 0.27, 9.92],
        [middle + 0.27, 9.92],
        [middle + 0.22, 10.05],
        [middle, 10.24],
        [middle - 0.22, 10.05],
      ],
      0.05,
      -0.2
    );
    b.use(STONE);
    e.face(
      [
        [span[0], 9.7, -0.2],
        [span[1], 9.7, -0.2],
        [middle, 9.7, -2],
      ],
      [0, 1, 0]
    );
    b.use(WALL);
    e.face(
      [
        [span[0], 9.6, -0.2],
        [span[1], 9.6, -0.2],
        [span[1], 9.92, -0.2],
        [span[0], 9.92, -0.2],
      ],
      [0, 0, -1]
    );

    // And a point on the corner at its left.
    const corner = (m: number, n: number, y: number) =>
      e.at([span[0] + 0.13 + m * 0.19, y, -0.13 + n * 0.19]);

    const square = (half: number, y: number) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([m, n]) => corner(m * half, n * half, y));

    b.use(PLINTH);
    b.loft([square(1, 9.9), square(1, 10.02), square(0.12, 10.36)]);
  }
}

const NAVE: Gable = {
  middle: 0.13,
  top: 6.92,
  pitch: 1.11,
  reach: 3.05,
  out: 0.2,
};

const [WEST, EAST] = [-1.85, 9];
const [LEFT, RIGHT] = [-2.62, 2.78];

function nave(b: ModelBuilder, glass: PaneBuilder) {
  const east = ruled(b, on(EAST, LEFT), on(EAST, RIGHT));
  const west = ruled(b, on(WEST, RIGHT), on(WEST, LEFT));

  b.use(WALL);
  gableWall(east, { ...NAVE, top: NAVE.top - 0.05 }, [LEFT, RIGHT], LOW, 0);

  // The corners of its near end that show past the tower.
  const back: Gable = { ...NAVE, middle: -NAVE.middle, out: 0.17 };
  gableWall(west, { ...back, top: back.top - 0.05 }, [-RIGHT, -LEFT], LOW, 0);

  pitched(east, NAVE, -(EAST - WEST) - 0.17, {
    paint: TILE,
    line: COURSE,
    under: PLINTH,
    courses: 0.3,
    thick: 0.1,
  });
  barges(east, NAVE, { wide: 0.12, paint: PLINTH, edge: COURSE });
  barges(west, back, { wide: 0.2, paint: TRIM, edge: COURSE });

  b.use(STONE);
  east.block([0.03, 0.23], [NAVE.top, NAVE.top + 0.22], 0.12, -0.12);
  cross(east, [0.13, NAVE.top + 0.15, 0], {
    high: 0.8,
    wide: 0.52,
    half: 0.055,
  });

  for (const [e, pairs, l, r, middle, tank, from] of [
    [
      ruled(b, on(EAST, RIGHT), on(WEST, RIGHT)),
      [-6.52, -1.22],
      -EAST,
      -WEST,
      -3.7,
      -8.8,
      RIGHT,
    ],
    [
      ruled(b, on(WEST, LEFT), on(EAST, LEFT)),
      [1.45, 6.5],
      WEST,
      EAST,
      3.9,
      8.8,
      LEFT,
    ],
  ] as const) {
    // Where the wall meets the roof, and how far out the roof goes on.
    const eave = slopeAt(NAVE, from) - 0.07;
    const edge = NAVE.reach - Math.abs(from - NAVE.middle);

    const holes = pairs.flatMap((u) =>
      [-0.36, 0.36].map((k) => lancet(u + k, 0.42, [2.02, 3.42], 0.4))
    );

    b.use(WALL);
    e.skin([l, r], [LOW, eave], 0, holes, DEEP);
    b.use(PLINTH);
    e.moulding(
      [l - 0.05, r + 0.05],
      [
        [0.07, LOW],
        [0.07, 0.62],
        [0, 0.7],
      ],
      false
    );

    // The buttress between the pairs, with a sloping top.
    b.use(WALL);
    e.moulding(
      [middle - 0.2, middle + 0.2],
      [
        [0, LOW],
        [0.3, LOW],
        [0.3, 3.1],
        [0, eave],
      ]
    );

    for (const [i, hole] of holes.entries())
      framed(
        e,
        glass,
        {
          ...hole,
          u: [hole.u[0] + 0.05, hole.u[1] - 0.05],
          y: [hole.y[0] + 0.05, hole.y[1] - 0.05],
        },
        {
          paint: TRIM,
          wide: 0.05,
          out: 0.015,
          back: -0.1,
          v: -0.08,
          glow: 0x68 + ((i * 5) % 4) * 0x0a,
          leads: 0.19,
        }
      );

    // The gutter at the roof's edge, and its pipe.
    b.use(GUTTER);
    e.block([l - 0.15, r + 0.15], [3.36, 3.5], edge + 0.11, edge - 0.02);
    e.block([tank - 0.04, tank + 0.04], [-0.6, eave - 0.2], 0.1, 0.02);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  tower(b, glass);
  nave(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stMatthiasMakara: Civic = {
  id: "stMatthiasMakara",
  name: "St Matthias Anglican Church, Mākara",
  osm: 326476205,
  site: [1742774.1, 5429945.5, 43.9],
  instead: "building",
  create,
};
