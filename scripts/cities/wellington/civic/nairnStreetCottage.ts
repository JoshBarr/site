import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { barges, gableWall, ruled, strip } from "./chapelParts";
import type { Elevation, Span } from "./elevation";
import type { Place } from "./plan";
import { boarded, chimney, panelled, roof, sash } from "./sextonsCottage";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The Colonial Cottage at 68 Nairn Street, which the Wallis family built in
// 1858: the oldest house in the inner city, and a museum now. Cream boards,
// two dormers in a steep shingled roof that comes nearly to a point, and an
// iron verandah along the front of it.
//
// All of it is modelled, as the council's block walls the verandah in. Its plan
// and its heights are off that block of 2022. The front's off Ballofstring's
// photo (2014) on Wikimedia Commons, and the north side's window off the
// council's aerial ones.
//
// Guessed: the back and the south side, blank, as they can't be made out.

const WALL = 0xa0a0a0;
const JOINT = 0x747474;
const TRIM = 0xb8b8b8;
const PAINT = 0x484848;
const PANEL = 0x545454;
const SHINGLE = 0x5a5a5a;
const LAP = 0x464646;
const IRON = 0x5c5c5c;
const RIB = 0x4c4c4c;
const BRICK = 0x606060;
const FLOOR = 0x7c7c7c;

const BOARDS = { wall: WALL, joint: JOINT, trim: TRIM, every: 0.2 };
const FRAME = { trim: TRIM, bars: PAINT, glow: 0x74 };

const SHINGLES = {
  paint: SHINGLE,
  line: LAP,
  courses: 0.17,
  under: 0x9c9c9c,
  thick: 0.1,
};

/** `along` the front to the north, and `out` to the street. */
const on = (along: number, out: number): Place => [
  along * -0.1553 + out * 0.9879,
  along * -0.9879 - out * 0.1553,
];

const at = (along: number, out: number, y: number): Vec => {
  const [x, z] = on(along, out);

  return [x, y, z];
};

const LOW = -3.8;
const EAVE = 3.48;
const PEAK = 7.6;

const SOUTH = -4.65;
const NORTH = 4.55;
const REAR = -4.35;
const FRONT = 3.65;

/** The verandah's floor, and its posts. */
const DECK = 0.62;
const EDGE = 4.65;
const POSTS = [SOUTH + 0.07, -1.55, 1.45, NORTH - 0.07];

const DORMERS = [-1.02, 1.02];

function house(b: ModelBuilder, glass: PaneBuilder) {
  const out = 0.2;
  const [s, n, w, e] = [SOUTH - out, NORTH + out, REAR - out, FRONT + out];
  const south = at(-0.76, -0.36, PEAK);
  const north = at(0.67, -0.36, PEAK);
  const eave = (along: number, to: number) => at(along, to, EAVE);

  for (const piece of [
    [eave(s, e), eave(n, e), north, south],
    [eave(n, e), eave(n, w), north],
    [eave(n, w), eave(s, w), south, north],
    [eave(s, w), eave(s, e), south],
  ])
    roof(b, piece, SHINGLES);

  // Tiles down its hips.
  b.use(LAP);
  b.sides = 6;

  for (const [p, q] of [
    [south, north],
    [south, eave(s, e)],
    [south, eave(s, w)],
    [north, eave(n, e)],
    [north, eave(n, w)],
  ])
    b.cylinder(p, q, 0.07);

  const front = ruled(b, on(SOUTH, FRONT), on(NORTH, FRONT));
  const side = ruled(b, on(NORTH, FRONT), on(NORTH, REAR));
  const back = ruled(b, on(NORTH, REAR), on(SOUTH, REAR));
  const far = ruled(b, on(SOUTH, REAR), on(SOUTH, FRONT));

  const walls: [Elevation, Span][] = [
    [front, [SOUTH, NORTH]],
    [side, [-FRONT, -REAR]],
    [back, [-NORTH, -SOUTH]],
    [far, [REAR, FRONT]],
  ];

  for (const [face, [l, r]] of walls) {
    boarded(face, [l, r], [LOW, EAVE], BOARDS);
    b.use(TRIM);
    face.block([l, r], [EAVE - 0.3, EAVE - 0.08], 0.06, 0);
    b.use(PAINT);
    face.block([l - 0.24, r + 0.24], [EAVE - 0.11, EAVE], 0.29, 0.17);
  }

  for (const u of [-2.95, 2.95])
    sash(front, glass, { u: [u - 0.48, u + 0.48], y: [1.18, 2.68] }, FRAME);

  sash(side, glass, { u: [-1.9, -1.05], y: [1.72, 2.98] }, FRAME);

  panelled(front, [-0.46, 0.46], [DECK + 0.03, 2.42], {
    door: PAINT,
    panel: PANEL,
    trim: TRIM,
  });

  // The light over it.
  b.use(0x3c3c3c, 0x505050);
  strip(front, [-0.46, 0.46], [2.46, 2.66], 0.085);
  b.use(TRIM);
  front.block([-0.58, 0.58], [2.66, 2.76], 0.09, 0);

  b.use(0x505050);
  front.letters("68", [0.85, 1.92, 0.02], 0.15, { flat: true });

  dormers(b, glass, front);

  chimney(b, (p, q) => on(2 + p * 0.48, -0.14 + q * 0.3), [4.8, 7.95], {
    brick: BRICK,
  });
}

