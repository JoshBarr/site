import type { Elevation, Opening, Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { PaneBuilder } from "./shapes";
import { plainWindows } from "./upperCubaParts";

// What the shops round the top of Rintoul Street share: the boards along
// their verandahs' edges, and parapets that are seen from behind.

/** A board along a verandah's edge, `v` m out, with a back to it. */
export function signboard(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  tone: number,
  thick = 0.06
) {
  wall.b.use(tone);
  wall.block([l, r], [low, high], v, v - thick);
  wall.b.use(0x4c4c4c);
  wall.face(
    [
      [l, low, v - thick],
      [r, low, v - thick],
      [r, high, v - thick],
      [l, high, v - thick],
    ],
    [0, 0, -1]
  );
}

/** A wall along the top of a front, its top a line of [along, up]s. */
export function crown(
  wall: Elevation,
  line: readonly Span[],
  foot: number,
  [v, back]: Span,
  { tone, cap, lip = 0.06 }: { tone: number; cap: number; lip?: number }
) {
  const { b } = wall;

  for (let i = 1; i < line.length; i++) {
    const [[l, y], [r, z]] = [line[i - 1], line[i]];

    // A step straight up: only the end of what's higher shows.
    if (r - l < 0.01) {
      const side = z > y ? -1 : 1;
      b.use(tone);
      wall.face(
        [
          [l, y, back],
          [l, y, v],
          [l, z, v],
          [l, z, back],
        ],
        [side, 0, 0]
      );
      continue;
    }

    b.use(tone);

    for (const [out, way] of [
      [v, 1],
      [back, -1],
    ])
      wall.face(
        [
          [l, foot, out],
          [r, foot, out],
          [r, z, out],
          [l, y, out],
        ],
        [0, 0, way]
      );
    b.use(cap);
    wall.face(
      [
        [l, y + 0.05, back - lip],
        [r, z + 0.05, back - lip],
        [r, z + 0.05, v + lip],
        [l, y + 0.05, v + lip],
      ],
      [y - z, r - l, 0]
    );

    for (const [out, way] of [
      [v + lip, 1],
      [back - lip, -1],
    ])
      wall.face(
        [
          [l, y - 0.05, out],
          [r, z - 0.05, out],
          [r, z + 0.05, out],
          [l, y + 0.05, out],
        ],
        [0, 0, way]
      );
  }

  const [first, last] = [line[0], line[line.length - 1]];
  b.use(tone);

  for (const [[u, y], side] of [
    [first, -1],
    [last, 1],
  ] as const)
    wall.face(
      [
        [u, foot, back],
        [u, foot, v],
        [u, y, v],
        [u, y, back],
      ],
      [side, 0, 0]
    );
}

/** What fills in between a verandah and a shop that's set back behind it. */
export function setBack(
  wall: Elevation,
  [l, r]: Span,
  y: number,
  back: number,
  tone: number
) {
  for (const [drop, way] of [
    [0, 1],
    [0.04, -1],
  ]) {
    wall.b.use(way > 0 ? tone : 0x5c5c5c);
    wall.face(
      [
        [l, y - drop + 0.03, back],
        [r, y - drop + 0.03, back],
        [r, y - drop, 0.02],
        [l, y - drop, 0.02],
      ],
      [0, way, 0]
    );
  }
}

/** A flat pilaster of painted board, with a panel sunk in it. */
export function strip(
  wall: Elevation,
  u: number,
  half: number,
  [foot, top]: Span,
  { tone, panel, v = 0.09 }: { tone: number; panel: number; v?: number }
) {
  wall.b.use(tone);
  wall.block(around(u, half), [foot, top], v, 0);
  wall.block(around(u, half + 0.03), [foot, foot + 0.45], v + 0.03, 0);
  wall.b.use(panel);
  patch(wall, around(u, half * 0.45), [foot + 0.6, top - 0.18], v + 0.006);
}

/** A row of battlements along a wall's top. */
export function merlons(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  [v, back]: Span,
  count: number
) {
  const step = (r - l) / (count * 2 - 1);

  for (let i = 0; i < count; i++) {
    const u: Span = [l + step * i * 2, l + step * (i * 2 + 1)];
    wall.block(u, [low, high], v, back);
    wall.face(
      [
        [u[0], low, back],
        [u[1], low, back],
        [u[1], high, back],
        [u[0], high, back],
      ],
      [0, 0, -1]
    );
  }
}

/** White stripes on the slant across a panel or a sheet of glass. */
export function stripes(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  v: number,
  every = 0.24
) {
  const wide = r - l;

  for (let y = low; y + wide + every / 2 <= high; y += every)
    wall.face(
      [
        [l, y + wide, v],
        [r, y, v],
        [r, y + every / 2, v],
        [l, y + wide + every / 2, v],
      ],
      [0, 0, 1]
    );
}

/** Plain windows on a side of the block's, each in a frame that stands out. */
export function sideWindows(
  wall: Elevation,
  glass: PaneBuilder,
  holes: readonly Opening[],
  options: Parameters<typeof plainWindows>[3]
) {
  plainWindows(wall, glass, holes, options);
  wall.b.use(options.paint);

  for (const hole of holes) wall.surround(hole, 0.06, 0.12);
}

/** Plain doors on a side of the block's. */
export function sideDoors(
  wall: Elevation,
  doors: readonly Opening[],
  [frame, paint]: Span
) {
  for (const door of doors) {
    wall.b.use(frame);
    wall.surround(door, 0.09, 0.07);
    wall.b.use(paint);
    patch(wall, door.u, door.y, 0.03);
  }
}
