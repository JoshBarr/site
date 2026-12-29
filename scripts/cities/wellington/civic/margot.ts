import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import { bar, strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import { CLEAR, pane, pendant, room } from "./havanaBar";
import { PaneBuilder } from "./shapes";
import { prop, rod, sash, setting, shopWalls } from "./shopParts";
import type { Civic } from "./types";

// Margot, in Newtown: the restaurant on the Wilson Street side of the corner
// building at 163 Riddiford Street, pink upstairs and dark below, with a round
// awning over its window and a red door beside it.
//
// The window, the door and the ladder are off a photo in Broadsheet (2023).
// What's along the rest of the wall, and how far along it everything is, are
// off the council's survey, and the balcony off a photo of about 2009 on
// flickr. The rest of the building is the council's own.
//
// Guessed: the shop next to it under the other awning, the last door along,
// and the back of the room.

const PINK = 0xb2b2b2;
const NAVY = 0x474747;
const WHITE = 0xd4d4d4;
const RED = 0x565656;
const DARK = 0x3c3c3c;

const YAW = 259;
const FRONT = 2.27;
const [LEFT, RIGHT] = [-18.62, -2.24];
const BAND = 3.02;
const TOP = 6.96;

const { outline } = axes(YAW);

/** A round awning on hoops, with a scalloped edge. */
function dome(
  e: Elevation,
  u: number,
  { cloth, seam, edge }: { cloth: number; seam: number; edge: number }
) {
  const { b } = e;
  const [half, out, foot, tall] = [1.55, 1.16, 2.08, 1.2];
  const [gores, hoops] = [7, 5];

  const at = (turn: number, up: number, size = 1): Vec => {
    const angle = Math.PI * turn;
    const rise = (Math.PI / 2) * up;
    const wide = Math.cos(rise) * size;

    return [
      u - Math.cos(angle) * half * wide,
      foot + Math.sin(rise) * tall * size,
      0.02 + Math.sin(angle) * out * wide,
    ];
  };

  const middle: Vec = [u, foot + 0.2, 0.1];

  for (let i = 0; i < gores; i++)
    for (let k = 0; k < hoops; k++) {
      const corners = (size: number) =>
        [
          at(i / gores, k / hoops, size),
          at((i + 1) / gores, k / hoops, size),
          at((i + 1) / gores, (k + 1) / hoops, size),
          at(i / gores, (k + 1) / hoops, size),
        ] as const;

      const away = (points: readonly Vec[], side: 1 | -1): Vec => {
        const [x, y, z] = [0, 1, 2].map(
          (n) => points.reduce((sum, p) => sum + p[n], 0) / points.length
        );

        return [
          (x - middle[0]) * side,
          (y - middle[1]) * side,
          (z - middle[2]) * side,
        ];
      };

      // The last hoop up comes to a point.
      const whole = corners(1);
      const lined = corners(0.985);
      const cut = k === hoops - 1 ? 3 : 4;
      b.use(cloth);
      e.face(whole.slice(0, cut), away(whole, 1));
      b.use(0x4a4a4a);
      e.face(lined.slice(0, cut), away(lined, -1));

      if (i === 0) continue;
      b.use(seam);
      e.face(
        [
          at(i / gores - 0.004, k / hoops, 1.004),
          at(i / gores + 0.004, k / hoops, 1.004),
          at(i / gores + 0.004, (k + 1) / hoops, 1.004),
          at(i / gores - 0.004, (k + 1) / hoops, 1.004),
        ].slice(0, cut),
        away(whole, 1)
      );
    }

  const n = 24;

  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i / n, 0, 1.005), at((i + 1) / n, 0, 1.005)];

    const drop = (from: Vec, to: Vec, t: number, down: number): Vec => [
      from[0] + (to[0] - from[0]) * t,
      foot - down,
      from[2] + (to[2] - from[2]) * t,
    ];

    const cloths = [
      p,
      q,
      drop(p, q, 1, 0.13),
      drop(p, q, 0.75, 0.18),
      drop(p, q, 0.25, 0.18),
      drop(p, q, 0, 0.13),
    ];

    const [x, z] = [(p[0] + q[0]) / 2 - u, (p[2] + q[2]) / 2];
    b.use(edge);
    e.face(cloths, [x, 0, z + 0.05]);
    e.face(cloths, [-x, 0, -z - 0.05]);
  }
}

