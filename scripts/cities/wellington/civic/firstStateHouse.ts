import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { barges, gableWall, light, strip } from "./chapelParts";
import type { Elevation, Opening, Span } from "./elevation";
import { chimney } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import { casement, downpipe, gutter, lines } from "./suburbParts";
import type { Civic } from "./types";

// The first state house, at 12 Fife Lane, 1937: a plastered cottage under
// concrete tiles, with a deep porch in the corner beside its front room.
//
// Its plan, its roofs and its back are off the council's survey of 2022. The
// front's off A Renton-Green's photo on Heritage New Zealand's list (2025),
// where its windows are dark and its shutters painted in with the walls, and
// off A Dangerfield's (2017) and one in Archives New Zealand's album.
//
// Guessed: the windows of both sides, which the neighbours and a tree hide,
// and how wavy the boards in the gables are.

const WALL = 0xb4b4b4;
const PLINTH = 0xbebebe;
const TILE = 0x868686;
const LAP = 0x707070;
const WHITE = 0xc8c8c8;
const FRAME = 0x5e5e5e;
const SHUTTER = 0xbababa;
const BRICK = 0x686868;

const LOW = -0.6;
const EAVE = 3.2;
const RIDGE = 5.95;
const ALONG = -1.25;

const TILES = {
  paint: TILE,
  line: LAP,
  courses: 0.33,
  under: 0xa8a8a8,
  thick: 0.1,
};

const WINDOW = { paint: FRAME, bars: [0.36, 0.68] };

/** A plain wall with its paler foot. */
function plaster(
  e: Elevation,
  span: Span,
  holes: Opening[] = [],
  high = EAVE - 0.04
) {
  e.b.use(WALL);
  e.skin(span, [LOW, high], 0, holes, -0.2);
  e.b.use(PLINTH);

  // It stops either side of a porch.
  let from = span[0];

  for (const [l, r] of [...holes.map(({ u }) => u), [span[1], span[1]]]) {
    if (l - from > 0.05) e.block([from, l], [LOW, 0.42], 0.03);

    from = r;
  }
}

/** Boards with a wavy lower edge, as if sawn straight from the log. */
function waney(e: Elevation, middle: number, half: number, top: number) {
  const { b } = e;
  const slope = (top - EAVE) / half;

  for (let y = EAVE; y < top - 0.25; y += 0.22) {
    const reach = (top - y) / slope - 0.12;
    const n = Math.max(2, Math.round((reach * 2) / 0.42));

    const place = (i: number): Span => [
      middle - reach + (reach * 2 * i) / n,
      y + 0.028 * Math.sin(i * 1.9 + y * 7),
    ];

    b.use(0x868686);

    for (let i = 0; i < n; i++) {
      const [p, q] = [place(i), place(i + 1)];

      e.face(
        [
          [p[0], p[1] - 0.03, 0.02],
          [q[0], q[1] - 0.03, 0.02],
          [q[0], q[1] + 0.008, 0.02],
          [p[0], p[1] + 0.008, 0.02],
        ],
        [0, 0, 1]
      );
    }
  }
}

