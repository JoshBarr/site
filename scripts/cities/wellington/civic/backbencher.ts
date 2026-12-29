import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { light, ruled, strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Backbencher on the corner of Molesworth Street and Kate Sheppard Place,
// built as the Wellington Hotel in 1917, across the road from Parliament:
// two storeys with everything on them painted nearly black. The greys are a
// little lighter than that, as the front that faces south never gets the sun.
//
// The council's block of 2022 has its shape and its height. The windows with
// their eared surrounds, the pilasters, the cornice, the three round-headed
// tablets between finials, the ledge with its rail, the arches and the signs
// are off Panamitsu's photo (2026) and one of both fronts and the corner
// (2010), on Wikimedia Commons, and Kiwichris's of its far end (2022) there.
//
// That block has the scaffolding of 2022 in it, over the last of the pub and
// the foot of the flats that stand on it. It's left out, and what was behind it
// is modelled from the photo of 2010, balconies and all, more plainly.
//
// Guessed: the ground floor at the far north end, which has only been seen
// behind a poster, and the wall at the back. The crests are only their shapes.

const PAINT = 0x4c4c4c;
const RAISED = 0x606060;
const LIT = 0x707070;
const DOOR = 0x565656;
const IRON = 0x767676;
const STEP = 0x606060;
const WHITE = 0xc8c8c8;
const INK = 0x3c3c3c;
const BANNER = 0x6e6e6e;
const STONE = 0x686868;
const FLATS = 0x848484;
const BALCONY = 0xa8a8a8;

/** The corners of its two fronts, from the north end of the west one. */
const NORTH: Place = [-13.44, -9.41];

const CORNERS: [Place, Place] = [
  [-14.3, 7.57],
  [-12.97, 8.9],
];

const EAST: Place = [8.9, 9.97];

const LOW = -3.4;
const TOP = 9.1;

/** The first floor's windows, and the heights of what's round them. */
const SASH: Span = [5.02, 6.96];
const LEDGE = 3.95;
const CORNICE = 7.55;

/** As the council's pictures of each side count along them. */
const SOUTH_FROM = -12.55;
const WEST_FROM = -11.55;

interface Front {
  windows: number[];
  pilasters: number[];
  /** Where a tablet stands on the parapet. */
  tablet: number;
  arches: { u: Span; door?: number }[];
}

const south: Front = {
  windows: [3.4, 4.8, 7.68, 9.95, 12.35, 14.75, 17.05, 18.5],
  pilasters: [6.45, 13.5, 16, 20.85],
  tablet: 14.75,
  arches: [
    { u: [2, 2.95], door: -0.75 },
    { u: [3.62, 4.48] },
    { u: [4.98, 5.92], door: -0.75 },
    { u: [7.15, 8] },
    { u: [9.55, 10.4] },
    { u: [12.25, 13.1] },
    { u: [14.2, 15.3], door: -0.75 },
    { u: [16.65, 17.5] },
    { u: [18.1, 18.95] },
  ],
};

const west: Front = {
  windows: [4.8, 6.65, 9.15, 11.9, 13.25, 16.25, 18.35],
  pilasters: [3.1, 7.95, 10.35, 14.75],
  tablet: 9.15,
  arches: [
    { u: [8.7, 9.6], door: -0.5 },
    { u: [11.45, 12.3] },
    { u: [12.9, 13.75] },
    { u: [15.85, 16.7] },
    { u: [17.95, 18.8] },
  ],
};

/** `out` from a line on plan, with its corners square to both sides of them. */
export function away(line: readonly Place[], out: number): Place[] {
  const normals = line.slice(1).map(([x, z], i): Place => {
    const [dx, dz] = [x - line[i][0], z - line[i][1]];
    const length = Math.hypot(dx, dz);

    return [-dz / length, dx / length];
  });

  return line.map(([x, z], i) => {
    const n = normals[Math.min(i, normals.length - 1)];
    const m = normals[Math.max(i - 1, 0)];
    const k = out / (1 + n[0] * m[0] + n[1] * m[1]);

    return [x + (n[0] + m[0]) * k, z + (n[1] + m[1]) * k];
  });
}

/** An outline of [out, up], from its foot round to its top, all along a line. */
export function course(
  b: ModelBuilder,
  line: readonly Place[],
  outline: readonly Span[]
) {
  for (let k = 1; k < outline.length; k++) {
    const [[v, y], [w, z]] = [outline[k - 1], outline[k]];
    const [p, q] = [away(line, v), away(line, w)];
    const behind = away(line, (v + w) / 2 - (z - y));

    for (let i = 1; i < line.length; i++) {
      const middle: Place = [
        (behind[i - 1][0] + behind[i][0]) / 2,
        (behind[i - 1][1] + behind[i][1]) / 2,
      ];

      b.quad(
        [middle[0], (y + z) / 2 + (w - v), middle[1]],
        [p[i - 1][0], y, p[i - 1][1]],
        [p[i][0], y, p[i][1]],
        [q[i][0], z, q[i][1]],
        [q[i - 1][0], z, q[i - 1][1]]
      );
    }
  }

  // Its two ends.
  for (const [i, j] of [
    [0, 1],
    [line.length - 1, line.length - 2],
  ]) {
    const [nx, nz] = line[j];
    b.polygon(
      [nx, outline[0][1], nz],
      outline.map(([v, y]): Vec => {
        const [px, pz] = away(line, v)[i];

        return [px, y, pz];
      })
    );
  }
}

/** A sash of three tall panes over a plain one, or an arch with the same. */
function sash(
  e: Elevation,
  glass: PaneBuilder,
  { u: [l, r], y: [sill, top] }: Opening,
  glow: number
) {
  light(e, glass, { u: [l, r], y: [sill, top] }, { v: 0.03, glow, across: 1 });
  e.b.use(RAISED);
  const middle = sill + (top - sill) * 0.52;

  for (const y of [sill + 0.04, middle, top - 0.03])
    strip(e, [l, r], [y - 0.035, y + 0.035], 0.05);

  for (const t of [1 / 3, 2 / 3]) {
    const u = l + (r - l) * t;
    strip(e, [u - 0.014, u + 0.014], [middle, top], 0.045);
  }
}

/** A window's sill, with nothing under it to see. */
function ledge(e: Elevation, span: Span, [low, high]: Span) {
  e.moulding(span, [
    [0.12, low],
    [0.12, high],
    [0, high],
  ]);
}

/** The surround upstairs steps out at its shoulders, round a keystone. */
function upstairs(e: Elevation, glass: PaneBuilder, u: number, glow: number) {
  const [sill, top] = SASH;
  const half = 0.4;
  sash(e, glass, { u: [u - half, u + half], y: SASH }, glow);
  e.b.use(LIT);

  for (const side of [-1, 1]) {
    const at = (from: number, to: number): Span => [
      Math.min(u + side * from, u + side * to),
      Math.max(u + side * from, u + side * to),
    ];

    e.block(at(half, half + 0.1), [sill - 0.6, top], 0.1, 0, "upright");
    strip(e, at(half + 0.1, half + 0.2), [sill - 0.6, top - 0.3], 0.06);
    e.block(
      at(half + 0.1, half + 0.36),
      [top - 0.32, top - 0.16],
      0.1,
      0,
      "upright"
    );
    e.block(
      at(half + 0.24, half + 0.36),
      [top - 0.16, top + 0.16],
      0.1,
      0,
      "upright"
    );
  }

  e.block([u - half - 0.24, u + half + 0.24], [top, top + 0.14], 0.1, 0);

  e.shape(
    [
      [u - 0.1, top - 0.03],
      [u + 0.1, top - 0.03],
      [u + 0.18, top + 0.5],
      [u - 0.18, top + 0.5],
    ],
    0.16,
    0
  );

  // Its sill's a panel, down behind the rail.
  e.b.use(RAISED);
  strip(e, [u - half, u + half], [sill - 0.62, sill - 0.1], 0.04);
  ledge(e, [u - half - 0.02, u + half + 0.02], [sill - 0.1, sill]);
}

/** An arch at the street, with a keystone and blocks where it springs. */
function arch(
  e: Elevation,
  glass: PaneBuilder,
  { u: [l, r], door }: Front["arches"][number],
  sign = false
) {
  const { b } = e;
  const middle = (l + r) / 2;
  const [sill, top] = [door === undefined ? 0.85 : 2.32, 3.04];

  if (door === undefined) {
    sash(e, glass, { u: [l, r], y: [sill, top] }, 0x78);
    b.use(RAISED);
    ledge(e, [l - 0.02, r + 0.02], [sill - 0.12, sill]);
  } else {
    light(
      e,
      glass,
      { u: [l, r], y: [sill, top] },
      { v: 0.03, glow: 0x6c, across: 1 }
    );
    doorway(e, glass, [l, r], [door, sill], sign);
  }

  const jamb = 0.24;
  const from = door ?? sill - 0.12;
  b.use(RAISED);

  for (const u of [l - jamb, r])
    e.block([u, u + jamb], [from, top - 0.26], 0.1, 0, "upright");

  const head = Array.from({ length: 7 }, (_, i): Span => {
    const turn = Math.PI * (i / 6);

    return [
      middle + Math.cos(turn) * (middle - l),
      top - 0.26 + Math.sin(turn) * 0.26,
    ];
  });

  e.band(head, -jamb, 0.1, 0, false);
  b.use(LIT);

  for (const side of [-1, 1]) {
    const at = (to: number): Span => {
      const edge = side < 0 ? l : r;

      return [
        Math.min(edge, edge + side * to),
        Math.max(edge, edge + side * to),
      ];
    };

    e.block(at(0.34), [1.7, 2.04], 0.14, 0, "upright");
    e.block(at(0.5), [2.42, 2.72], 0.15, 0, "upright");
  }

  e.shape(
    [
      [middle - 0.1, top - 0.03],
      [middle + 0.1, top - 0.03],
      [middle + 0.17, top + 0.46],
      [middle - 0.17, top + 0.46],
    ],
    0.18,
    0
  );
}

/** Glass over panels, up steps that the drawn street makes a few more of. */
function doorway(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [foot, head]: Span,
  sign: boolean
) {
  const { b } = e;
  const middle = (l + r) / 2;
  b.use(DOOR);
  strip(e, [l, r], [foot, head], 0.03);
  b.use(RAISED);
  e.block([l, r], [head - 0.05, head + 0.05], 0.09, 0);

  for (const [p, q] of [
    [l + 0.1, middle - 0.05],
    [middle + 0.05, r - 0.1],
  ]) {
    if (!sign)
      for (const [low, high] of [
        [foot + 1.1, foot + 1.85],
        [foot + 1.95, head - 0.14],
      ])
        light(
          e,
          glass,
          { u: [p, q], y: [low, high] },
          { v: 0.04, glow: 0x60, across: 1 }
        );
    else {
      b.use(RAISED);
      strip(e, [p, q], [foot + 1.1, head - 0.14], 0.045);
    }

    b.use(LIT);
    strip(e, [p, q], [foot + 0.18, foot + 0.86], 0.045);
  }

  b.use(STEP);

  e.moulding(
    [l - 0.12, r + 0.12],
    [
      ...[2, 1, 0].flatMap((i): Span[] => [
        [0.3 + 0.26 * i, i === 2 ? LOW : foot - 0.17 * (i + 1)],
        [0.3 + 0.26 * i, foot - 0.17 * i],
      ]),
      [0, foot],
    ]
  );

  if (!sign) return;

  b.use(WHITE, 0x606060);
  e.letters("BACKBENCHER", [middle, head + 0.2, 0.07], 0.11, { flat: true });

  // A lamp over it, and its two small plaques.
  b.use(0x808080, 0xffffff);

  for (const u of [middle - 0.12, middle + 0.12])
    e.block([u - 0.05, u + 0.05], [3.6, 3.7], 0.42, 0.3);

  b.use(BANNER, 0x202020);

  for (const u of [l - 0.68, r + 0.68])
    e.block([u - 0.13, u + 0.13], [1.95, 2.45], 0.2, 0.1);
}

/** A flat column up the first floor, and a scrolled bracket under the ledge. */
function pilaster(e: Elevation, u: number) {
  const { b } = e;
  b.use(RAISED);
  e.block([u - 0.3, u + 0.3], [LEDGE, 7.35], 0.14, 0, "upright");
  e.block([u - 0.36, u + 0.36], [LEDGE + 0.1, LEDGE + 0.42], 0.2, 0);
  b.use(LIT);
  strip(e, [u - 0.17, u + 0.17], [4.7, 6.8], 0.15);
  e.block([u - 0.34, u + 0.34], [6.95, 7.02], 0.19, 0);
  e.moulding(
    [u - 0.38, u + 0.38],
    [
      [0.14, 7.2],
      [0.26, 7.36],
      [0.26, 7.5],
    ]
  );
  bracket(e, u);
}

function bracket(e: Elevation, u: number) {
  e.b.use(LIT);
  e.moulding(
    [u - 0.24, u + 0.24],
    [
      [0.02, 3.16],
      [0.14, 3.36],
      [0.38, 3.5],
      [0.44, 3.64],
      [0.44, 3.8],
    ]
  );
  e.block([u - 0.32, u + 0.32], [3.8, 3.92], 0.5, 0);
}

/** The cornice's outline, `more` m further out where it breaks forward. */
const cornice = (more = 0): Span[] => [
  [more, CORNICE],
  [0.08 + more, CORNICE + 0.02],
  [0.08 + more, CORNICE + 0.16],
  [0.04 + more, CORNICE + 0.18],
  [0.04 + more, CORNICE + 0.44],
  [0.34 + more, CORNICE + 0.56],
  [0.48 + more, CORNICE + 0.76],
  [0.48 + more, CORNICE + 0.86],
  [more, CORNICE + 0.96],
];

/** Finials either side of a round-headed tablet with a crest on it. */
function tablet(e: Elevation, u: number, apart: number) {
  const { b } = e;

  for (const side of [-1, 1]) {
    const at = u + side * apart;
    b.use(RAISED);
    e.block([at - 0.28, at + 0.28], [CORNICE + 0.96, TOP + 0.22], 0.16, -0.36);
    e.block([at - 0.34, at + 0.34], [TOP + 0.22, TOP + 0.32], 0.22, -0.42);
    b.use(LIT);
    strip(e, [at - 0.15, at + 0.15], [CORNICE + 1.1, TOP + 0.08], 0.17);

    const ring = (half: number, y: number): Vec[] => [
      e.at([at - half, y, -0.1 + half]),
      e.at([at + half, y, -0.1 + half]),
      e.at([at + half, y, -0.1 - half]),
      e.at([at - half, y, -0.1 - half]),
    ];

    b.loft([
      ring(0.24, TOP + 0.32),
      ring(0.11, TOP + 0.9),
      ring(0.015, TOP + 1.3),
    ]);
  }

  // Straight up a little way, and then round.
  const radius = apart - 0.38;
  const spring = TOP + 0.14;

  const over = Array.from({ length: 9 }, (_, i): Span => {
    const turn = Math.PI * (i / 8);

    return [u + Math.cos(turn) * radius, spring + Math.sin(turn) * radius];
  });

  b.use(PAINT);

  const board: Span[] = [
    [u + radius, CORNICE + 0.96],
    ...over,
    [u - radius, CORNICE + 0.96],
  ];

  for (const [v, way] of [
    [0.12, 1],
    [-0.2, -1],
  ])
    e.face(
      board.map(([x, y]) => [x, y, v]),
      [0, 0, way]
    );

  b.use(LIT);
  e.band(over, -0.12, 0.2, -0.2, false);
  b.use(RAISED);
  e.disc(u, spring + 0.02, radius * 0.52, 0.2, { sides: 10, back: 0.1 });
  b.use(LIT);
  e.disc(u, spring + 0.02, radius * 0.36, 0.25, { sides: 9 });

  // Leaves, spreading along its foot.
  for (const side of [-1, 1])
    for (const [out, up, size] of [
      [0.52, -0.3, 0.13],
      [0.36, 0.44, 0.09],
    ])
      e.disc(u + side * radius * out, spring + up * radius, size, 0.13, {
        sides: 6,
      });
}

/** Two thin rails on scrolled posts, along a line on the ledge. */
function rail(b: ModelBuilder, wall: readonly Place[]) {
  const line = away(wall, 0.68);
  b.use(IRON);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];

    b.sides = 4;

    for (const y of [LEDGE + 0.86, LEDGE + 0.56])
      b.cylinder([p[0], y, p[1]], [q[0], y, q[1]], 0.02);

    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.max(1, Math.round(length / 2.05));
    const [dx, dz] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];

    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const [x, z] = [
        p[0] + (dx * length * k) / n,
        p[1] + (dz * length * k) / n,
      ];

      // Each one bellies out and in again.
      b.loft(
        [
          [0, 0],
          [0.07, 0.3],
          [0, 0.88],
        ].map(([out, up]) =>
          [
            [-0.03, -0.02],
            [0.03, -0.02],
            [0, 0.035],
          ].map(([along, more]): Vec => [
            x + dx * along - dz * (out + more),
            LEDGE + up,
            z + dz * along + dx * (out + more),
          ])
        ),
        { caps: false }
      );
    }
  }
}

