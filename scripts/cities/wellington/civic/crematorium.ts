import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { light, slopeAt, spanOf, strip, verge } from "./chapelParts";
import { head, type Elevation, type Opening, type Span } from "./elevation";
import { widthOf } from "./letters";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { round } from "./stMarysKarori";
import { downpipe, gutter, lines } from "./suburbParts";
import type { Civic } from "./types";

// Karori Crematorium and its chapel, opened in 1909, the first in the country:
// red brick under orange tiles, in three parts that step down the slope, with
// bands and caps of pale stone, a big square chimney and a small louvred tower.
//
// All of it is modelled. Its plan and roofs are off the council's survey of
// 2022. The front, the buttresses and both chimneys are off Arnhemcr's photo
// on Wikimedia Commons (2025), and the side by the drive off one from Flickr
// there (2013).
//
// Guessed: the far end and the back of the sheds, which are under trees and
// ivy and are left plain.

const BRICK = 0x6c6c6c;
const RING = 0x7a7a7a;
const STONE = 0xa0a0a0;
const WHITE = 0xc8c8c8;
const TILE = 0x868686;
const COURSE = 0x6e6e6e;
const DARK = 0x3e3e3e;
const RENDER = 0x949494;

const TILES = {
  paint: TILE,
  line: COURSE,
  courses: 0.34,
  under: 0xb0b0b0,
  thick: 0.09,
};

const LOW = -1.2;
/** Where the band of stone round it is, under its windows. */

const BAND: Span = [1.38, 1.58];

type Lines = ReturnType<typeof lines>;

/** One of the three parts: how far along it is, across, and how high. */
interface Part {
  east: Span;
  south: Span;
  eave: number;
  top: number;
}

const NAVE: Part = {
  east: [-12.7, -3],
  south: [-6.5, -0.16],
  eave: 3.9,
  top: 7.08,
};

const LINK: Part = {
  east: [-3, 3.6],
  south: [-6.1, -0.85],
  eave: 3.6,
  top: 6.32,
};

const FURNACE: Part = {
  east: [3.6, 9.4],
  south: [-7.1, 0],
  eave: 3.6,
  top: 6.62,
};

/** A round-headed window set into the brick, with a ring of bricks over it. */
function arched(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  { leads = 0, white = false } = {}
) {
  const [l, r] = hole.u;
  const [sill, top] = hole.y;
  const rise = hole.rise ?? 0;
  light(e, glass, hole, { v: -0.12, leads: 0, glow: 0x7c });

  // Leads, or a white frame in two.
  e.b.use(white ? WHITE : 0x565656, white ? 0 : 0x101010);
  const half = white ? 0.03 : 0.012;

  if (leads)
    for (let y = sill + leads; y < top - rise * 0.6; y += leads)
      strip(e, [l, r], [y - half, y + half], -0.106);

  const n = white ? 2 : 3;

  for (let i = 1; i < n; i++) {
    const u = l + ((r - l) * i) / n;
    strip(
      e,
      [u - half, u + half],
      [sill, top - rise * (white ? 0.02 : 0.1)],
      -0.108
    );
  }

  if (white) {
    e.surround(hole, -0.05, -0.09, -0.14);
    strip(e, [l, r], [sill, sill + 0.05], -0.1);
  }

  e.b.use(RING);
  e.band(head(hole), 0.24, 0.02, 0, false);
}

/** A buttress with a sloping cap of stone. */
function buttress(e: Elevation, u: number) {
  const [top, out] = [2.98, 0.36];
  e.b.use(BRICK);
  e.moulding(
    [u - 0.2, u + 0.2],
    [
      [0, LOW],
      [out, LOW],
      [out, top - 0.5],
      [0, top - 0.02],
    ]
  );
  e.b.use(STONE);
  e.moulding(
    [u - 0.21, u + 0.21],
    [
      [0, top - 0.5],
      [out + 0.03, top - 0.56],
      [out + 0.03, top - 0.44],
      [0, top],
    ]
  );
}