/** The dark rendered wall along the footpath, and all that opens in it. */
function street(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  const floor = -0.35;
  const window: Opening = { u: [-14.6, -12.1], y: [0.3, 2.3] };
  const door: Opening = { u: [-11.28, -10.36], y: [-0.42, 2.62] };
  const shop: Opening = { u: [-17.2, -15.55], y: [0.1, 2.3] };
  const other: Opening = { u: [-18.2, -17.3], y: [-0.38, 2.3] };
  const last: Opening = { u: [-6.75, -4.95], y: [-0.5, 1.72] };
  const plain: Opening = { u: [-8.6, -7.75], y: [-0.5, 1.6] };

  b.use(NAVY);
  e.skin(
    [LEFT, RIGHT],
    [-1.4, BAND],
    0,
    [window, door, shop, other, last, plain],
    -0.2
  );
  b.use(0x3e3e3e);
  strip(e, [LEFT, RIGHT], [BAND - 0.05, BAND + 0.03], 0.008);

  // The big window, in one sheet, over a sill and a sunk panel.
  room(e, [-15.2, -9.6], [floor, 2.75], [-6.5, -0.2], {
    wall: 0xc8c8c8,
    glow: 0x94,
  });
  pane(e, glass, window, -0.1, CLEAR);
  b.use(NAVY);
  e.surround(window, 0.07, 0.04, -0.12);
  e.block([-14.74, -11.96], [0.18, 0.3], 0.09);
  e.block([-14.7, -12], [-0.28, 0.1], 0.03);
  b.use(0xdcdcdc, 0x909090);
  e.letters("margot", [-14, 1.12, -0.09], 0.22, {
    depth: 0,
    flat: true,
    weight: 0.2,
  });

  // The bar along it, stools, and what's on it.
  b.use(0x6c6c6c, 0x303030);
  e.block([-14.5, -12.15], [0.66, 0.71], -0.35, -0.75);

  for (let i = 0; i < 4; i++) {
    const u = -14.1 + i * 0.56;
    b.use(0x9c9c9c, 0x4a4a4a);
    b.sides = 9;
    b.cylinder(e.at([u, 0.26, -1]), e.at([u, 0.31, -1]), 0.17);
    b.sides = 8;

    for (const [m, n] of [
      [-0.12, -0.12],
      [0.12, -0.12],
      [0.12, 0.12],
      [-0.12, 0.12],
    ])
      rod(e, [u + m * 1.2, floor, -1 + n * 1.2], [u + m, 0.28, -1 + n], 0.014);

    b.use(0xa8a8a8, 0x606060);
    b.cylinder(
      e.at([u + 0.2, 0.71, -0.55]),
      e.at([u + 0.2, 0.82, -0.55]),
      0.03
    );
  }

  b.use(0x5c5c5c, 0x282828);

  for (let i = 0; i < 6; i++)
    e.shape(
      [
        [-12.5 + i * 0.05, 0.71],
        [-12.46 + i * 0.06, 0.86 + (i % 3) * 0.05],
        [-12.42 + i * 0.05, 0.71],
      ],
      -0.5 - (i % 2) * 0.05,
      -0.53 - (i % 2) * 0.05
    );

  // Pictures hung on the pale walls.
  for (const [u, y, half, tone] of [
    [-14.3, 1.7, 0.22, 0x70],
    [-13.7, 1.85, 0.27, 0x9a],
    [-13.1, 1.75, 0.2, 0x58],
    [-13.7, 1.15, 0.24, 0x7c],
    [-12.4, 1.6, 0.28, 0x64],
  ]) {
    b.use(0x3c3c3c, 0x1c1c1c);
    e.block(
      [u - half, u + half],
      [y - half * 1.2, y + half * 1.2],
      -6.44,
      -6.5
    );
    b.use(0xc4c4c4, 0x848484);
    strip(
      e,
      [u - half * 0.86, u + half * 0.86],
      [y - half * 1.05, y + half * 1.05],
      -6.435
    );
    b.use(tone * 0x010101, 0x3c3c3c);
    strip(
      e,
      [u - half * 0.6, u + half * 0.6],
      [y - half * 0.75, y + half * 0.75],
      -6.43
    );
  }

  for (const [u, v] of [
    [-14, -2.6],
    [-12.3, -2.6],
    [-13.2, -4.4],
    [-11.2, -4],
  ] satisfies Span[])
    setting(e, [u, v], floor, { top: 0x9a, chair: 0x6c });

  for (const u of [-14.1, -13.2, -12.3]) pendant(e, [u, 1.95, -1.9], 2.75);

  // The door: red boards, deep in the wall, under a light of its own.
  const [l, r] = door.u;
  b.use(RED);
  strip(e, [l, r], [-0.42, 1.76], -0.16);
  b.use(0x464646);

  for (let i = 1; i < 6; i++) {
    const u = l + ((r - l) * i) / 6;
    strip(e, [u - 0.007, u + 0.007], [-0.4, 1.74], -0.155);
  }

  b.use(NAVY);
  e.block([l, r], [1.76, 1.88], -0.06, -0.18);
  pane(e, glass, { u: [l, r], y: [1.88, 2.62] }, -0.14, CLEAR);
  b.use(0xb4b4b4);
  e.disc(l + 0.1, 0.62, 0.032, -0.09, { sides: 8, back: -0.16 });
  e.disc(l + 0.09, 0.82, 0.022, -0.13, { sides: 8, back: -0.16 });
  b.use(0xf0f0f0, 0x909090);
  e.letters("COME AS", [(l + r) / 2, 2.26, -0.13], 0.13, {
    depth: 0,
    flat: true,
  });
  e.letters("YOU ARE", [(l + r) / 2 + 0.03, 2.08, -0.13], 0.13, {
    depth: 0,
    flat: true,
  });
  b.use(0x6a6a6a);
  e.block([l - 0.06, r + 0.06], [-1.3, -0.42], 0.05, -0.18);

  // When it's open, in small white type.
  b.use(0xc4c4c4);

  for (const [text, y] of [
    ["MARGOT", 1.34],
    ["BAR & RESTAURANT", 1.27],
    ["TUES - FRI", 1.15],
    ["5PM - LATE", 1.08],
    ["SATURDAY", 0.96],
    ["5PM - LATE", 0.89],
  ] as const)
    e.letters(text, [-9.02, y, 0.004], 0.036, { depth: 0, flat: true });

  neighbours(e, glass, { shop, other, last, plain });
}