const LEDGE_LINE: Span[] = [
  [0, LEDGE - 0.24],
  [0.5, LEDGE - 0.16],
  [0.74, LEDGE - 0.14],
  [0.8, LEDGE - 0.1],
  [0.8, LEDGE],
  [0, LEDGE + 0.05],
];

/** Everything on a front but its cornice, which goes on round the corner. */
function dress(
  e: Elevation,
  glass: PaneBuilder,
  front: Front,
  from: number,
  lit: number
) {
  front.windows.forEach((u, i) => {
    upstairs(e, glass, u + from, (i * 5 + lit) % 7 < 4 ? 0x70 : 0x18);
  });

  for (const u of front.pilasters) {
    pilaster(e, u + from);
    e.b.use(RAISED);
    e.moulding([u + from - 0.42, u + from + 0.42], cornice(0.16));
    e.block(
      [u + from - 0.3, u + from + 0.3],
      [CORNICE + 0.96, TOP - 0.12],
      0.14,
      0,
      "upright"
    );
    e.block(
      [u + from - 0.36, u + from + 0.36],
      [TOP - 0.12, TOP + 0.06],
      0.2,
      0
    );
  }

  for (const hole of front.arches)
    arch(
      e,
      glass,
      { ...hole, u: [hole.u[0] + from, hole.u[1] + from] },
      from === SOUTH_FROM && hole.u[0] === 14.2
    );

  tablet(e, front.tablet + from, 1.2);
}