/** A side wall: bricks with windows cut into them, stone bands, buttresses. */
function side(
  e: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  top: number,
  holes: readonly Opening[],
  props: readonly number[],
  white = false
) {
  const { b } = e;
  b.use(BRICK);
  e.skin([l, r], [LOW, top], 0, [...holes], -0.16);

  for (const hole of holes)
    arched(e, glass, hole, { leads: white ? 0.45 : 0.3, white });

  b.use(STONE);
  e.block([l, r], BAND, 0.035);

  for (const u of props) {
    buttress(e, u);
    e.block([u - 0.225, u + 0.225], BAND, 0.39);
  }
}

/** The end of a part under its gable, above where its side walls stop. */
function gable(
  e: Elevation,
  [l, r]: Span,
  { eave, top }: Part,
  foot: number,
  holes: Opening[] = []
) {
  const { b } = e;
  const middle = (l + r) / 2;
  const reach = (r - l) / 2 + 0.34;

  const shape = {
    middle,
    top,
    pitch: (top - eave + 0.33) / reach,
    reach,
    out: 0.42,
  };

  const low = slopeAt(shape, l) - 0.08;
  b.use(BRICK);

  if (foot < low) e.skin([l, r], [foot, low], 0, holes, -0.16);
  e.face(
    [
      [l, low, 0],
      [r, low, 0],
      [middle, top - 0.08, 0],
    ],
    [0, 0, 1]
  );

  const line = (down: number) =>
    [middle - reach, middle, middle + reach].map((u): Span => [
      u,
      slopeAt(shape, u) - down,
    ]);

  b.use(WHITE);
  verge(e, line(0.06), 0.27, 0.42, 0.34);
  b.use(COURSE);
  verge(e, line(-0.03), 0.09, 0.46, 0.3);

  return shape;
}

function roofs({ roof, wall }: Lines, b: ModelBuilder) {
  for (const [{ east, south, eave, top }, l, r] of [
    [NAVE, 0.44, 0.44],
    [LINK, 0, 0],
    [FURNACE, 0.44, 0.44],
  ] satisfies [Part, number, number][]) {
    const [w, e] = [east[0] - l, east[1] + r];
    const middle = (south[0] + south[1]) / 2;
    const low = eave - 0.33;

    for (const [far, way] of [
      [south[0] - 0.34, -1],
      [south[1] + 0.34, 1],
    ]) {
      roof(
        [
          [w, middle, top],
          [e, middle, top],
          [e, far, low],
          [w, far, low],
        ],
        TILES
      );

      const eaves =
        way > 0 ? wall([w, far], [e, far]) : wall([e, far], [w, far]);

      const along: Span = way > 0 ? [w, e] : [-e, -w];
      b.use(WHITE);
      eaves.block(along, [low - 0.24, low - 0.02], 0, -0.34);
      b.use(DARK);
      gutter(eaves, along, low + 0.02, 0.1, { high: 0.12, deep: 0.1 });
    }

    // Tiles along its ridge.
    const ridge = wall([w, middle], [e, middle]);
    b.use(0x7a7a7a);
    ridge.moulding(
      [w, e],
      [
        [0.13, top - 0.06],
        [0, top + 0.09],
        [-0.13, top - 0.06],
      ]
    );
  }
}