function front(b: ModelBuilder, glass: PaneBuilder) {
  const { wall } = lines(b, 1.1);
  const main = wall([5.2, -5], [-0.95, -5]);
  const porch: Opening = { u: [-0.62, 0.72], y: [LOW, 2.52] };
  plaster(main, [-5.2, 0.95], [porch]);
  casement(
    main,
    glass,
    { u: [-4.2, -1.55], y: [1.3, 2.62] },
    {
      ...WINDOW,
      lights: 4,
    }
  );

  // The porch: its own walls, the door at the back of it, and three steps.
  const [l, r] = porch.u;
  const deep = -1.15;
  b.use(0x9c9c9c);

  for (const [u, side] of [
    [l, 1],
    [r, -1],
  ])
    main.face(
      [
        [u, 0.5, deep],
        [u, 0.5, 0],
        [u, 2.52, 0],
        [u, 2.52, deep],
      ],
      [side, 0, 0]
    );

  main.face(
    [
      [l, 2.52, deep],
      [r, 2.52, deep],
      [r, 2.52, 0],
      [l, 2.52, 0],
    ],
    [0, -1, 0]
  );
  strip(main, [l, r], [0.5, 2.52], deep);
  b.use(FRAME);
  main.block([l + 0.12, l + 1.1], [0.5, 2.5], deep + 0.07, deep);
  light(
    main,
    glass,
    { u: [l + 0.26, l + 0.96], y: [0.72, 2.36] },
    { v: deep + 0.12, across: 2, rise: 0.33, glow: 0x80 }
  );
  b.use(0x808080, 0xffffff);
  main.block([r - 0.42, r - 0.28], [2.42, 2.5], -0.5, -0.64);
  b.use(0x8c8c8c);

  for (const [i, y] of [0.5, 0.32, 0.14].entries())
    main.block([l + 0.02, r - 0.02], [LOW, y], 0.02 + i * 0.29, deep);

  // Its architrave and the rail by the steps.
  b.use(WHITE);
  main.block([l - 0.1, r + 0.1], [2.52, 2.62], 0.05);
  main.block([l - 0.1, l], [0.42, 2.52], 0.05, 0, "upright");
  main.block([r, r + 0.1], [0.42, 2.52], 0.05, 0, "upright");
  b.use(0x606060);
  main.block([r - 0.07, r - 0.03], [0.2, 1.05], 0.62, 0.58);
  main.block([r - 0.07, r - 0.03], [1.01, 1.05], 0.62, 0);

  // The front room, with its shutters.
  const room = wall([-0.95, -6.15], [-4.7, -6.15]);
  plaster(room, [0.95, 4.7]);
  casement(
    room,
    glass,
    { u: [1.95, 3.75], y: [1.3, 2.62] },
    {
      ...WINDOW,
      lights: 3,
    }
  );

  for (const u of [1.28, 3.88]) {
    b.use(SHUTTER);
    room.block([u, u + 0.56], [1.24, 2.7], 0.05);
    b.use(0x9a9a9a);

    for (const k of [1, 2, 3])
      strip(
        room,
        [u + k * 0.14 - 0.007, u + k * 0.14 + 0.007],
        [1.24, 2.7],
        0.054
      );
  }

  plaster(wall([-0.95, -4.9], [-0.95, -6.15]), [4.9, 6.15]);
  b.use(0x3e3e3e);

  for (const u of [-4.75, 3.7])
    (u < 0 ? main : room).block([u, u + 0.36], [0.05, 0.22], 0.04, 0.02);

  b.use(WHITE);
  downpipe(main, 0.86, [0, EAVE - 0.1]);
}

function sides(b: ModelBuilder, glass: PaneBuilder) {
  const { wall } = lines(b, 1.1);

  for (const side of [
    { e: wall([5.2, 2.35], [5.2, -5]), span: [-2.35, 5], at: 1.25 },
    { e: wall([-4.7, -5], [-4.7, 2.35]), span: [-5, 2.35], at: -1.25 },
  ] satisfies { e: Elevation; span: Span; at: number }[]) {
    const { e, span, at } = side;

    const gable = {
      middle: at,
      top: RIDGE - 0.06,
      pitch: (RIDGE - EAVE) / 4.13,
      reach: 4.13,
      out: 0.2,
    };

    plaster(e, span);
    b.use(WALL);
    gableWall(e, gable, span, EAVE - 0.06, 0);
    waney(e, at, 3.9, RIDGE - 0.12);
    barges(e, gable, { wide: 0.17, paint: WHITE, edge: TILE });

    for (const u of [at - 2.6, at + 1.35])
      casement(
        e,
        glass,
        { u: [u, u + 1.25], y: [1.3, 2.62] },
        {
          ...WINDOW,
          lights: 2,
        }
      );
  }

  // Its front room's side.
  plaster(wall([-4.7, -6.15], [-4.7, -5]), [-6.15, -5]);
}

function back(b: ModelBuilder, glass: PaneBuilder) {
  const { wall } = lines(b, 1.1);
  const e = wall([-3.55, 5.8], [4.15, 5.8]);
  plaster(e, [-3.55, 4.15]);

  casement(
    e,
    glass,
    { u: [-2.95, -2.4], y: [2, 2.8] },
    {
      ...WINDOW,
      lights: 1,
      bars: [0.5],
    }
  );
  casement(
    e,
    glass,
    { u: [0.65, 2.35], y: [2, 2.8] },
    {
      ...WINDOW,
      lights: 3,
      bars: [0.5],
    }
  );
  b.use(0x4c4c4c);
  e.block([-1.45, -0.55], [0.4, 2.5], 0.05);
  b.use(WHITE);
  e.block([-1.55, -1.45], [0.4, 2.6], 0.08);
  e.block([-0.55, -0.45], [0.4, 2.6], 0.08);
  e.block([-1.55, -0.45], [2.5, 2.6], 0.08);
  b.use(0x8c8c8c);
  e.block([-1.6, -0.4], [LOW, 0.4], 0.9);
  e.block([-1.6, -0.4], [LOW, 0.15], 1.2);

  plaster(wall([-3.55, 2.35], [-3.55, 5.8]), [2.35, 5.8]);
  plaster(wall([4.15, 5.8], [4.15, 2.35]), [-5.8, -2.35]);
  plaster(wall([-4.7, 2.35], [-3.55, 2.35]), [-4.7, -3.55]);
  plaster(wall([4.15, 2.35], [5.2, 2.35]), [4.15, 5.2]);
}