/** A ladder down from the ledge, through the gap in it. */
function ladder(e: Elevation, u: number) {
  e.b.use(IRON);

  for (const side of [-0.2, 0.2])
    e.block(
      [u + side - 0.025, u + side + 0.025],
      [1.3, LEDGE + 1.05],
      0.66,
      0.6,
      "upright"
    );

  for (let y = 1.5; y < LEDGE + 1; y += 0.3)
    strip(e, [u - 0.2, u + 0.2], [y - 0.02, y + 0.02], 0.65);
}

function signs(b: ModelBuilder, e: Elevation, side: Elevation) {
  // On the rail by the corner.
  const [l, r] = [-12.4, -10.1];
  const middle = (l + r) / 2;
  b.use(WHITE, 0x1c1c1c);
  e.block([l, r], [LEDGE + 0.5, LEDGE + 0.94], 0.76, 0.71);
  b.use(INK);
  e.letters("FUNCTIONS ARE HERE", [middle, LEDGE + 0.7, 0.765], 0.15, {
    flat: true,
  });

  // A line under it, too small to read from the street.
  b.use(BANNER);
  strip(e, [l + 0.3, r - 0.3], [LEDGE + 0.57, LEDGE + 0.61], 0.765);

  // And its motto under the ledge, too small to read as well.
  b.use(WHITE, 0x101010);
  e.block([-12.65, -11.45], [2.32, 2.56], 0.06, 0);
  b.use(INK);
  strip(e, [-12.55, -11.55], [2.42, 2.46], 0.065);

  // Menus in dark frames.
  for (const u of [-11.95, 3.35]) {
    b.use(INK);
    e.block([u - 0.27, u + 0.27], [0.4, 1.25], 0.08, 0);
    b.use(WHITE, 0x303030);
    strip(e, [u - 0.2, u + 0.2], [0.48, 1.17], 0.085);
  }

  // The banner, out over the footpath from the other street's side.
  const at = 18.95 + WEST_FROM;
  b.use(IRON);
  side.block([at - 0.02, at + 0.02], [3.42, 3.47], 1.5, 0);
  side.block([at - 0.02, at + 0.02], [2.03, 2.07], 1.5, 0);
  b.use(BANNER, 0x1c1c1c);
  side.block([at - 0.025, at + 0.025], [2.07, 3.42], 1.45, 0.3);

  for (const way of [-1, 1]) {
    const [near, far] = [
      side.place(at + way * 0.03, 0.3),
      side.place(at + way * 0.03, 1.45),
    ];

    const face = way > 0 ? ruled(b, far, near) : ruled(b, near, far);

    const u = [near, far].map(([x, z]) => {
      const [p, q] = way > 0 ? [far, near] : [near, far];
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);

      return (x * (q[0] - p[0]) + z * (q[1] - p[1])) / length;
    });

    b.use(WHITE, 0x606060);
    face.letters("BACKBENCHER", [(u[0] + u[1]) / 2, 2.42, 0.006], 0.1, {
      flat: true,
    });
  }
}