/** The front: its doors under a stone that's dated 1909. */
function front(house: Lines, b: ModelBuilder, glass: PaneBuilder) {
  const [far, near] = NAVE.south;
  const e = house.wall([NAVE.east[0], far], [NAVE.east[0], near]);
  const c = (far + near) / 2;
  const door: Span = [c - 0.72, c + 0.72];

  const windows = [-2.02, 2.02].map((u) => round(c + u, 0.82, [1.6, 3.3]));
  gable(e, [far, near], NAVE, LOW, [...windows, { u: door, y: [0.02, 3] }]);

  for (const hole of windows) arched(e, glass, hole, { leads: 0.28 });

  // Two leaves, each with two pale panels.
  b.use(DARK);
  strip(e, door, [0.02, 3], -0.14);
  b.use(WHITE);

  for (const u of [door[0], door[1] - 0.06])
    e.block([u, u + 0.06], [0.02, 3], -0.04, -0.14, "upright");

  b.use(0xa8a8a8);

  for (const way of [-1, 1])
    for (const [low, high] of [
      [0.24, 1.62],
      [1.84, 2.84],
    ]) {
      const u = c + way * 0.35;
      strip(e, [u - 0.2, u + 0.2], [low, high], -0.125);
    }

  // The stone lintel and its dated half round, in rings of brick and stone.
  const spring = 3.42;

  const arc = (radius: number, steps = 12) =>
    Array.from({ length: steps + 1 }, (_, i): Span => {
      const angle = Math.PI * (1 - i / steps);

      return [c + Math.cos(angle) * radius, spring + Math.sin(angle) * radius];
    });

  b.use(STONE);
  e.block([c - 0.8, c + 0.8], [2.98, 3.34], 0.1);
  e.block([c - 0.86, c + 0.86], [3.34, 3.44], 0.15);
  e.shape(arc(0.76), 0.05);
  b.use(RING);
  e.band(arc(0.76), 0.3, 0.1, 0);
  b.use(STONE);
  e.band(arc(1.06), 0.11, 0.17);
  e.shape(
    [
      [c - 0.12, spring + 0.8],
      [c + 0.12, spring + 0.8],
      [c + 0.19, spring + 1.24],
      [c - 0.19, spring + 1.24],
    ],
    0.2
  );
  e.block([c - 0.26, c + 0.26], [spring + 1.24, spring + 1.31], 0.24);

  for (const way of [-1, 1]) {
    const u = c + way * 1.08;
    e.block([u - 0.13, u + 0.13], [spring - 0.4, spring - 0.12], 0.12);
    e.block([u - 0.15, u + 0.15], [spring - 0.12, spring - 0.02], 0.17);
  }

  const size = 0.4;
  const [wide, digits] = [widthOf("1909") * size, "1909"];
  b.use(0xc0c0c0);
  figures(e, digits, c - wide / 2, spring + 0.13, size);

  // Bands of stone, a louvred slot and three round lamps in the gable.
  b.use(STONE);
  e.block([far, door[0] - 0.02], BAND, 0.035);
  e.block([door[1] + 0.02, near], BAND, 0.035);
  e.block([far + 0.02, c - 1.18], [3.76, 3.96], 0.035);
  e.block([c + 1.18, near - 0.02], [3.76, 3.96], 0.035);
  e.block([c - 0.98, c + 0.98], [5.62, 5.82], 0.035);

  const slot = round(c, 0.26, [5.84, 6.36]);
  b.use(RING);
  e.band(head(slot), 0.16, 0.03);
  b.use(0x585858);
  e.shape(
    [[slot.u[0], 5.84], [slot.u[1], 5.84], ...head(slot).toReversed()],
    0.02
  );
  b.use(WHITE);

  for (let y = 5.88; y < 6.25; y += 0.075)
    strip(e, [slot.u[0] + 0.02, slot.u[1] - 0.02], [y, y + 0.045], 0.03);

  for (const u of [-1.05, 0, 1.05]) {
    b.use(0x484848);
    e.disc(c + u, 5.45, 0.12, 0.14, { sides: 10, back: 0 });
    b.use(0x686868);
    e.disc(c + u, 5.45, 0.07, 0.15, { sides: 8 });
  }

  // A sill of bricks round the beds each side of the doors, and a doorstep.
  b.use(0x747474);
  e.block([far - 0.2, door[0] - 0.1], [-0.6, 0.02], 0.62);
  e.block([door[1] + 0.1, near + 0.2], [-0.6, 0.02], 0.62);
  b.use(STONE);
  e.block([door[0], door[1]], [-0.6, 0.02], 0.5, -0.16);

  // The notice beside the doors.
  b.use(0x5c5c5c);
  e.block([door[1] + 0.3, door[1] + 0.58], [1.45, 1.86], 0.07);
  b.use(0x9a9a9a);
  strip(e, [door[1] + 0.34, door[1] + 0.54], [1.5, 1.81], 0.075);
}