function dormers(b: ModelBuilder, glass: PaneBuilder, front: Elevation) {
  const wall = 2.95 - FRONT;
  const foot = 4.28;
  const eave = 5.5;
  const half = 0.65;

  for (const middle of DORMERS) {
    const gable = {
      middle,
      top: 6.06,
      pitch: 0.72,
      reach: half + 0.14,
      out: wall + 0.18,
    };

    const { top, pitch, reach } = gable;
    b.use(WALL);
    gableWall(front, gable, [middle - half, middle + half], foot, wall);

    for (const way of [-1, 1]) {
      const u = middle + way * half;

      // Its cheek, down to where the roof comes through it.
      b.use(WALL);
      front.face(
        [
          [u, foot, wall],
          [u, eave + 0.08, wall],
          [u, eave + 0.08, wall - 1.5],
        ],
        [way, 0, 0]
      );
      b.use(JOINT);

      for (let y = foot + 0.18; y < eave; y += 0.18)
        front.face(
          [
            [u + way * 0.01, y, wall],
            [u + way * 0.01, y + 0.03, wall],
            [u + way * 0.01, y + 0.03, wall - (y - foot + 0.03) * 1.04],
            [u + way * 0.01, y, wall - (y - foot) * 1.04],
          ],
          [way, 0, 0]
        );

      const edge = middle + way * reach;
      roof(
        b,
        [
          front.at([edge, top - reach * pitch, gable.out]),
          front.at([edge, top - reach * pitch, wall - 1.3]),
          front.at([middle, top, wall - 1.9]),
          front.at([middle, top, gable.out]),
        ],
        { ...SHINGLES, courses: 0.15, thick: 0.05 }
      );

      b.use(TRIM);
      front.block([u - 0.06, u + 0.06], [foot, eave], wall + 0.03, wall - 0.05);
    }

    barges(front, gable, { wide: 0.15, paint: TRIM, edge: LAP });

    // Cut to a scallop under its point.
    b.use(TRIM);
    const n = 6;
    const radius = 0.13;
    const line = (u: number) => top - 0.17 - Math.abs(u) * pitch;

    for (let i = 0; i < n; i++) {
      const [p, q] = [i, i + 1].map((k): Span => {
        const angle = Math.PI * (k / n);

        return [-Math.cos(angle) * radius, Math.sin(angle) * radius];
      });

      const base = top - 0.44;
      front.face(
        [
          [middle + p[0] * 1.9, line(p[0] * 1.9), gable.out + 0.03],
          [middle + p[0], base + p[1], gable.out + 0.03],
          [middle + q[0], base + q[1], gable.out + 0.03],
          [middle + q[0] * 1.9, line(q[0] * 1.9), gable.out + 0.03],
        ],
        [0, 0, 1]
      );
    }

    sash(
      front,
      glass,
      { u: [middle - 0.38, middle + 0.38], y: [4.6, 5.56] },
      { ...FRAME, up: 3, wide: 0.1, v: wall, glow: 0x5c }
    );
  }
}