/** The shop to the left, under the other awning, and the ones to the right. */
function neighbours(
  e: Elevation,
  glass: PaneBuilder,
  {
    shop,
    other,
    last,
    plain,
  }: { shop: Opening; other: Opening; last: Opening; plain: Opening }
) {
  const { b } = e;

  for (const [hole, frame, glow] of [
    [shop, 0xa0a0a0, 0x6c],
    [other, 0xa0a0a0, 0x54],
    [last, WHITE, 0x58],
  ] as const) {
    const [l, r] = hole.u;
    const [low, high] = hole.y;
    b.use(0x3a3a3a, glow * 0x010101);
    strip(e, hole.u, hole.y, -0.19);
    b.use(0x7a7a7a, Math.round(glow * 0.6) * 0x010101);
    strip(
      e,
      [l + 0.1, r - 0.1],
      [low + 0.05, low + (high - low) * 0.36],
      -0.17
    );
    pane(e, glass, hole, -0.12, CLEAR);
    b.use(frame);

    for (const u of [
      l + 0.035,
      r - 0.035,
      ...(hole === other ? [] : [(l + r) / 2]),
    ])
      e.block([u - 0.035, u + 0.035], hole.y, -0.06, -0.14);

    e.block([l, r], [high - 0.08, high], -0.06, -0.14);
    e.block([l, r], [low, low + 0.1], -0.05, -0.14);
  }

  b.use(0x606060);
  strip(e, plain.u, plain.y, -0.12);
  b.use(0x525252);
  e.block([plain.u[0] + 0.14, plain.u[1] - 0.14], [0.6, 1.4], -0.1, -0.12);
  e.block([plain.u[0] + 0.14, plain.u[1] - 0.14], [-0.3, 0.42], -0.1, -0.12);

  // A pale awning, square in plan and round in the side.
  const [l, r] = [-6.98, -4.78];

  const line: Span[] = [
    [0, 2.54],
    [0.42, 2.46],
    [0.74, 2.24],
    [0.92, 1.92],
    [0.96, 1.6],
  ];

  for (let i = 1; i < line.length; i++) {
    const [[v, y], [w, z]] = [line[i - 1], line[i]];

    for (const [lift, side, tone] of [
      [0, 1, 0xc0c0c0],
      [-0.02, -1, 0x7a7a7a],
    ]) {
      b.use(tone);
      e.face(
        [
          [l, y + lift, v],
          [r, y + lift, v],
          [r, z + lift, w],
          [l, z + lift, w],
        ],
        [0, (w - v) * side, (y - z) * side]
      );
    }
  }

  b.use(0xaeaeae);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    e.face(
      [[0, 1.6] as const, ...line].map(([v, y]) => [u, y, v] as const),
      [side, 0, 0]
    );
}