/** Figures cut in flat strokes: `sign` stands further out than a wall's own. */
function figures(
  e: Elevation,
  text: string,
  from: number,
  foot: number,
  size: number
) {
  let u = from;
  const h = size * 0.07;

  for (const c of text) {
    const wide = widthOf(c) * size;
    const at = (x: number, y: number): Span => [u + x * wide, foot + y * size];

    const strokes: Span[][] =
      c === "1"
        ? [[at(0.15, 0.76), at(0.55, 1), at(0.55, 0)]]
        : c === "0"
          ? [ringOf(at(0.5, 0.5), wide * 0.44, size * 0.48)]
          : [
              ringOf(at(0.5, 0.68), wide * 0.42, size * 0.31),
              [at(0.9, 0.68), at(0.8, 0.25), at(0.4, 0)],
            ];

    for (const stroke of strokes)
      for (let i = 1; i < stroke.length; i++) {
        const [p, q] = [stroke[i - 1], stroke[i]];
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const [dx, dy] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
        e.face(
          [
            [p[0] - dy * h, p[1] + dx * h, 0.07],
            [q[0] - dy * h, q[1] + dx * h, 0.07],
            [q[0] + dy * h, q[1] - dx * h, 0.07],
            [p[0] + dy * h, p[1] - dx * h, 0.07],
          ],
          [0, 0, 1]
        );
      }

    u += wide + size * 0.13;
  }
}

const ringOf = ([u, y]: Span, across: number, up: number): Span[] =>
  Array.from({ length: 11 }, (_, i): Span => {
    const angle = (i / 10) * Math.PI * 2;

    return [u + Math.cos(angle) * across, y + Math.sin(angle) * up];
  });

/** The long sides, and the gables where one part stands up over the next. */
function sides({ wall }: Lines, b: ModelBuilder, glass: PaneBuilder) {
  const [n, s] = NAVE.south;
  const nave = [-11.05, -8, -4.95];
  const props = [-12.48, -9.52, -6.48, -3.45];
  const tall = (u: number) => round(u, 0.74, [1.6, 3.2]);
  const small = (u: number) => round(u, 0.72, [1.75, 2.95]);

  const north = wall([-3, n], [-12.7, n]);
  side(
    north,
    glass,
    [3, 12.7],
    3.75,
    nave.map((u) => tall(-u)),
    props.map((u) => -u)
  );
  b.use(DARK);
  downpipe(north, 11.98, [LOW, 3.4]);

  const south = wall([-12.7, s], [-3, s]);
  side(south, glass, [-12.7, -3], 3.75, nave.map(tall), props.slice(0, 3));

  const link = wall([3.6, LINK.south[0]], [-3, LINK.south[0]]);
  side(
    link,
    glass,
    [-3.6, 3],
    3.5,
    [small(-2.5), small(1.65)],
    [-3.3, -0.35],
    true
  );
  b.use(DARK);
  downpipe(link, 2.86, [LOW, 3.1]);

  side(
    wall([-3, LINK.south[1]], [3.6, LINK.south[1]]),
    glass,
    [-3, 3.6],
    3.5,
    [],
    []
  );

  const last = wall([9.4, FURNACE.south[0]], [3.6, FURNACE.south[0]]);
  side(
    last,
    glass,
    [-9.4, -3.6],
    3.5,
    [small(-7.75), small(-5.2)],
    [-9.18, -6.45, -3.82],
    true
  );
  side(
    wall([3.6, FURNACE.south[1]], [9.4, FURNACE.south[1]]),
    glass,
    [3.6, 9.4],
    3.5,
    [small(5.6), small(8)],
    [6.8, 9.18],
    true
  );

  // Its gables: down to the ground where they stand out past the next part.
  gable(wall([-3, s], [-3, n]), [-s, -n], NAVE, LOW);
  gable(
    wall([3.6, FURNACE.south[0]], [3.6, FURNACE.south[1]]),
    FURNACE.south,
    FURNACE,
    LOW
  );

  const end = wall([9.4, FURNACE.south[1]], [9.4, FURNACE.south[0]]);
  gable(end, [-FURNACE.south[1], -FURNACE.south[0]], FURNACE, LOW);
  b.use(STONE);
  end.block([-FURNACE.south[1], -FURNACE.south[0]], BAND, 0.035);
}

