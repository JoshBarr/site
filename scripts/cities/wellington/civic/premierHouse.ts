import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Premier House: a big timber house of the 1840s to 1880s, much added to, with
// weatherboards in two greys, long bands of casements, a stair tower with
// three stained glass lights, and iron-roofed pavilions stepping down over the
// front steps.
//
// All off photos by Ballofstring on Wikimedia Commons, from an open day in
// July 2015, one of the front steps by the US State Department of 2017, and
// the council's photos of each side. The windows on the garden side are only
// partly seen, so the bay's are guessed, as is what's behind the pavilions'
// glass and how far the front steps go. The council's block has the rooms
// under the oriel by the front corner, which in life it hangs over.

const TRIM = 0xb0b0b0;
const WING = 0x707070;
const DARK = 0x545454;
const BRICK = 0x4e4e4e;
const STEEL = 0x767676;
const VOID = 0x404040;
const STONE = 0x9c9c9c;
const DOOR = 0x3e3e3e;

/** A side, metres along the council's photo of it from its left. */
interface Side {
  right: Place;
  from: number;
}

const NORTHWEST: Side = { right: [-0.6414035, 0.7672037], from: 15.015 };
const NORTHEAST: Side = { right: [-0.7670193, -0.641624], from: 15.399 };
const SOUTHEAST: Side = { right: [0.6451804, -0.7640302], from: 18.425 };
const SOUTHWEST: Side = { right: [0.7669051, 0.6417605], from: 10.896 };

const spot = ({ right, from }: Side, along: number, out: number): Place => [
  right[0] * (along - from) - right[1] * out,
  right[1] * (along - from) + right[0] * out,
];

/** A wall on that side, `out` m from the middle of the site. */
const wall = (b: ModelBuilder, side: Side, out: number) =>
  new Elevation(b, spot(side, 0, out), spot(side, 10, out));

/** A flat strip on the wall. */
function strip(e: Elevation, [l, r]: Span, [low, high]: Span, v: number) {
  e.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );
}

/** Weatherboards of the darker paint, and the shadow under each. */
function boards(e: Elevation, along: Span, [low, high]: Span, tone: number) {
  e.b.use(tone);
  strip(e, along, [low, high], 0.02);
  e.b.use(Math.round((tone & 255) * 0.78) * 0x010101);

  for (let y = low + 0.22; y < high - 0.1; y += 0.23)
    strip(e, along, [y, y + 0.04], 0.03);
}

/** A row of casements in its frame, with a row of small panes along the top. */
function casements(
  e: Elevation,
  glass: PaneBuilder,
  opening: Opening,
  { across, tone, top = 0 }: { across: number; tone: number; top?: number }
) {
  const [l, r] = opening.u;
  const [low, high] = opening.y;
  e.b.use(tone);
  e.block([l - 0.15, r + 0.15], [low - 0.16, high + 0.15], 0.08);
  e.glaze(glass, opening, { v: 0.14, across, lit: 0.8 });
  e.b.use(tone);

  for (let i = 1; i < across; i++) {
    const u = l + ((r - l) * i) / across;
    strip(e, [u - 0.03, u + 0.03], [low, high], 0.15);
  }

  if (top) strip(e, [l, r], [high - top - 0.05, high - top], 0.155);
}

/** The shingled skirt an upper floor flares out over the lower with. */
function skirt(e: Elevation, along: Span, [low, high]: Span, tone: number) {
  // It faces the sky, and in life is no paler than the boards.
  e.b.use(tone - 0x0c0c0c);
  e.moulding(along, [
    [0, low],
    [0.3, low],
    [0.3, low + 0.08],
    [0.03, high],
  ]);
}

/** Brackets in the shade of the eaves. */
function brackets(e: Elevation, along: Span) {
  e.b.use(DOOR);
  e.row(along, [9.14, 9.36], 0.32, 0.8, 0.1, 0);
}