/** Its own black walls, as the block's are painted for the flats over them. */
function walls(b: ModelBuilder) {
  const line = away([NORTH, ...CORNERS, EAST], -0.015);
  const low = away([NORTH, ...CORNERS, EAST], -0.4);
  b.use(PAINT);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    const e = ruled(b, p, q);
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const from = (p[0] * (q[0] - p[0]) + p[1] * (q[1] - p[1])) / length;
    strip(e, [from, from + length], [LOW, TOP], 0);

    // The parapet's top and its back.
    const [r, s] = [low[i - 1], low[i]];
    b.quad(
      [p[0], 0, p[1]],
      [p[0], TOP, p[1]],
      [q[0], TOP, q[1]],
      [s[0], TOP, s[1]],
      [r[0], TOP, r[1]]
    );
    b.quad(
      [p[0], 8, p[1]],
      [r[0], 7.3, r[1]],
      [s[0], 7.3, s[1]],
      [s[0], TOP, s[1]],
      [r[0], TOP, r[1]]
    );
  }

  // The back, as far along as the flats.
  const back = ruled(b, [-0.6, -8.85], [-13.36, -9.52]);
  strip(back, [0.13, 12.85], [LOW, 7.38], 0.05);
}

/** The foot of the flats, and the end of the roof, for the scaffolding's place. */
function flats(b: ModelBuilder, glass: PaneBuilder) {
  b.use(0x606060);
  b.polygon(
    [8, 0, 5],
    [
      [6.1, 7.4, 9.75],
      [8.9, 7.4, 9.95],
      [9.95, 7.4, -1.1],
      [6.85, 7.4, -1.25],
    ]
  );

  // Straight down from the walls that the block has from the fifth floor up.
  const line: Place[] = [
    [9.8, -1],
    [9.5, -0.5],
    [9.5, 0.3],
    [8.5, 0.7],
    [7.9, 1.8],
    [7.5, 6.5],
    [7.6, 7.3],
    [8, 8.2],
    [8.8, 9.3],
    [8.9, 9.97],
  ];

  b.use(STONE);

  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    b.quad(
      [12, 12, 4],
      [p[0], 7.3, p[1]],
      [q[0], 7.3, q[1]],
      [q[0], 16.9, q[1]],
      [p[0], 16.9, p[1]]
    );
  }

  const over = ruled(b, [7.9, 1.8], [7.5, 6.5]);
  b.use(BALCONY);
  over.block([2.2, 5.6], [10.7, 14.6], 0.1, 0);
  light(
    over,
    glass,
    { u: [2.5, 5.3], y: [11, 14.3] },
    { v: 0.12, glow: 0x50, across: 1 }
  );
  b.use(INK);

  for (const u of [3.43, 4.37])
    strip(over, [u - 0.03, u + 0.03], [11, 14.3], 0.135);

  strip(over, [2.5, 5.3], [12.2, 12.26], 0.135);

  const front = ruled(b, [8.9, 12.14], [15.95, 12.5]);
  const from = 9.5;
  const to = 16.56;
  b.use(FLATS);
  strip(front, [from, to], [LOW, 16.8], 0);
  b.quad(
    [12, 5, 11],
    [8.9, LOW, 9.97],
    [8.9, LOW, 12.14],
    [8.9, 16.8, 12.14],
    [8.9, 16.8, 9.97]
  );
  b.polygon(
    [12, 0, 11],
    [
      [8.8, 16.8, 9.3],
      [8.9, 16.8, 12.14],
      [15.95, 16.8, 12.5],
      [15.95, 16.8, 10],
    ]
  );

  // A dark entry at the street, and rooms behind the balconies.
  b.use(STONE);
  strip(front, [from, to], [LOW, 3.1], 0.03);
  b.use(BALCONY);
  front.block([from, to], [3.1, 3.4], 0.9, 0);

  for (const foot of [4.6, 7.8, 11, 14.2]) {
    const curve = Array.from({ length: 9 }, (_, i): Place => {
      const turn = (i / 8) * (Math.PI / 2);

      return front.place(
        from + 2.3 - Math.cos(turn) * 2.6,
        Math.sin(turn) * 1.5
      );
    });

    const ring = (y: number): Vec[] =>
      [
        ...curve,
        front.place(to - 0.6, 1.5),
        front.place(to - 0.6, 0),
        front.place(from, -0.3),
      ].map(([x, z]) => [x, y, z]);

    b.use(BALCONY);
    b.loft([ring(foot), ring(foot + 1.1)]);
    light(
      front,
      glass,
      { u: [from + 0.5, to - 0.9], y: [foot + 0.9, foot + 2.6] },
      { v: 0.04, glow: 0x50, across: 1 }
    );
    b.use(INK);

    for (const u of [11, 12.4, 13.8])
      strip(front, [u - 0.03, u + 0.03], [foot + 0.9, foot + 2.6], 0.06);
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const line = [NORTH, ...CORNERS, EAST];
  const w = ruled(b, NORTH, CORNERS[0]);
  const splay = ruled(b, ...CORNERS);
  const s = ruled(b, CORNERS[1], EAST);

  walls(b);
  b.use(RAISED);
  course(b, line, cornice());
  course(b, line, [
    [0, TOP - 0.16],
    [0.08, TOP - 0.12],
    [0.12, TOP + 0.02],
    [-0.4, TOP + 0.04],
  ]);

  dress(w, glass, west, WEST_FROM, 2);
  dress(s, glass, south, SOUTH_FROM, 0);

  // The corner has one of each, between two pilasters.
  const middle = -3.8;
  upstairs(splay, glass, middle, 0x70);
  arch(splay, glass, { u: [middle - 0.42, middle + 0.42] });
  tablet(splay, middle, 0.92);

  for (const [e, u] of [
    [w, 7.95],
    [s, -12.05],
  ] as const) {
    pilaster(e, u);
  }

  // The ledge, with a gap in it for a ladder on each street.
  const gaps = { west: 14.35 + WEST_FROM, south: 11.35 + SOUTH_FROM };

  const round = [
    w.place(gaps.west + 0.7, 0),
    ...CORNERS,
    s.place(gaps.south, 0),
  ];

  b.use(RAISED);
  course(b, round, LEDGE_LINE);
  course(b, [NORTH, w.place(gaps.west, 0)], LEDGE_LINE);
  course(b, [s.place(gaps.south + 0.7, 0), EAST], LEDGE_LINE);
  rail(b, round);
  rail(b, [NORTH, w.place(gaps.west, 0)]);
  rail(b, [s.place(gaps.south + 0.7, 0), EAST]);
  ladder(w, gaps.west + 0.35);
  ladder(s, gaps.south + 0.35);

  // Darker blocks up to the sills, all round the foot of it.
  course(b, line, [
    [0, LOW],
    [0.05, LOW],
    [0.05, -0.72],
    [0, -0.66],
  ]);

  signs(b, s, w);
  flats(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const backbencher: Civic = {
  id: "backbencher",
  name: "The Backbencher",
  osm: 914058030,
  site: [1748906.5, 5428901.5, 10.6],
  gone: [
    // Bits of a cornice that it has as fins down to the street.
    {
      outline: [
        [-14.65, 6.95],
        [-13.6, 6.95],
        [-12.25, 8.5],
        [-12.25, 9.65],
        [-12.9, 9.7],
      ],
      high: 9.85,
    },
    {
      outline: [
        [5.3, -1.5],
        [16.05, -1.5],
        [16.05, 12.8],
        [5.3, 12.8],
      ],
      high: 16.85,
    },
  ],
  create,
};
