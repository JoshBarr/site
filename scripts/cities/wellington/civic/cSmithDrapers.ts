import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops, verandah } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { allGlass, steel } from "./lowerCubaParts";
import { around, bar, ends, lights, patch } from "./officeFronts";
import { Panes } from "./quayParts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// C. Smith's drapery, 94 to 102 Cuba Street (1914), offices since it was done
// up in 2021: seven brick piers with white shields at their heads, six bays of
// wide windows, green tiled signs between the storeys and a deep cornice.
//
// The council's block is behind it, with its roof, back and the tower beside
// it. The front was measured off Athfield Architects' photo of it, taken
// square on, and RCP's at dusk; the lions' heads and the stays off theirs too.
//
// The windows at the back are off the council's aerial photos (2022).
//
// Guessed: how the shops at the ends are divided. The shops are chains' and
// the offices a council's, so their boards are left plain.

const BRICK = 0x646464;
const JOINT = 0x747474;
const WHITE = 0xc0c0c0;
const SHADED = 0xaaaaaa;
const TILES = 0x4c4c4c;
const LINE = 0x8a8a8a;
const BLACK = 0x3c3c3c;

/** Out from the block's wall: the piers, the white wall between, the glass. */
const PIER = 0.46;
const FACE = 0.36;
const GLASS = 0.1;

const LENGTH = 34;
const TOP = 15.52;
const ENTABLATURE = 13.5;

const foot = (u: number) => 0.2 - 0.02 * u;

const PIERS: Span[] = [
  [0, 0.75],
  [5.68, 6.45],
  [10.45, 11.15],
  [15.25, 15.97],
  [20, 20.7],
  [25.75, 26.5],
  [33.25, LENGTH],
];

const BAYS = PIERS.slice(1).map(([r], i): Span => [PIERS[i][1], r]);

/** What each bay's sign says: every other one is bare tiles. */
const NAMES = ["CLOTHIERS", "", "C SMITH", "", "DRAPERS", ""];

const STOREYS: { y: Span; transom?: number }[] = [
  { y: [3.7, 5.62] },
  { y: [6.66, 8.72], transom: 8.12 },
  { y: [10.6, 12.62], transom: 12 },
];

/** Where the windows are in a bay, in from its piers. */
const inset = ([l, r]: Span): Span => [l + 0.36, r - 0.36];

function windows(front: Elevation, panes: Panes) {
  const { b } = front;

  for (const { y, transom } of STOREYS)
    for (const bay of BAYS) {
      const u = inset(bay);
      const wide = u[1] - u[0];
      const lit = transom ? 0.6 : 0.3;
      const parts = transom ? 2 : 4;

      steel(
        front,
        panes,
        { u, y },
        { v: GLASS, grid: [parts, 1], lit, glow: 0x88, room: 5 }
      );
      b.use(WHITE);

      for (const at of [u[0] + 0.045, u[1] - 0.045])
        patch(front, around(at, 0.045), y, GLASS + 0.03);

      for (const at of [y[0] + 0.06, y[1] - 0.045])
        patch(front, u, around(at, 0.05), GLASS + 0.03);

      for (let i = 1; i < parts; i++)
        patch(
          front,
          around(u[0] + (wide * i) / parts, i * 2 === parts ? 0.06 : 0.03),
          y,
          GLASS + 0.03
        );

      if (!transom) continue;

      bar(front, u, around(transom, 0.04), GLASS + 0.06, GLASS);
      const small = wide > 4 ? 4 : 3;

      for (const [l, r] of lights(u, 2, 0))
        for (let i = 1; i < small; i++)
          patch(
            front,
            around(l + ((r - l) * i) / small, 0.035),
            [transom, y[1]],
            GLASS + 0.03
          );
    }
}