/** The two dark blocks on the north corner, and the pale wall past them. */
function corner(b: ModelBuilder, glass: PaneBuilder) {
  const low = wall(b, NORTHEAST, 12.42);
  boards(low, [2.9, 9.34], [-5.6, 8.1], WING);
  skirt(low, [2.9, 9.34], [4.5, 5.65], WING);
  casements(
    low,
    glass,
    { u: [3.3, 5.95], y: [5.85, 7.65] },
    {
      across: 4,
      tone: DARK,
      top: 0.5,
    }
  );
  casements(
    low,
    glass,
    { u: [6.15, 8.8], y: [5.85, 7.65] },
    {
      across: 4,
      tone: DARK,
      top: 0.5,
    }
  );

  for (const u of [
    [4, 6.25],
    [6.95, 9],
  ] satisfies Span[])
    casements(
      low,
      glass,
      { u, y: [1.75, 3.6] },
      {
        across: 4,
        tone: WING,
        top: 0.45,
      }
    );

  const flank = wall(b, SOUTHEAST, 12.46);
  boards(flank, [27.34, 30.86], [-5.6, 8.1], WING);
  skirt(flank, [27.34, 30.86], [4.5, 5.65], WING);
  casements(
    flank,
    glass,
    { u: [28.1, 30.3], y: [5.85, 7.65] },
    {
      across: 3,
      tone: DARK,
      top: 0.5,
    }
  );
  casements(
    flank,
    glass,
    { u: [27.95, 30.35], y: [1.75, 3.9] },
    {
      across: 4,
      tone: WING,
      top: 0.5,
    }
  );

  // The taller block, on a floor of painted brick with a big arched window.
  const tall = wall(b, NORTHEAST, 12.98);
  boards(tall, [9.37, 14.75], [6, 9.36], DARK);
  b.use(BRICK);
  strip(tall, [9.37, 14.75], [-5.6, 4.9], 0.02);
  skirt(tall, [9.37, 14.75], [4.9, 6.45], DARK);
  casements(
    tall,
    glass,
    { u: [10.3, 13.7], y: [6.75, 8.75] },
    {
      across: 4,
      tone: 0x484848,
      top: 0.55,
    }
  );
  brackets(tall, [9.4, 14.7]);

  const arch: Opening = { u: [10.75, 13.35], y: [0.9, 4.35], rise: 0.45 };
  b.use(0x484848);
  tall.surround(arch, 0.16, 0.08);
  tall.glaze(
    glass,
    { u: arch.u, y: [0.9, 3.9] },
    {
      v: 0.09,
      across: 3,
      lit: 1,
      glow: 0x80,
    }
  );
  b.use(0x343434, 0x606060);
  tall.shape(
    [
      [10.75, 3.9],
      [13.35, 3.9],
      [12.7, 4.24],
      [12.05, 4.35],
      [11.4, 4.24],
    ],
    0.05
  );
  b.use(0x484848);

  for (const u of [11.6, 12.45]) strip(tall, [u, u + 0.05], [0.9, 4.2], 0.1);

  for (const y of [1.7, 2.45, 3.2, 3.9])
    strip(tall, arch.u, [y, y + 0.05], 0.1);

  const back = wall(b, NORTHWEST, -0.62);
  boards(back, [2.03, 6.6], [6, 9.36], DARK);
  skirt(back, [2.03, 6.6], [4.9, 6.45], DARK);
  casements(
    back,
    glass,
    { u: [3, 5.6], y: [6.75, 8.75] },
    {
      across: 3,
      tone: 0x484848,
      top: 0.55,
    }
  );
  brackets(back, [2.1, 16.3]);
  casements(
    back,
    glass,
    { u: [7.15, 7.95], y: [6.8, 8.7] },
    {
      across: 1,
      tone: TRIM,
    }
  );
}

/** The pale wing with the oriel. */
function oriel(b: ModelBuilder, glass: PaneBuilder) {
  const front = wall(b, NORTHWEST, 8.46);
  casements(
    front,
    glass,
    { u: [8.5, 10.8], y: [5.15, 6.95] },
    {
      across: 2,
      tone: TRIM,
    }
  );
  b.use(TRIM);
  strip(front, [8.5, 10.8], [6.02, 6.08], 0.155);
  front.block([8.2, 11.1], [3.35, 3.5], 0.1);

  const flank = wall(b, NORTHEAST, 7.64);

  for (const u of [
    [17.3, 18.25],
    [21.3, 22.25],
  ] satisfies Span[]) {
    casements(flank, glass, { u, y: [4.95, 6.75] }, { across: 1, tone: TRIM });
    strip(flank, u, [5.82, 5.88], 0.155);
  }

  b.use(TRIM);

  for (const u of [16.04, 22.9]) strip(flank, [u, u + 0.19], [3.8, 7.25], 0.04);
}