/** The pink storey, with its windows and the little balcony. */
function upstairs(e: Elevation, glass: PaneBuilder) {
  const { b } = e;
  b.use(PINK);
  strip(e, [LEFT, RIGHT], [BAND, TOP], 0);
  b.use(0xa0a0a0);
  e.block([LEFT - 0.02, RIGHT + 0.02], [TOP, TOP + 0.08], 0.05, -0.36);
  b.use(PINK);
  e.face(
    [
      [LEFT, 6.4, -0.34],
      [RIGHT, 6.4, -0.34],
      [RIGHT, TOP, -0.34],
      [LEFT, TOP, -0.34],
    ],
    [0, 0, -1]
  );

  for (const [u, y] of [
    [
      [-17.62, -16.92],
      [3.95, 5.7],
    ],
    [
      [-6.45, -5.6],
      [3.98, 5.78],
    ],
    [
      [-4, -3.62],
      [4.1, 5.1],
    ],
  ] satisfies [Span, Span][])
    sash(e, glass, { u, y }, { paint: WHITE, wide: 0.08, out: 0.07 });

  // A door out to the balcony.
  sash(
    e,
    glass,
    { u: [-11.4, -10.62], y: [3.86, 5.8] },
    { paint: WHITE, wide: 0.08, out: 0.07, meet: 0.36, sill: 0 }
  );

  const [l, r] = [-11.95, -9.98];
  const out = 0.95;
  const floor = 3.82;
  b.use(0xbababa);
  e.block([l, r], [floor - 0.1, floor], out);
  b.use(WHITE);

  for (const u of [l + 0.04, (l + r) / 2, r - 0.04])
    prop(e, [u, out - 0.04], [floor, floor + 0.98], 0.035);

  for (const u of [l + 0.04, r - 0.04]) {
    prop(e, [u, 0.05], [floor, floor + 0.98], 0.035);
    bar(
      b,
      e.at([u, 3.06, 0.03]),
      e.at([u, floor - 0.1, out - 0.1]),
      0.035,
      [1, 0]
    );
  }

  for (let i = 0; i < 4; i++) {
    const y: Span = [floor + 0.16 + i * 0.22, floor + 0.27 + i * 0.22];
    e.block([l, r], y, out + 0.02, out - 0.01);
    e.face(
      [
        [l, y[0], out - 0.01],
        [r, y[0], out - 0.01],
        [r, y[1], out - 0.01],
        [l, y[1], out - 0.01],
      ],
      [0, 0, -1]
    );
    e.block([l, l + 0.03], y, out, 0);
    e.block([r - 0.03, r], y, out, 0);
  }

  // The ladder that hangs from it, for getting out in a fire.
  b.use(0x404040);

  for (const u of [-10.14, -9.52]) {
    e.block([u - 0.025, u + 0.025], [1.72, 3.9], 0.17, 0.12);
    e.block([u - 0.025, u + 0.025], [1.72, 1.79], 0.14, 0);
  }

  for (let y = 1.98; y < 3.8; y += 0.31)
    rod(e, [-10.14, y, 0.145], [-9.52, y, 0.145], 0.014);

  // Downpipes, and a cable along the band.
  b.use(0xa6a6a6);
  e.block([-9.36, -9.28], [BAND, TOP - 0.2], 0.08);
  b.use(DARK);
  e.block([-9.36, -9.28], [-0.9, BAND], 0.08);
  strip(e, [LEFT + 0.4, -11.9], [BAND + 0.1, BAND + 0.12], 0.02);
}

export const margot: Civic = {
  id: "margot",
  name: "Margot",
  osm: 553203135,
  site: [1748983.4, 5424966.1, 22.4],
  // The council's wall there has the awnings as lumps down to the ground. The
  // rest of the block stays.
  joined: true,
  gone: [
    {
      outline: outline([
        [-18.4, 1.95],
        [-2.55, 1.95],
        [-2.55, 3.4],
        [-18.4, 3.4],
      ]),
      high: 6.9,
      dark: true,
    },
  ],

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const { front: e } = shopWalls(b, YAW, {
      left: LEFT,
      right: RIGHT,
      front: FRONT,
      back: -8,
    });

    street(e, glass);
    upstairs(e, glass);
    dome(e, -16.88, { cloth: 0x484848, seam: 0x5c5c5c, edge: 0x7a7a7a });
    dome(e, -13.38, { cloth: 0x7e7e7e, seam: 0x686868, edge: 0x909090 });

    return { solid: b.build(), glass: glass.build() };
  },
};
