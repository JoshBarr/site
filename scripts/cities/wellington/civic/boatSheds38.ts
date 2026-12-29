import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  apron,
  behind,
  clerestory,
  DARK,
  doors,
  endWall,
  gables,
  hood,
  lamp,
  type Line,
  panels,
  recessed,
  RED,
  roofs,
  streetWall,
  WHITE,
  YELLOW,
} from "./boatShedParts";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The third and widest row of boat sheds at Clyde Quay, by the jetty: twelve
// low white gables with dark edges, blue doors with red panels beside the even
// numbers and yellow beside the odd, and white posts that stand up out of the
// gutters. The wall behind bends with Oriental Parade.
//
// All of it is modelled, as the council's block is one box with a flat lid. Its
// plan is that block's. The front is off Michael Coghlan's photos of 2016, one
// of them square on to number 46, with the doors' places off the council's
// aerial photos of 2022. The roofs are off the aerial photos of 2025, by when
// all but a strip along each ridge had been painted white.
//
// Guessed: that the wall on the street is of brick as the other rows' are, and
// the numbers but for 46, which are counted from it.

const GROUND = -0.8;
const HEAD = 1.4;
const HOOD = 1.57;
const VALLEY = 1.74;
const PEAK = 2.66;
const TOP = 2.52;

const FRONT: [Place, Place] = [
  [22.7, -11.05],
  [-37.7, -1.35],
];

/** The wall on the street, from its east end. */
const STREET: Place[] = [
  [27.05, -2.6],
  [16.3, 1.6],
  [6.8, 4.2],
  [-2.3, 5.55],
  [-12.9, 6.75],
  [-36.85, 8.15],
];

/** The middle of each pair of doors, from 49 at the east end down to 38. */
const MIDDLES = [
  2.58, 7.62, 12.65, 17.68, 22.8, 27.85, 32.92, 37.98, 43.04, 48.12, 53.25,
  58.35,
];

const DOOR = 3.05;
const PANEL: Span = [-0.45, 1.2];

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const e = new Elevation(b, ...FRONT);
  const end = e.length;
  const line = (u: number): Line => ({ u, back: behind(e, u, STREET) });

  const valleys: Line[] = [
    { u: 0, back: STREET[0] },
    ...MIDDLES.slice(1).map((u, i) => line((u + MIDDLES[i]) / 2)),
    { u: end, back: STREET[STREET.length - 1] },
  ];

  const ridges = MIDDLES.map(line);

  roofs(b, e, {
    valleys,
    ridges,
    street: STREET,
    low: VALLEY,
    high: PEAK,
    back: TOP - 0.04,
    out: 0.16,
    paint: [0xbcbcbc, 0xb0b0b0],
    cap: [0x686868, 0.25],
  });
  gables(e, valleys, ridges, [VALLEY, PEAK], [[DARK, 0.17, 0.17]]);

  const holes: Opening[] = [];
  const red: Span[] = [];
  const yellow: Span[] = [];

  MIDDLES.forEach((u, i) => {
    holes.push({ u: [u - DOOR / 2, u + DOOR / 2], y: [GROUND, HEAD] });

    // Its own two panels, less any there isn't room for at an end.
    const from = DOOR / 2 + 0.17;

    for (const span of [
      [u - from - 0.7, u - from],
      [u + from, u + from + 0.7],
    ] satisfies Span[])
      if (span[0] > 0.1 && span[1] < end - 0.1)
        (i % 2 ? red : yellow).push(span);
  });

  recessed(
    e,
    end,
    [GROUND - 1.6, VALLEY],
    [...holes, ...[...red, ...yellow].map((u): Opening => ({ u, y: PANEL }))]
  );
  panels(e, red, PANEL, RED);
  panels(e, yellow, PANEL, YELLOW);

  MIDDLES.forEach((u, i) => {
    doors(e, u, DOOR, [GROUND, HEAD], String(49 - i));
    hood(e, [u - 1.6, u + 1.6], HEAD + 0.01, 0.18);
    clerestory(e, glass, { u: [u - 0.8, u + 0.8], y: [HOOD + 0.04, 2.02] }, 4);
    b.use(0x909090);
    strip(e, [u - 0.11, u + 0.11], [PEAK - 0.34, PEAK - 0.22], 0.01);

    if (i % 2 === 0) lamp(e, u, HEAD + 0.07);
  });

  // The posts that cover where the gutters come through.
  b.use(WHITE);

  for (const { u } of valleys.slice(1, -1))
    e.block([u - 0.06, u + 0.06], [HEAD + 0.03, 2.12], 0.27, 0.15);

  for (const { u } of valleys.slice(1, -1))
    e.face(
      [
        [u - 0.06, HEAD + 0.03, 0.15],
        [u + 0.06, HEAD + 0.03, 0.15],
        [u + 0.06, 2.12, 0.15],
        [u - 0.06, 2.12, 0.15],
      ],
      [0, 0, -1]
    );

  endWall(b, STREET[0], FRONT[0], TOP - 0.25);
  endWall(b, FRONT[1], STREET[STREET.length - 1], TOP - 0.25);

  const street = STREET.toReversed();
  street
    .slice(1)
    .forEach((to, i) => streetWall(b, street[i], to, TOP, i ? [0] : [0.2, 12]));
  apron(e, [0, end], GROUND, [2.5, -1.2]);

  return { solid: b.build(), glass: glass.build() };
}

export const boatSheds38: Civic = {
  id: "boat-sheds-38",
  name: "Clyde Quay Boat Sheds 38 to 49",
  osm: 256922705,
  site: [1749771.8, 5427353.4, 2],
  instead: "building",
  create,
};
