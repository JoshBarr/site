import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { braced, laps, lean, pipe } from "./abelSmithParts";
import type { Elevation, Span } from "./elevation";
import { footway, fronts } from "./ghuzneeParts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { lamps, returns, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// Santeria, 247 Cuba Street: a low shop painted nearly black, its parapet
// stepped up in the middle, and a pizza oven inside. In 2017 it was another
// pizza place, Heaven.
//
// The council's block is behind it. The parapet's off the council's aerial
// photos (2022), and the verandah, the tiled pier and the varnished timber
// doors off a letting agent's photo of next door (about 2016) and gérard's of
// the building on the other side (2017).
//
// Guessed: how many doors there are along the back of the verandah.

const PAINT = 0x545454;
const CAP = 0xa2a2a2;
const TIMBER = 0x808080;
const TILE = 0x424242;

const LINE: Place[] = [
  [-4.1, -11.4],
  [-10.4, 2.65],
];

const RAISED: Span = [5.05, 10.2];
const WING = 6.35;
const TOP = 7.55;
const REACH = 2.55;

const ground = () => 1.1;

/** The parapet over the verandah: two wings, and the middle a little proud. */
function parapet(wall: Elevation) {
  const { b, length } = wall;
  const [l, r] = RAISED;

  for (const [span, top, v] of [
    [[0, l], WING, 0],
    [[r, length], WING, 0],
    [RAISED, TOP, 0.12],
  ] satisfies [Span, number, number][]) {
    b.use(PAINT);
    wall.block(span, [4.2, top], v, -0.5);
    laps(wall, span, [4.3, top], 0x4c4c4c, { v: v + 0.012, every: 0.52 });
    b.use(CAP);
    wall.block(
      [span[0] - (v && 0.05), span[1] + (v && 0.05)],
      [top - 0.13, top + 0.05],
      v + 0.07,
      -0.55
    );
  }

  returns(wall, PAINT, [0, WING]);
}

/** Flat iron over the tables, on dark posts at the kerb. */
function verandah(wall: Elevation) {
  const { length } = wall;
  lean(wall, [0.05, length - 0.05], {
    high: 4.5,
    low: 4.02,
    reach: REACH,
    iron: 0x8a8a8a,
    rib: 0x808080,
    board: 0x9a9a9a,
    deep: 0.1,
    ends: [true, false],
  });
  wall.b.use(0x484848);
  wall.block([0.05, length - 0.05], [3.72, 3.92], REACH - 0.04, REACH - 0.14);
  wall.b.use(0x444444);
  braced(wall, [0.25, 3.9, 7.6, 11.3, 14.9], REACH - 0.09, ground, 3.74, {
    half: 0.065,
    arm: 0,
  });
  lamps(wall, [0.6, length - 0.6], 3.9, 1.3, 2.4);
}

function shopfront(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;

  // Folding doors, then the bar's window, and a door of its own past that.
  const doors = [1.35, 2.35, 3.5, 4.5].map((u) => ({
    u: [u, u + 0.85] as const,
    door: true,
    across: 1,
    over: 1,
  }));

  shopRow(
    wall,
    glass,
    [
      ...doors,
      { u: [6.1, 7.5], across: 1, over: 2, show: "tables" },
      { u: [7.6, 9], across: 1, over: 2, show: "tables" },
      { u: [9.6, 10.6], door: true, across: 1, over: 1 },
      { u: [11.1, 12.8], across: 1, over: 2, show: "tables" },
      { u: [12.9, 14.6], across: 1, over: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 3.85,
      up: 4.25,
      line: 3.25,
      tone: TILE,
      frame: TIMBER,
      riser: 0.75,
      glow: 0x90,
      seed: 247,
    }
  );

  // Varnished timber round the doors, and tiles on the piers either side.
  b.use(0x747474);

  for (const u of [1.2, 2.2, 3.35, 4.35, 5.35])
    wall.block([u, u + 0.15], [1, 3.95], 0.05);
  wall.block([1.2, 5.5], [3.85, 4], 0.06);

  for (const span of [
    [0.1, 1.15],
    [5.55, 6.05],
    [length - 0.8, length - 0.05],
  ] satisfies Span[])
    laps(wall, span, [1.1, 4], 0x505050, { every: 0.16, wide: 0.02 });
  b.use(0x3e3e3e);
  pipe(wall, 0.16, [0.8, 4.4], 0.04);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  parapet(wall);
  verandah(wall);
  shopfront(wall, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const santeria: Civic = {
  id: "santeria",
  name: "Santeria, 247 Cuba Street",
  osm: 254754238,
  site: [1748565.7, 5426868.4, 14.7],
  gone: [{ outline: footway(LINE, 3.6), high: 4.6 }],
  create,
};