/** The stair tower, and the front porch beside it. */
function tower(b: ModelBuilder, glass: PaneBuilder) {
  const front = wall(b, NORTHWEST, 4.58);
  b.use(TRIM);

  for (const u of [16.48, 20.64]) strip(front, [u, u + 0.2], [4, 9.23], 0.04);
  b.use(DOOR);
  front.row([16.6, 20.8], [9, 9.22], 0.32, 0.7, 0.1, 0);

  // Stained glass, the middle light round-headed, in lead.
  const lights: Opening[] = [
    { u: [17.7, 18.2], y: [6.35, 8.2] },
    { u: [18.45, 19.25], y: [6.35, 8.75], rise: 0.4 },
    { u: [19.5, 20], y: [6.35, 8.2] },
  ];

  for (const light of lights) {
    const [l, r] = light.u;
    const [low, high] = light.y;
    const middle = (l + r) / 2;
    b.use(TRIM);
    front.surround(light, 0.12, 0.09);
    b.use(0x626262, 0x8a8a8a);
    front.shape(
      light.rise
        ? [
            [l, low],
            [r, low],
            [r, high - 0.4],
            [middle + 0.28, high - 0.12],
            [middle, high],
            [middle - 0.28, high - 0.12],
            [l, high - 0.4],
          ]
        : [
            [l, low],
            [r, low],
            [r, high],
            [l, high],
          ],
      0.045
    );
    b.use(DOOR);
    strip(front, [l, r], [7.3, 7.36], 0.06);
    strip(front, [middle - 0.015, middle + 0.015], [low, high], 0.055);
  }

  b.use(TRIM);
  front.block([17.5, 20.2], [6.18, 6.32], 0.14);

  // The porch: double doors between narrow lights, under a deep frieze.
  const porch = wall(b, NORTHWEST, 7.7);
  b.use(TRIM);
  porch.block([12.6, 16.6], [0.4, 3.5], 0.3);
  porch.moulding(
    [12.5, 16.7],
    [
      [0.3, 2.95],
      [0.4, 3],
      [0.4, 3.28],
      [0.5, 3.36],
      [0.5, 3.5],
    ]
  );

  for (const u of [
    [12.85, 13.45],
    [15.75, 16.35],
  ] satisfies Span[])
    porch.glaze(
      glass,
      { u, y: [0.85, 2.85] },
      {
        v: 0.36,
        across: 1,
        lit: 1,
        glow: 0xa0,
      }
    );

  b.use(DOOR);
  porch.block([13.7, 15.5], [0.75, 2.88], 0.34, 0.3);

  for (const u of [
    [13.85, 14.5],
    [14.7, 15.35],
  ] satisfies Span[])
    porch.glaze(
      glass,
      { u, y: [1.65, 2.72] },
      {
        v: 0.41,
        across: 1,
        lit: 1,
        glow: 0xa0,
      }
    );
}

/** The far wing's end and the garage. */
function farEnd(b: ModelBuilder, glass: PaneBuilder) {
  const end = wall(b, NORTHWEST, 3.36);
  boards(end, [20.86, 26], [3.85, 6.83], STEEL);
  casements(
    end,
    glass,
    { u: [22.95, 23.85], y: [4.8, 6.35] },
    {
      across: 1,
      tone: WING,
    }
  );

  const garage = wall(b, NORTHWEST, 10.97);
  b.use(VOID);
  strip(garage, [20.7, 25.75], [0.3, 3.1], 0.03);
  b.use(TRIM);

  for (const u of [20.3, 25.75])
    garage.block([u, u + 0.38], [0.3, 3.1], 0.08, 0, "upright");
  garage.block([20.3, 26.13], [3.1, 3.4], 0.1);
}

/** The bay on the garden side, a sash or two in each of its three faces. */
function bay(b: ModelBuilder, glass: PaneBuilder) {
  const line: Span[] = [
    [18.41, 14.07],
    [19.88, 15.16],
    [23.3, 15.15],
    [24.56, 14.12],
  ];

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const e = new Elevation(b, spot(SOUTHEAST, ...p), spot(SOUTHEAST, ...q));
    b.use(TRIM);
    strip(e, [0, long], [-5.6, 5.2], 0.02);

    for (const [l, r] of long > 2
      ? [
          [0.3, long / 2 - 0.2],
          [long / 2 + 0.2, long - 0.3],
        ]
      : [[0.35, long - 0.35]]) {
      casements(
        e,
        glass,
        { u: [l, r], y: [1.5, 4.3] },
        {
          across: 1,
          tone: TRIM,
        }
      );
      strip(e, [l, r], [2.9, 2.96], 0.155);
    }

    b.use(STEEL);
    e.block([0, long], [4.85, 5.05], 0.12);
  }
}