function roofs(b: ModelBuilder) {
  const { on, roof, wall } = lines(b, 1.1);
  const [west, east] = [-4.93, 5.4];

  // The front slope, less what the front room's roof covers.
  roof(
    [
      [east, ALONG, RIDGE],
      [east, -5.45, EAVE],
      [-0.38, -5.45, EAVE],
      [-2.65, -3.1, 4.72],
      [-2.65, ALONG, RIDGE],
    ],
    TILES
  );
  roof(
    [
      [-2.65, ALONG, RIDGE],
      [-2.65, -3.1, 4.72],
      [west, -5.45, EAVE],
      [west, ALONG, RIDGE],
    ],
    TILES
  );
  roof(
    [
      [-0.38, -6.6, EAVE],
      [-2.65, -4.3, 4.7],
      [-5.05, -6.6, EAVE],
    ],
    TILES
  );

  for (const [edge, way] of [
    [-0.38, 1],
    [-5.05, -1],
  ])
    roof(
      [
        [edge, -6.6, EAVE],
        [edge, way > 0 ? -5.45 : -5.38, EAVE],
        [-2.65, -3.1, 4.7],
        [-2.65, -4.3, 4.7],
      ],
      TILES
    );

  // The back slope, and the hipped wing that runs out from it.
  roof(
    [
      [west, ALONG, RIDGE],
      [west, 2.8, EAVE],
      [-3.95, 2.8, EAVE],
      [0.25, ALONG, RIDGE],
    ],
    TILES
  );
  roof(
    [
      [0.25, ALONG, RIDGE],
      [4.6, 2.8, EAVE],
      [east, 2.8, EAVE],
      [east, ALONG, RIDGE],
    ],
    TILES
  );
  roof(
    [
      [-3.95, 6.28, EAVE],
      [0.25, 2.05, RIDGE - 0.04],
      [4.6, 6.28, EAVE],
    ],
    TILES
  );

  for (const edge of [-3.95, 4.6])
    roof(
      [
        [edge, 2.8, EAVE],
        [edge, 6.28, EAVE],
        [0.25, 2.05, RIDGE - 0.02],
        [0.25, ALONG, RIDGE - 0.02],
      ],
      TILES
    );

  // Round tiles along the ridges and the hips, and white gutters.
  b.sides = 5;
  b.use(0x929292);

  for (const [p, q] of [
    [
      [west, ALONG, RIDGE],
      [east, ALONG, RIDGE],
    ],
    [
      [0.25, ALONG, RIDGE],
      [0.25, 2.05, RIDGE],
    ],
    [
      [0.25, 2.05, RIDGE],
      [-3.95, 6.28, EAVE],
    ],
    [
      [0.25, 2.05, RIDGE],
      [4.6, 6.28, EAVE],
    ],
    [
      [-2.65, -3.05, 4.7],
      [-2.65, -4.3, 4.7],
    ],
    [
      [-2.65, -4.3, 4.7],
      [-0.38, -6.6, EAVE],
    ],
    [
      [-2.65, -4.3, 4.7],
      [-5.05, -6.6, EAVE],
    ],
  ]) {
    const [[x, z], [s, t]] = [on(p[0], p[1]), on(q[0], q[1])];
    b.cylinder([x, p[2] - 0.02, z], [s, q[2] - 0.02, t], 0.11);
  }

  b.sides = 8;
  b.use(WHITE);

  for (const [left, right, u] of [
    [
      [east, -5.45],
      [-0.3, -5.45],
      [-east, 0.3],
    ],
    [
      [-0.38, -5.45],
      [-0.38, -6.6],
      [5.45, 6.66],
    ],
    [
      [-0.38, -6.6],
      [-5.05, -6.6],
      [0.32, 5.11],
    ],
    [
      [-5.05, -6.6],
      [-5.05, -5.38],
      [-6.66, -5.3],
    ],
    [
      [west, 2.8],
      [-3.95, 2.8],
      [west, -3.95],
    ],
    [
      [4.6, 2.8],
      [east, 2.8],
      [4.6, east],
    ],
    [
      [-3.95, 2.8],
      [-3.95, 6.28],
      [2.8, 6.34],
    ],
    [
      [4.6, 6.28],
      [4.6, 2.8],
      [-6.34, -2.8],
    ],
    [
      [-3.95, 6.28],
      [4.6, 6.28],
      [-4.01, 4.66],
    ],
  ] as const)
    gutter(wall(left, right), u, EAVE - 0.01, 0.06);

  chimney(b, (m, n) => on(-2.5 + m * 0.3, -1.7 + n * 0.3), [5.2, 6.75], {
    brick: BRICK,
    pot: 0x707070,
  });
}

export const firstStateHouse: Civic = {
  id: "first-state-house",
  name: "First State House",
  osm: 383222252,
  site: [1752103.7, 5423639.3, 3.6],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    front(b, glass);
    sides(b, glass);
    back(b, glass);
    roofs(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