/** A square stack of bricks with a stone cornice: `openings` are louvred. */
function stack(
  { wall, at }: Lines,
  b: ModelBuilder,
  [w, e]: Span,
  [n, s]: Span,
  [low, high]: Span,
  { cap, openings }: { cap: number; openings: boolean }
) {
  const [halfE, halfS] = [(e - w) / 2, (s - n) / 2];
  const [me, ms] = [(e + w) / 2, (s + n) / 2];

  const corners = (more: number): Place[] => [
    [me - halfE - more, ms + halfS + more],
    [me + halfE + more, ms + halfS + more],
    [me + halfE + more, ms - halfS - more],
    [me - halfE - more, ms - halfS - more],
  ];

  corners(0).forEach((p, i, ring) => {
    const q = ring[(i + 1) % 4];
    const u = spanOf(p, q);
    const face = wall(p, q);
    b.use(BRICK);
    strip(face, u, [low, high], 0);

    if (!openings) return;
    const hole = round((u[0] + u[1]) / 2, 0.46, [high - 1.72, high - 0.5]);
    b.use(RING);
    face.band(head(hole), 0.14, 0.03);
    b.use(0x4a4a4a);
    face.shape(
      [
        [hole.u[0], hole.y[0]],
        [hole.u[1], hole.y[0]],
        ...head(hole).toReversed(),
      ],
      0.015
    );
    b.use(0x747474);

    for (let y = hole.y[0] + 0.04; y < hole.y[1] - 0.18; y += 0.11)
      strip(face, [hole.u[0] + 0.03, hole.u[1] - 0.03], [y, y + 0.05], 0.025);
  });

  const ring = (more: number, y: number) =>
    corners(more).map(([east, south]) => at(east, south, y));

  for (const [paint, more, from, to] of [
    [STONE, 0.06, high, high + 0.1],
    [STONE, 0.13, high + 0.1, high + 0.2],
    [cap, 0.05, high + 0.2, high + 0.48],
  ]) {
    b.use(paint);
    b.loft([ring(more, from), ring(more, to)]);
  }
}

/** The chimney, the tower, and a flue between them. */
function stacks(house: Lines, b: ModelBuilder) {
  stack(house, b, [-3.72, -1.3], [-1.2, 1.12], [LOW, 9.18], {
    cap: WHITE,
    openings: false,
  });
  stack(house, b, [7.35, 9.2], [-4.6, -2.75], [5.4, 8.84], {
    cap: 0xb8b8b8,
    openings: true,
  });

  // Lead where the tower comes through the tiles.
  b.use(0x5a5a5a);
  const flash = house.wall([7.35, -4.6], [7.35, -2.75]);
  flash.face(
    [
      [-4.6, 5.4, 0.03],
      [-2.75, 5.4, 0.03],
      [-2.75, 6.06, 0.03],
      [-3.55, 6.84, 0.03],
      [-4.6, 5.84, 0.03],
    ],
    [0, 0, 1]
  );

  const [x, z] = house.on(5.45, -3.55);
  b.use(BRICK);
  b.sides = 10;
  b.cylinder([x, 6.1, z], [x, 6.95, z], 0.4);
  b.use(DARK);
  b.cylinder([x, 6.95, z], [x, 8.15, z], 0.34);
  b.sides = 8;
}

