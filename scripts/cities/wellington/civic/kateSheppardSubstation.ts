import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import { bar, lights, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The old Sydney Street Substation in Kate Sheppard Place, which the city built
// in the 1920s to look like a house: garage doors and a front door below, and
// above them an oriel under a skirt of shingles and a canted bay, both leaded.
//
// All of the front was measured off Heritage New Zealand's photos of it since
// its repair (2014 and after). The iron rail, the chimney and the side are off
// those, a photo of the 1930s and the council's aerial photos of 2022.
//
// Guessed: how far the bays stand out, and what's round the back.

const RENDER = 0xb8b8b8;
const TRIM = 0xc4c4c4;
const SHADE = 0x8c8c8c;
const GREEN = 0x444444;
const DOOR = 0x3c3c3c;
const PANEL = 0x4a4a4a;
const GLASS = 0x323232;
const LEAD = 0x707070;
const SHINGLE = 0x666666;
const SHINGLE_EDGE = 0x4e4e4e;
const IRON = 0x3e3e3e;
const BRICK = 0x6a6a6a;

const EAST_BACK: Place = [3.5, 12.6];
const CORNER: Place = [4.55, -4.7];
const WEST: Place = [-3.8, -5.17];

const TOP = 8.1;

/** The front's own face, over the council's wall. Its doors are set back in it. */
const FACE = 0.18;

/** Along the front, and up it, from a photo taken square on to it. */
const across = (px: number) => (px - 202) * 0.01422;
const up = (px: number) => (590 - px) * 0.0153 - 0.12;
const span = (l: number, r: number): Span => [across(l), across(r)];
const rise = (low: number, high: number): Span => [up(low), up(high)];

const GROUND = up(590);

/** Small panes in lead, over one dark sheet. */
function leaded(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  [wide, tall]: [number, number],
  glow = 0x1c1c1c
) {
  const { b } = wall;
  b.use(GLASS, glow);
  patch(wall, [l, r], [low, high], v);
  b.use(LEAD);

  for (let i = 1; i < wide; i++) {
    const u = l + ((r - l) * i) / wide;
    patch(wall, [u - 0.012, u + 0.012], [low, high], v + 0.01);
  }

  for (let i = 1; i < tall; i++) {
    const y = low + ((high - low) * i) / tall;
    patch(wall, [l, r], [y - 0.012, y + 0.012], v + 0.012);
  }
}

/** A frame round some lights, with a post between each. */
function frame(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  posts: readonly number[]
) {
  wall.b.use(GREEN);

  for (const u of [l, ...posts, r])
    wall.block(
      [u - 0.05, u + 0.05],
      [low, high],
      v + 0.05,
      v - 0.02,
      "upright"
    );

  bar(wall, [l - 0.05, r + 0.05], [low - 0.06, low + 0.04], v + 0.06, v - 0.02);
  bar(
    wall,
    [l - 0.05, r + 0.05],
    [high - 0.04, high + 0.06],
    v + 0.06,
    v - 0.02
  );
}

function doors(front: Elevation) {
  const { b } = front;
  const height = rise(588, 415);

  b.use(DOOR);

  for (const [l, r] of [
    [226, 333],
    [359, 535],
    [570, 748],
  ])
    patch(front, span(l, r), height, 0.03);

  // Four boarded leaves to each garage, with a flat rail over their boards.
  for (const [l, r] of [
    [359, 535],
    [570, 748],
  ]) {
    const leaves = lights(span(l, r), 4, 0.03);

    for (const [p, q] of leaves) {
      b.use(PANEL);

      for (const [c, d] of lights([p + 0.08, q - 0.08], 3, 0.02))
        patch(front, [c, d], rise(580, 466), 0.045);
      patch(front, [p + 0.08, q - 0.08], rise(458, 424), 0.045);
    }

    b.use(TRIM);

    for (const leaf of [leaves[0][1], leaves[3][0]])
      patch(front, [leaf - 0.03, leaf + 0.03], rise(500, 489), 0.07);
  }

  for (const [l, r] of lights(span(228, 331), 2, 0.03)) {
    b.use(PANEL);
    patch(front, [l + 0.09, r - 0.09], rise(476, 424), 0.045);
    patch(front, [l + 0.09, r - 0.09], rise(578, 500), 0.045);
  }

  b.use(TRIM);
  patch(front, span(279, 284), rise(512, 492), 0.07);

  // The door's hood, on a scroll at each side.
  b.use(TRIM);
  front.block(span(183, 378), rise(394, 385), 0.72, 0.1);
  front.block(span(190, 371), rise(402, 394), 0.6, 0.1);

  for (const [l, r] of [
    [205, 224],
    [335, 354],
  ])
    front.moulding(span(l, r), [
      [FACE, up(428)],
      [FACE + 0.16, up(424)],
      [FACE + 0.22, up(416)],
      [FACE + 0.34, up(410)],
      [FACE + 0.36, up(402)],
    ]);
}

/** The oriel and the skirt of shingles over it, on the door's side. */
function oriel(front: Elevation) {
  const { b } = front;
  const out = FACE + 0.36;
  const [l, r] = span(250, 418);
  const [low, high] = rise(268, 181);

  b.use(GREEN);
  front.block([l - 0.06, r + 0.06], [low - 0.05, high + 0.05], out, 0.1);
  const at = (t: number) => l + (r - l) * t;

  for (const [p, q, wide] of [
    [0, 0.23, 3],
    [0.23, 0.5, 4],
    [0.5, 0.77, 4],
    [0.77, 1, 3],
  ])
    leaded(front, [at(p), at(q)], [low, high], out + 0.01, [wide, 6], 0x202020);
  frame(front, [l, r], [low, high], out + 0.01, [at(0.23), at(0.5), at(0.77)]);

  // A sill on brackets, and a little roof that tips forward.
  b.use(GREEN);
  front.block(span(238, 430), rise(276, 269), out + 0.12, 0.1);
  front.row(span(248, 420), rise(284, 276), out + 0.04, 0.27, 0.07, 0.1);
  front.moulding(span(232, 442), [
    [0.1, up(176)],
    [out + 0.05, up(181)],
    [out + 0.24, up(168)],
    [out + 0.24, up(166)],
    [FACE, up(160)],
  ]);

  const rows = 6;
  const [foot, head] = rise(134, 67);
  const reach = (t: number) => FACE + 0.36 - 0.3 * t;
  const slant = (t: number) => 0.13 * (1 - t);
  const [from, to] = span(202, 474);

  for (let i = 0; i < rows; i++) {
    const [s, t] = [i / rows, (i + 1) / rows];
    const [y, z] = [foot + (head - foot) * s, foot + (head - foot) * t];
    const [a, c] = [from - slant(s), to + slant(s)];
    const [d, e] = [from - slant(t), to + slant(t)];

    b.use(SHINGLE);
    front.face(
      [
        [a, y, reach(s) + 0.03],
        [c, y, reach(s) + 0.03],
        [e, z, reach(t)],
        [d, z, reach(t)],
      ],
      [0, 0.4, 1]
    );

    for (const [near, far, side] of [
      [a, d, -1],
      [c, e, 1],
    ])
      front.face(
        [
          [near, y, reach(s)],
          [near, y, 0],
          [far, z, 0],
          [far, z, reach(t)],
        ],
        [side, 0.2, 0]
      );

    b.use(SHINGLE_EDGE);
    front.face(
      [
        [a, y, reach(s) - 0.02],
        [c, y, reach(s) - 0.02],
        [c, y + 0.025, reach(s) + 0.034],
        [a, y + 0.025, reach(s) + 0.034],
      ],
      [0, -0.6, 1]
    );

    // Gaps between the shingles, staggered from row to row.
    for (let u = a + (i % 2 ? 0.2 : 0.38); u < c - 0.1; u += 0.36)
      front.face(
        [
          [u, y, reach(s) + 0.036],
          [u + 0.018, y, reach(s) + 0.036],
          [u + 0.018, z, reach(t) + 0.006],
          [u, z, reach(t) + 0.006],
        ],
        [0, 0.4, 1]
      );
  }

  b.use(SHADE);
  front.face(
    [
      [from - 0.13, foot, 0],
      [to + 0.13, foot, 0],
      [to + 0.13, foot, reach(0)],
      [from - 0.13, foot, reach(0)],
    ],
    [0, -1, 0]
  );
  b.use(GREEN);
  front.row(span(206, 470), rise(142, 135), FACE + 0.3, 0.62, 0.08, FACE);
}

/** The canted bay, turned out of render from its cap to the bowl under it. */
function bay(front: Elevation) {
  const { b } = front;
  const [l, r] = span(534, 730);
  const [p, q] = span(578, 688);
  const deep = 0.68;

  /** Round it at `y`, `grow` m out from the shaft. */
  const ring = (grow: number, y: number): [number, number, number][] => [
    [l - grow, y, FACE],
    [p - grow * 0.45, y, FACE + deep + grow],
    [q + grow * 0.45, y, FACE + deep + grow],
    [r + grow, y, FACE],
  ];

  const levels: [number, number][] = [
    [-1.2, up(376)],
    [-0.5, up(366)],
    [-0.04, up(347)],
    [0.26, up(335)],
    [0.32, up(333)],
    [0.32, up(323)],
    [0.02, up(318)],
    [0, up(280)],
    [0, up(118)],
    [0.1, up(114)],
    [0.1, up(105)],
    [0.26, up(94)],
    [0.26, up(88)],
    [0.42, up(80)],
    [0.42, up(75)],
    [0, up(70)],
  ];

  b.use(RENDER);

  for (let i = 1; i < levels.length; i++) {
    const [[g, y], [h, z]] = [levels[i - 1], levels[i]];

    // Under the shaft the bowl draws in to nothing.
    const under = (grow: number, at: number) =>
      grow < -0.1
        ? ring(0, at).map(([u, , v]): [number, number, number] => [
            (l + r) / 2 + (u - (l + r) / 2) * (1 + grow * 0.55),
            at,
            FACE + (v - FACE) * (1 + grow * 0.7),
          ])
        : ring(grow, at);

    const [a, c] = [under(g, y), under(h, z)];

    b.use(i > 8 || (i > 3 && i < 7) ? TRIM : RENDER);

    for (let k = 0; k < 3; k++)
      front.face(
        [a[k], a[k + 1], c[k + 1], c[k]],
        [k - 1, Math.sign((g - h) * 1.4) * 0.8, k === 1 ? 1 : 0.8]
      );
  }

  const corner = (u: number, v: number) => front.place(u, v);

  const facets: [Elevation, Span, [number, number]][] = [
    [
      new Elevation(b, corner(l, FACE), corner(p, FACE + deep)),
      [0.18, 0.8],
      [3, 6],
    ],
    [
      new Elevation(b, corner(p, FACE + deep), corner(q, FACE + deep)),
      [0.12, 1.45],
      [6, 6],
    ],
    [
      new Elevation(b, corner(q, FACE + deep), corner(r, FACE)),
      [0.12, 0.74],
      [3, 6],
    ],
  ];

  for (const [facet, [from, to], panes] of facets) {
    const [low, high] = rise(268, 138);
    leaded(facet, [from, to], [low, high], 0.02, panes, 0x262626);
    const middle = (from + to) / 2;
    frame(facet, [from, to], [low, high], 0.02, panes[0] > 3 ? [middle] : []);
    b.use(GREEN);
    bar(facet, [from, to], rise(181, 176), 0.06);
    bar(facet, [-0.04, facet.length + 0.04], rise(279, 270), 0.12);

    // A lattice under the sill, cut in the render.
    b.use(SHADE);
    const [foot, top] = rise(316, 284);
    patch(facet, [from, to], [foot, top], 0.012);
    b.use(TRIM);
    const cells = Math.max(2, Math.round((to - from) / 0.24));
    const wide = (to - from) / cells;

    for (let i = 0; i < cells; i++)
      for (const [y, z] of [
        [foot, top],
        [top, foot],
      ])
        facet.face(
          [
            [from + i * wide - 0.02, y, 0.03],
            [from + i * wide + 0.02, y, 0.03],
            [from + (i + 1) * wide + 0.02, z, 0.03],
            [from + (i + 1) * wide - 0.02, z, 0.03],
          ],
          [0, 0, 1]
        );
  }
}

/** Iron round the roof, with a cross every so often and a plate at the corners. */
function rail(wall: Elevation, v: number, plates: readonly number[]) {
  const { b } = wall;
  const [low, high] = [TOP + 0.06, TOP + 0.86];
  const far = wall.length - 0.12;

  b.use(IRON);
  wall.block([0.12, far], [high - 0.05, high], v, v - 0.05);
  wall.block([0.12, far], [low, low + 0.04], v, v - 0.04);

  const crosses = Math.round(wall.length / 1.2);
  const every = (far - 0.12) / crosses;

  for (let i = 0; i < crosses; i++) {
    const u = 0.12 + every * i;

    for (const s of [0, 0.22])
      wall.block(
        [u + s - 0.016, u + s + 0.016],
        [low, high],
        v,
        v - 0.03,
        "upright"
      );

    for (const [y, z] of [
      [low, high],
      [high, low],
    ])
      wall.face(
        [
          [u, y, v],
          [u + 0.03, y, v],
          [u + 0.22, z, v],
          [u + 0.19, z, v],
        ],
        [0, 0, 1]
      );
    wall.row([u + 0.4, u + every - 0.14], [low, high], v, 0.19, 0.03);
  }

  for (const u of plates) {
    b.use(IRON);
    wall.block([u - 0.3, u + 0.3], [low, high + 0.08], v + 0.03, v - 0.04);
    b.use(SHADE);
    wall.disc(u, (low + high) / 2 + 0.04, 0.17, v + 0.04, { sides: 8 });
  }
}

function side(b: ModelBuilder) {
  const wall = new Elevation(b, EAST_BACK, CORNER);
  const along = (z: number) => (12.6 - z) * 1.002;

  // A lower storey that stands out a little, with a strip of windows.
  b.use(RENDER);
  patch(wall, [2.5, wall.length], [3.8, TOP - 0.1], 0.02);
  wall.moulding(
    [0.1, wall.length - 0.5],
    [
      [0.14, -1],
      [0.14, 3.9],
      [0, 4.1],
    ]
  );
  b.use(GLASS, 0x101010);
  patch(wall, [0.4, wall.length - 0.9], [2.55, 3.55], 0.155);
  b.use(TRIM);

  for (let i = 0; i <= 14; i++) {
    const u = 0.4 + ((wall.length - 1.3) * i) / 14;
    patch(
      wall,
      [u - (i % 2 ? 0.03 : 0.1), u + (i % 2 ? 0.03 : 0.1)],
      [2.55, 3.55],
      0.165
    );
  }

  bar(wall, [0.4, wall.length - 0.9], [2.47, 2.57], 0.22, 0.12);

  for (const [from, to, low, high] of [
    [8.7, 7.9, 5.5, 6.6],
    [4.5, 3.2, 4.5, 7.2],
  ]) {
    leaded(wall, [along(from), along(to)], [low, high], 0.035, [2, 3]);
    b.use(TRIM);
    wall.block([along(from) - 0.06, along(to) + 0.06], [low - 0.1, low], 0.12);
  }

  b.use(TRIM);
  bar(wall, [2.4, wall.length + 0.24], [TOP - 0.13, TOP + 0.02], 0.07, -0.25);
  rail(
    new Elevation(b, wall.place(2.6, 0), wall.place(wall.length + 0.12, 0)),
    0,
    [14.55]
  );

  const back = new Elevation(b, [-4.6, 9.7], [3.6, 10.1]);
  b.use(DOOR);
  patch(back, [1.8, 2.6], [4.3, 6.4], 0.03);
  b.use(GLASS, 0x101010);
  patch(back, [3.1, 4], [5.3, 6.8], 0.03);
}

function roof(b: ModelBuilder) {
  b.use(BRICK);
  b.box([-2.95, TOP, 0], [-2.35, TOP + 1.15, 0.7]);
  b.use(SHADE);
  b.box([-3.02, TOP + 1.15, -0.07], [-2.28, TOP + 1.28, 0.77]);

  // The way out on to the roof.
  b.box([1, TOP, 3.1], [3.3, TOP + 0.6, 4.9]);
}

export const kateSheppardSubstation: Civic = {
  id: "kate-sheppard-substation",
  name: "Kate Sheppard Place Sub-Station",
  osm: 916243265,
  site: [1748986.7, 5428867.6, 8.7],
  create: () => {
    const b = new ModelBuilder();
    const front = new Elevation(b, CORNER, WEST);
    const height = rise(588, 415);

    b.use(RENDER);
    front.skin(
      [0, front.length],
      [GROUND - 0.8, TOP - 0.1],
      FACE,
      [
        { u: span(226, 333), y: height },
        { u: span(359, 535), y: height },
        { u: span(570, 748), y: height },
      ],
      0.03
    );
    front.face(
      [
        [0, GROUND - 0.8, 0],
        [0, GROUND - 0.8, FACE],
        [0, TOP - 0.1, FACE],
        [0, TOP - 0.1, 0],
      ],
      [-1, 0, 0]
    );
    b.use(SHADE);
    patch(front, span(472, 475), rise(380, 140), FACE + 0.006);
    patch(front, span(380, 475), rise(382, 379), FACE + 0.006);
    b.use(TRIM);
    front.block(
      [-0.06, front.length],
      [TOP - 0.13, TOP + 0.02],
      FACE + 0.08,
      -0.25
    );

    doors(front);
    oriel(front);
    bay(front);
    rail(front, FACE - 0.02, [0.45, 7.95]);
    side(b);
    roof(b);

    return { solid: b.build() };
  },
};