/** The tiled signs, each in a border, with its letters let into the tiles. */
function signs(front: Elevation) {
  const { b } = front;

  BAYS.forEach(([l, r], i) => {
    const [low, high] = [9.32, 10.28];
    const v = FACE + 0.02;
    b.use(TILES);
    patch(front, [l, r], [low, high], v);
    b.use(LINE);

    for (const at of [low + 0.13, high - 0.13])
      patch(front, [l + 0.1, r - 0.1], around(at, 0.025), v + 0.012);

    for (const at of [l + 0.12, r - 0.12])
      patch(front, around(at, 0.025), [low + 0.13, high - 0.13], v + 0.012);

    const name = NAMES[i];

    if (!name) return;

    const middle = (l + r) / 2;
    const partner = name === "C SMITH";
    b.use(0xcccccc);
    front.letters(name, [middle - (partner ? 0.3 : 0), 9.55, v], 0.5, {
      weight: 0.18,
      depth: 0.03,
      flat: true,
    });

    if (partner)
      front.letters("LTD", [middle + 1.5, 9.84, v], 0.21, {
        weight: 0.17,
        depth: 0.03,
        flat: true,
      });
  });
}

/** A shield with scrolled shoulders, hung on a pier's head. */
function shield(front: Elevation, u: number) {
  const { b } = front;
  b.use(WHITE);
  front.moulding(around(u, 0.4), [
    [PIER, 13.2],
    [PIER + 0.12, 13.22],
    [PIER + 0.26, 13.42],
    [PIER + 0.26, 13.52],
    [PIER, 13.54],
  ]);
  front.shape(
    [
      [u - 0.27, 13.22],
      [u - 0.3, 12.86],
      [u - 0.2, 12.52],
      [u, 12.28],
      [u + 0.2, 12.52],
      [u + 0.3, 12.86],
      [u + 0.27, 13.22],
    ],
    PIER + 0.14,
    PIER
  );

  for (const side of [-0.25, 0.25])
    front.disc(u + side, 13.06, 0.11, PIER + 0.24, { sides: 7, back: PIER });

  b.use(SHADED);
  front.disc(u, 12.82, 0.16, PIER + 0.2, { sides: 8, back: PIER + 0.14 });
}

function piers(front: Elevation) {
  const { b } = front;

  for (const [l, r] of PIERS) {
    const u = (l + r) / 2;
    b.use(BRICK);
    front.block([l, r], [3.2, 13.5], PIER, 0, "upright");

    // Every few courses, the line of a joint.
    b.use(JOINT);

    for (let y = 4.3; y < 12.2; y += 0.45)
      if (y < 6.2 || y > 7.1)
        patch(front, [l, r], [y, y + 0.025], PIER + 0.006);

    // The white ring its upper part stands on, and a lion's head under it.
    b.use(WHITE);
    front.moulding(
      [l - 0.08, r + 0.08],
      [
        [FACE, 6.28],
        [PIER + 0.12, 6.32],
        [PIER + 0.18, 6.46],
        [PIER + 0.18, 6.6],
        [PIER + 0.07, 6.72],
        [PIER + 0.07, 6.94],
        [FACE, 7],
      ]
    );
    front.disc(u, 6.02, 0.15, PIER + 0.14, { sides: 8, back: PIER });
    front.disc(u, 5.95, 0.07, PIER + 0.2, { sides: 6, back: PIER });
    shield(front, u);
  }
}

function crown(front: Elevation) {
  const { b } = front;
  const right: Span = [-0.06, LENGTH + 0.06];
  b.use(WHITE);
  patch(front, [0, LENGTH], [ENTABLATURE, 14.5], PIER);
  front.moulding(right, [
    [FACE, ENTABLATURE],
    [PIER + 0.08, ENTABLATURE + 0.02],
    [PIER + 0.08, ENTABLATURE + 0.16],
    [PIER + 0.2, ENTABLATURE + 0.28],
    [PIER + 0.2, ENTABLATURE + 0.34],
    [PIER, ENTABLATURE + 0.38],
  ]);
  front.moulding(right, [
    [PIER, 14.42],
    [PIER + 0.12, 14.46],
    [PIER + 0.2, 14.62],
    [PIER + 0.2, 15.06],
    [PIER + 0.78, 15.07],
    [PIER + 0.78, 15.2],
    [PIER + 0.94, 15.42],
    [PIER + 0.94, TOP],
    [-0.4, TOP + 0.05],
  ]);
  front.row([0.06, LENGTH - 0.06], [14.8, 15.07], PIER + 0.68, 0.57, 0.3, PIER);
}