/** Iron over four posts, with a floor that the hill falls away under. */
function verandah(b: ModelBuilder) {
  const front = ruled(b, on(SOUTH, EDGE), on(NORTH, EDGE));
  const [low, high] = [2.86, 3.24];
  const lip = 0.16;

  roof(
    b,
    [
      at(SOUTH - 0.2, EDGE + lip, low),
      at(NORTH + 0.2, EDGE + lip, low),
      at(NORTH + 0.2, FRONT, high),
      at(SOUTH - 0.2, FRONT, high),
    ],
    { paint: IRON, line: RIB, ribs: 0.13, under: TRIM, thick: 0.04 }
  );

  b.use(PAINT);
  front.block(
    [SOUTH - 0.24, NORTH + 0.24],
    [low - 0.1, low],
    lip + 0.09,
    lip - 0.01
  );
  b.use(TRIM);
  front.block([SOUTH, NORTH], [low - 0.17, low - 0.03], 0.05, -0.05);

  // The sides of it, up to the roof's slope.
  for (const u of [SOUTH, NORTH])
    front.block(
      [u - 0.04, u + 0.04],
      [low - 0.17, low + 0.02],
      0,
      FRONT - EDGE
    );

  b.use(FLOOR);
  front.block([SOUTH, NORTH], [DECK - 0.12, DECK], 0.08, FRONT - EDGE);
  b.use(0x8c8c8c);
  front.block(
    [SOUTH + 0.02, NORTH - 0.02],
    [LOW, DECK - 0.12],
    0,
    FRONT - EDGE
  );
  b.use(TRIM);

  for (const u of POSTS) {
    const top = low - 0.17;
    front.block([u - 0.07, u + 0.07], [DECK, top - 0.46], 0.07, -0.07);
    front.block([u - 0.055, u + 0.055], [top - 0.46, top], 0.055, -0.055);
    front.block([u - 0.1, u + 0.1], [top - 0.5, top - 0.44], 0.1, -0.1);
    front.block([u - 0.085, u + 0.085], [top - 0.56, top - 0.5], 0.085, -0.085);
    front.block([u - 0.09, u + 0.09], [DECK, DECK + 0.14], 0.09, -0.09);

    // Little brackets in under the beam.
    for (const way of [-1, 1]) {
      const from = u + way * 0.055;

      if (from < SOUTH || from > NORTH) continue;

      front.shape(
        [
          [from, top - 0.16],
          [from, top],
          [from + way * 0.16, top],
          [from + way * 0.13, top - 0.05],
        ],
        0.025,
        -0.025
      );
    }
  }

  // The post against the wall at each end.
  for (const u of [SOUTH + 0.05, NORTH - 0.05])
    front.block(
      [u - 0.05, u + 0.05],
      [DECK, low + 0.2],
      FRONT - EDGE + 0.1,
      FRONT - EDGE
    );
}

/** Iron again, over the lean-to at the back. */
function leanTo(b: ModelBuilder) {
  const [south, north, end] = [-1.7, 0.72, -6.35];
  const [low, high] = [2.2, 2.5];

  roof(
    b,
    [
      at(south - 0.12, end - 0.12, low),
      at(north + 0.12, end - 0.12, low),
      at(north + 0.12, REAR, high),
      at(south - 0.12, REAR, high),
    ],
    { paint: IRON, line: RIB, ribs: 0.2 }
  );

  for (const [p, q, span] of [
    [on(north, REAR), on(north, end), [-REAR, -end]],
    [on(north, end), on(south, end), [-north, -south]],
    [on(south, end), on(south, REAR), [end, REAR]],
  ] as const)
    boarded(ruled(b, p, q), [span[0], span[1]], [LOW, low], BOARDS);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  house(b, glass);
  verandah(b);
  leanTo(b);

  return { solid: b.build(), glass: glass.build() };
}

export const nairnStreetCottage: Civic = {
  id: "nairnStreetCottage",
  name: "Nairn Street Colonial Cottage",
  osm: 264854202,
  site: [1748184.1, 5426506.3, 54],
  instead: "building",
  create,
};