/** A band of glass in steel, under a pavilion's eaves. */
function screen(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span
) {
  const across = Math.max(2, Math.round((r - l) / 0.55));

  e.glaze(
    glass,
    { u: [l, r], y: [low, high] },
    {
      v: 0.07,
      across,
      lit: 1,
      glow: 0x50,
      behind: 0x58,
    }
  );
  e.b.use(STEEL);
  e.row([l, r], [low, high], 0.085, (r - l) / across, 0.07);
  e.block([l, r], [low - 0.06, low + 0.08], 0.11);
  strip(e, [l, r], [high - 0.1, high], 0.09);
}

/** The pavilions over the front steps, and the steps going up under them. */
function pavilions(b: ModelBuilder, glass: PaneBuilder) {
  const left = wall(b, NORTHWEST, 7.2);
  screen(wall(b, NORTHWEST, 7.16), glass, [-4.25, -0.32], [1.3, 2.35]);
  screen(left, glass, [0.14, 2.35], [1.3, 2.4]);
  screen(left, glass, [2.45, 7.35], [2.5, 3.7]);
  screen(wall(b, NORTHEAST, 19.39), glass, [18.6, 22.45], [1.3, 2.35]);
  screen(wall(b, SOUTHEAST, -3.12), glass, [33.76, 37.63], [1.3, 2.35]);
  screen(wall(b, SOUTHWEST, -15.18), glass, [3.84, 7.67], [1.3, 2.35]);
  screen(wall(b, SOUTHEAST, -3.26), glass, [31, 33.25], [1.3, 2.45]);

  const inner = wall(b, NORTHEAST, 12.59);
  screen(inner, glass, [18.62, 22.6], [2.55, 3.7]);
  screen(inner, glass, [14.78, 18.15], [3.9, 5.05]);

  // Open below the glass, with the steps' wall sloping up.
  b.use(VOID);
  strip(left, [2.6, 7.1], [0.1, 2.42], 0.03);
  left.face(
    [
      [0.1, -2, 0.03],
      [2.4, -0.7, 0.03],
      [2.4, 1.22, 0.03],
      [0.1, 1.22, 0.03],
    ],
    [0, 0, 1]
  );
  b.use(STEEL);

  for (const u of [2.42, 4.75, 7.1])
    left.block([u, u + 0.14], [-0.4, 2.5], 0.1, 0, "upright");

  const stair = wall(b, NORTHEAST, 15.07);
  b.use(VOID);
  strip(stair, [19.35, 21.85], [-2.1, 1.2], 0.03);

  for (let i = 0; i < 7; i++) {
    const top = -2.1 - i * 0.165;
    b.use(STONE);
    stair.block([19.35, 21.85], [top - 0.165, top], 0.33 * (i + 1));
  }

  for (const u of [18.9, 21.85]) {
    b.use(STONE);
    stair.block([u, u + 0.45], [-3.7, -1.1], 1.2);
    stair.block([u, u + 0.45], [-3.7, -1.95], 2.6, 1.2);
    b.use(TRIM);
    stair.block([u - 0.05, u + 0.5], [-1.1, -0.98], 1.25);
    stair.block([u - 0.05, u + 0.5], [-1.95, -1.83], 2.65, 1.25);
  }
}

/** Rings of [radius, height] round an upright axis, `sides` to each. */
function turned(
  b: ModelBuilder,
  [x, z]: Place,
  rings: readonly Span[],
  sides: number,
  caps = false
) {
  b.loft(
    rings.map(([radius, y]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2;

        return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
      })
    ),
    { caps }
  );
}

/** Globes on posts, along the terrace. */
function lamps(b: ModelBuilder) {
  for (const [along, out] of [
    [10.2, 12.4],
    [17.6, 12.4],
  ]) {
    const [x, z] = spot(NORTHWEST, along, out);
    b.use(STEEL);
    turned(
      b,
      [x, z],
      [
        [0.09, -0.4],
        [0.06, 2.5],
      ],
      5
    );
    b.use(0x808080, 0xffffff);
    turned(
      b,
      [x, z],
      [
        [0.1, 2.48],
        [0.21, 2.67],
        [0.1, 2.86],
      ],
      6
    );
  }
}

export const premierHouse: Civic = {
  id: "premierHouse",
  name: "Premier House",
  osm: 645163925,
  site: [1748300.8, 5429009.5, 41.8],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    corner(b, glass);
    oriel(b, glass);
    tower(b, glass);
    farEnd(b, glass);
    bay(b, glass);
    pavilions(b, glass);
    lamps(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