function street(front: Elevation, glass: PaneBuilder) {
  shops(
    front,
    glass,
    [
      { span: [0.95, 3.9], seed: 3 },
      { span: [4.2, 5.4], door: [4.2, 5.4], seed: 6 },
      { span: [6.9, 10], door: [7.6, 9.3], seed: 8 },
      { span: [11.3, 14.9], door: [11.4, 12.4], seed: 13 },
      { span: [16.4, 19.6], seed: 18 },
      { span: [21, 25.4], door: [21.7, 24.7], seed: 24 },
      { span: [26.9, 32.9], door: [31.5, 32.8], seed: 29 },
    ],
    { foot, top: 2.75, v: FACE, tone: TILES, frame: 0x545454, riser: 0.3 }
  );

  verandah(front, [0, LENGTH], {
    out: 3.12,
    edge: [3.12, 4.02],
    soffit: 3.3,
    from: FACE,
    board: BLACK,
    top: 0x5a5a5a,
    under: 0x6c6c6c,
    rods: [
      ...PIERS.map(([l, r]) => [(l + r) / 2, 6] as const),
      ...BAYS.map(([l, r]) => [(l + r) / 2, 6.1] as const),
    ],
    lamps: BAYS.flatMap(([l, r]) =>
      lights([l, r], 2).map(([p, q]) => (p + q) / 2)
    ),
  });
}

/** The back's steel windows, in pairs of rows along a plain brick wall. */
const BEHIND: Span[] = [
  [4.9, 7],
  [8.3, 10.3],
  [11.7, 13.8],
  [15, 17.2],
  [18.5, 20.9],
  [22.1, 24.3],
  [26, 28.8],
  [30.4, 33.2],
  [34.7, 37.5],
  [38.9, 41.8],
  [43.4, 46.5],
  [48.1, 50.9],
];

function back(wall: Elevation, panes: Panes) {
  const { b } = wall;

  for (const y of [
    [6.8, 8.6],
    [11, 13.2],
  ] satisfies Span[])
    for (const u of BEHIND) {
      steel(wall, panes, { u, y }, { v: 0.09, grid: [4, 3], room: 9 });
      b.use(SHADED);
      wall.block([u[0] - 0.06, u[1] + 0.06], [y[0] - 0.14, y[0]], 0.16);
      b.use(BLACK);

      for (const side of [u[0], u[1]])
        patch(wall, around(side, 0.035), y, 0.11);

      patch(wall, u, [y[1] - 0.03, y[1] + 0.03], 0.11);
    }
}

function create() {
  const b = new ModelBuilder();
  const shown = new PaneBuilder();
  const panes = new Panes();
  const front = new Elevation(b, [16.54, 44.63], [30.39, 13.57]);

  const holes = STOREYS.flatMap(({ y }) =>
    BAYS.map((bay): Opening => ({ u: inset(bay), y }))
  );

  b.use(WHITE);
  front.skin([0, LENGTH], [3.2, ENTABLATURE], FACE, holes, GLASS - 0.02);

  // The ledges each storey stands on, and thin ones round the tiled signs.
  for (const [low, high, out] of [
    [6.3, 6.64, 0.12],
    [9.02, 9.3, 0.07],
    [10.3, 10.56, 0.1],
  ])
    for (const bay of BAYS) bar(front, bay, [low, high], FACE + out, FACE);

  windows(front, panes);
  signs(front);
  piers(front);
  crown(front);
  ends(front, [0, LENGTH], [-1.2, TOP], PIER);
  street(front, shown);
  back(new Elevation(b, [-14, -6.3], [-35.15, 41.2]), panes);

  return { solid: b.build(), glass: allGlass(shown, panes) };
}

export const cSmithDrapers: Civic = {
  id: "c-smith-drapers",
  name: "C. Smith Drapers Building",
  osm: 886363139,
  site: [1748702.6, 5427314.3, 7.3],
  create,
};
