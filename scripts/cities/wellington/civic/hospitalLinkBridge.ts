import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import { EDGE, glazed, mass, pipe } from "./hospitalTowers";
import { bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The covered bridge from the main hospital to Te Wao Nui, the children's
// hospital: a long box behind white louvres, hung in three white frames, with
// the hospital's road going under it.
//
// Its plan, its heights, the frames and their posts are the council's 2022
// block. The louvres and the glass at the north end are measured off the
// council's own aerial photos (2022), and the roof is off the one of 2025.
//
// Guessed: the glass behind the louvres, and the floor's underside.

/** `u` is along the bridge towards the north, `v` across it to the east. */
const ax = axes(2.3);

const WHITE = 0xc4c4c4;
const ROOF = 0x7c7c7c;
const DARK = 0x444444;
const UNDER = 0x5e5e5e;

/** From under its floor to its roof. */
const BOX: Span = [7.15, 11.25];

/** White louvres in front of a long window, with light between them at night. */
function louvres(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span = BOX
) {
  const { b } = wall;
  const every = (high - low - 0.58) / 4;

  b.use(DARK);
  patch(wall, [l, r], [low, high], -0.3);

  // The panes go in bays, so whole lengths of it are lit or not.
  const bays = Math.max(1, Math.round((r - l) / 3.6));

  for (let i = 0; i < 4; i++) {
    const foot = low + i * every;

    for (let k = 0; k < bays; k++)
      glazed(
        wall,
        glass,
        {
          u: [
            l + ((r - l) * k) / bays + 0.04,
            l + ((r - l) * (k + 1)) / bays - 0.04,
          ],
          y: [foot + 0.45, foot + every + 0.1],
        },
        -0.24,
        1
      );
  }

  b.use(WHITE);

  for (let i = 0; i <= 4; i++) {
    const foot = low + i * every;
    bar(wall, [l, r], [foot, foot + 0.58], 0, -0.24);
  }
}

/** The long part, over the road. */
function span(b: ModelBuilder, glass: PaneBuilder) {
  const [south, north] = [-27.7, 4.2];
  const [west, east] = [-2.9, 3];
  const [low, high] = BOX;

  for (const [from, to] of [
    [south, -19.7],
    [-19, -7.9],
    [-7.2, north],
  ]) {
    const [w, e] = [
      ax.side(b, [to, west], [from, west]),
      ax.side(b, [from, east], [to, east]),
    ];

    louvres(w, glass, [0, w.length]);
    louvres(e, glass, [0, e.length]);
  }

  b.use(ROOF);
  ax.deck(b, [south, north], [west, east], high - 0.02);
  mass(b, ax, [south, north], [-1.9, 2.2], [high - 0.1, high + 0.2], 0x8a8a8a, {
    sides: "ew",
    roof: 0x8a8a8a,
  });
  b.use(UNDER);
  ax.deck(b, [south, north], [west, east], low + 0.02, false);

  // Beams under the floor, and white rails along the edges of the roof.
  for (const v of [-1.6, 1.7]) {
    b.use(0x707070);
    ax.block(b, [south, north], [v - 0.12, v + 0.12], [low - 0.3, low + 0.05]);
  }

  b.use(WHITE);

  for (const v of [-2.65, 2.75])
    ax.block(b, [south, north], [v - 0.16, v + 0.16], [high, high + 0.18]);

  // The frames it hangs in.
  for (const u of [-19.35, -7.55, 4.3]) {
    const along: Span = [u - 0.34, u + 0.34];

    b.use(WHITE);
    ax.block(b, along, [west, 3.2], [12, 12.6]);
    ax.block(b, along, [west, 3.2], [6.6, low]);
    ax.block(b, along, [west - 0.02, west + 0.5], [low, 12]);
    ax.block(b, along, [2.7, 3.22], [low, 12]);

    for (const v of [-2.65, 2.95])
      pipe(b, ax, [u, v, -3], [u, v, 6.6], 0.22, 8);
  }
}

/** Where it goes in at each end. */
function ends(b: ModelBuilder, glass: PaneBuilder) {
  // A white box against the main hospital.
  mass(b, ax, [-30.6, -27.7], [-2.3, 2.7], [7.2, 12.2], WHITE, {
    sides: "new",
    roof: ROOF,
  });
  b.use(UNDER);
  ax.deck(b, [-30.6, -27.7], [-2.3, 2.7], 7.2, false);
  b.use(WHITE);
  pipe(b, ax, [-27.9, 2.55, -2.6], [-27.9, 2.55, 7.2], 0.16, 8);

  // Glass and a tall dark grille, then louvres again as far as Te Wao Nui.
  const [low, high] = [5.65, 11.6];
  const [west, east] = [-1.9, 2.2];
  mass(b, ax, [4.6, 18.9], [west, east], [low, high], DARK, {
    sides: "ew",
    roof: 0x8a8a8a,
  });
  b.use(UNDER);
  ax.deck(b, [4.6, 18.9], [west, east], low, false);

  for (const wall of [
    ax.side(b, [18.9, west], [4.6, west]),
    ax.side(b, [4.6, east], [18.9, east]),
  ]) {
    const { length } = wall;
    const onWest = wall.place(0, 0)[1] < wall.place(length, 0)[1];

    const turn = ([l, r]: Span): Span =>
      onWest ? [length - r, length - l] : [l, r];

    for (const [u, n] of [
      [[0.4, 1.2], 1],
      [[3.4, 5.8], 2],
    ] as const)
      for (const y of [
        [low + 0.4, 7.6],
        [7.7, 9.5],
        [9.6, 11.4],
      ] as const)
        glazed(wall, glass, { u: turn([...u]), y }, 0.06, n);

    b.use(0x6a6a6a);

    for (let y = low + 0.3; y < high; y += 0.42)
      patch(wall, turn([1.4, 3.2]), [y, y + 0.14], 0.05);
  }

  // The louvres stand a little further out than the box behind them.
  for (const wall of [
    ax.side(b, [18.9, west - 0.32], [10.5, west - 0.32]),
    ax.side(b, [10.5, east + 0.32], [18.9, east + 0.32]),
  ]) {
    louvres(wall, glass, [0, wall.length], [6.75, 11.5]);

    for (const u of [0, wall.length - 0.12])
      wall.block([u, u + 0.12], [6.75, 11.5], 0.02, -0.32);
  }

  // The grille's plant stands up through the roof.
  mass(b, ax, [5.1, 7.9], [-2.4, 2.45], [11, 12], 0x545454, { roof: 0x6a6a6a });
  b.use(0x7e7e7e);
  ax.deck(b, [6.2, 7.6], [-1.9, 1.6], 12.03);

  const north = ax.side(b, [19.1, 2.6], [19.1, -1.9]);
  louvres(north, glass, [0, north.length], [7.1, 11.6]);
  mass(b, ax, [18.7, 19.1], [-1.9, 2.6], [5.65, 11.6], WHITE, {
    sides: "ew",
    roof: WHITE,
  });
  b.use(DARK);
  patch(north, [0, north.length], [5.65, 7.1], -0.02);

  // The lower canopy beside the crossing.
  const canopy: [Span, Span] = [
    [19.1, 24.3],
    [-1.6, 4.1],
  ];

  mass(b, ax, ...canopy, [5.75, 6.7], 0x787878, { roof: 0x848484 });
  b.use(0x989898);
  ax.deck(b, ...canopy, 5.75, false);

  for (const wall of [
    ax.side(b, [19.1, 4.1], [24.3, 4.1]),
    ax.side(b, [24.3, 4.1], [24.3, -1.6]),
  ]) {
    b.use(EDGE);
    bar(wall, [0, wall.length], [6.55, 6.75], 0.08, -0.1);
    bar(wall, [0, wall.length], [5.72, 5.88], 0.08, -0.1);
  }

  b.use(WHITE);

  for (const u of [19.8, 23.7])
    for (const v of [-0.9, 1.4]) pipe(b, ax, [u, v, 0], [u, v, 5.75], 0.17, 8);
}

export const hospitalLinkBridge: Civic = {
  id: "hospital-link-bridge",
  name: "Link bridge, Wellington Regional Hospital",
  osm: 1155346745,
  site: [1748960.8, 5425528.7, 17.3],
  instead: "building",
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    span(b, glass);
    ends(b, glass);

    return { solid: b.build(), glass: glass.build() };
  },
};