/** The sheds on the uphill side: flat roofs, brick over render. */
function sheds({ wall, roof }: Lines, b: ModelBuilder, glass: PaneBuilder) {
  // A room behind the chimney, with a pale strip of skylight across it.
  roof(
    [
      [-1.9, -0.85, 3.1],
      [2.3, -0.85, 3.1],
      [2.3, 2.05, 3.1],
      [-1.9, 2.05, 3.1],
    ],
    { paint: 0x828282, line: 0x707070 }
  );
  roof(
    [
      [0.2, -0.85, 3.2],
      [0.85, -0.85, 3.2],
      [0.85, 2.05, 3.2],
      [0.2, 2.05, 3.2],
    ],
    { paint: 0xb0b0b0, line: 0x9c9c9c, ribs: 0.9 }
  );

  b.use(BRICK);
  strip(wall([2.3, 2.05], [2.3, -0.85]), [-2.05, 0.85], [2, 3.08], 0);

  const entry = wall([-1.9, 1.1], [-1.9, 2.05]);
  b.use(WHITE);
  strip(entry, [1.1, 2.05], [LOW, 3.1], 0);
  entry.block([1.1, 2.05], [2.4, 3.16], 0.06);
  b.use(DARK);
  strip(entry, [1.18, 1.97], [0, 2.1], 0.03);
  const pane = round(1.575, 0.42, [1.15, 1.9]);
  light(entry, glass, pane, { v: 0.09, glow: 0x80 });

  // The garage: a parapet round its roof, which falls to the back.
  const [w, e, n, s] = [-3.42, 2.24, 2.02, 6.96];
  roof(
    [
      [w, n, 3.74],
      [e, n, 3.2],
      [e, s, 3.2],
      [w, s, 3.74],
    ],
    { paint: 0x8c8c8c, line: 0x7c7c7c, ribs: 1.2 }
  );

  const west = wall([w, n], [w, s]);
  b.use(RENDER);
  strip(west, [n, s], [LOW, 3.25], 0);
  b.use(BRICK);
  west.block([n, s], [3.25, 4.2], 0.03, -0.2);
  west.face(
    [
      [n, 3.6, -0.2],
      [s, 3.6, -0.2],
      [s, 4.2, -0.2],
      [n, 4.2, -0.2],
    ],
    [0, 0, -1]
  );
  b.use(0x6a6a6a);
  west.block([2.85, 3.25], [1.25, 1.75], 0.02);
  b.use(WHITE);
  strip(west, [2.9, 3.2], [1.3, 1.7], 0.03);

  for (const [face, u] of [
    [wall([w, s], [e, s]), [w, e]],
    [wall([e, n], [w, n]), [-e, -w]],
  ] satisfies [Elevation, Span][]) {
    const flip = u[0] === w;

    const top = (x: number) => 4.2 - ((flip ? x - w : -w - x) / (e - w)) * 0.58;
    b.use(BRICK);

    for (const [v, way] of [
      [0, 1],
      [-0.2, -1],
    ])
      face.face(
        [
          [u[0], way > 0 ? LOW : 3.1, v],
          [u[1], way > 0 ? LOW : 3.1, v],
          [u[1], top(u[1]), v],
          [u[0], top(u[0]), v],
        ],
        [0, 0, way]
      );

    face.face(
      [
        [u[0], top(u[0]), 0],
        [u[1], top(u[1]), 0],
        [u[1], top(u[1]), -0.2],
        [u[0], top(u[0]), -0.2],
      ],
      [0, 1, 0]
    );
  }

  const back = wall([e, s], [e, n]);
  b.use(BRICK);
  back.block([-s, -n], [LOW, 3.62], 0, -0.2);
  back.face(
    [
      [-s, 3.1, -0.2],
      [-n, 3.1, -0.2],
      [-n, 3.62, -0.2],
      [-s, 3.62, -0.2],
    ],
    [0, 0, -1]
  );

  // Lower ones past it, in white iron.
  for (const [e0, e1, s0, s1] of [
    [2.24, 4.5, 0, 8.3],
    [4.5, 8.6, 4.4, 8.5],
  ]) {
    roof(
      [
        [e0, s0, 2.32],
        [e1, s0, 2.32],
        [e1, s1, 2.32],
        [e0, s1, 2.32],
      ],
      { paint: e0 < 3 ? 0xb4b4b4 : 0x7c7c7c, line: 0x8c8c8c, ribs: 0.8 }
    );
    b.use(BRICK);
    strip(wall([e0, s1], [e1, s1]), [e0, e1], [LOW, 2.3], 0);
    strip(wall([e1, s1], [e1, s0]), [-s1, -s0], [LOW, 2.3], 0);
    strip(wall([e1, s0], [e0, s0]), [-e1, -e0], [LOW, 2.3], 0);
    strip(wall([e0, s0], [e0, s1]), [s0, s1], [LOW, 2.3], 0);
  }
}

export const crematorium: Civic = {
  id: "crematorium",
  name: "Karori Crematorium and Chapel",
  osm: 971065491,
  site: [1746615, 5428888.2, 143.1],
  instead: "building",

  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const house = lines(b, 19);
    roofs(house, b);
    front(house, b, glass);
    sides(house, b, glass);
    stacks(house, b);
    sheds(house, b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
