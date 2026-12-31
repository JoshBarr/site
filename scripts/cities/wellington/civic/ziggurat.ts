import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { awning } from "./courtenayParts";
import type { Opening, Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { returns, shopRow } from "./upperCubaParts";
import { sashes } from "./cubaParts";
import type { Civic } from "./types";

// Ziggurat, a vintage clothes shop at 144 Cuba Street: a plain cream front of
// two storeys with two wide low windows, next to the little shop on the
// corner that has the gable.
//
// The council's block is behind it, with its roof and its verandah, which
// carries on over the corner shop. All of it's from the council's aerial
// photos (2022 and 2025), as there's no photo of it from the street to be had.
//
// Guessed: how the shop under the verandah is split, from what it says of
// itself (vintage on one side, new clothes on the other).

const LINE: Place[] = [
  [7.143, 8.332],
  [10.486, 1.119],
];

const CREAM = 0xa0a0a0;
const EDGE = 0x8c8c8c;
const PALE = 0xacacac;

const VERANDAH: Span = [3.64, 4.24];
const REACH = 2.52;
const TOP = 9.5;

const WINDOWS: Opening[] = [
  { u: [1.42, 3.06], y: [5.62, 6.64] },
  { u: [5.36, 6.88], y: [5.62, 6.64] },
];

const ground = (u: number) => -u * 0.025;

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;
  const all: Span = [0, length];
  b.use(CREAM);
  wall.skin(all, [VERANDAH[0], TOP], 0, WINDOWS, -0.24);
  returns(wall, CREAM, [-0.8, TOP]);

  for (const [i, hole] of WINDOWS.entries()) {
    const [l, r] = hole.u;
    sashes(wall, glass, hole, {
      v: -0.15,
      paint: 0xb8b8b8,
      meet: 0,
      across: 2,
      lit: i,
      glow: 0x78,
    });
    b.use(PALE);
    wall.block([l - 0.1, r + 0.1], [hole.y[0] - 0.12, hole.y[0]], 0.1);
    b.use(EDGE);
    wall.block([l - 0.06, r + 0.06], [hole.y[1], hole.y[1] + 0.05], 0.05);
  }

  // The party walls' ends, a joint in the plaster, and the parapet's cap.
  b.use(EDGE);

  for (const u of [
    [0, 0.2],
    [length - 0.2, length],
  ] satisfies Span[])
    wall.block(u, [VERANDAH[1], TOP], 0.04, 0, "upright");
  patch(wall, all, around(7.72, 0.02), 0.006);
  b.use(PALE);
  wall.block([-0.02, length + 0.02], [TOP - 0.02, TOP + 0.12], 0.08, -0.4);

  shopRow(
    wall,
    glass,
    [
      { u: [0.35, 2.3], across: 1, over: 2 },
      { u: [2.45, 3.4], door: true, over: 1 },
      { u: [3.9, 4.85], door: true, over: 1 },
      { u: [5, length - 0.35], across: 2, over: 3 },
    ],
    {
      foot: ground,
      top: 3.1,
      up: VERANDAH[0],
      line: 2.5,
      tone: 0x686868,
      frame: 0x3e3e3e,
      riser: 0.35,
      seed: 144,
    }
  );
  awning(wall, [0.02, length + 0.1], {
    slab: VERANDAH,
    out: REACH - 0.14,
    tone: 0xb4b4b4,
    lamps: [1.4, 4, 6.6],
  });

  return { solid: b.build(), glass: glass.build() };
}

export const ziggurat: Civic = {
  id: "ziggurat",
  name: "Ziggurat",
  osm: 1027605025,
  site: [1748645.8, 5427130.9, 10.5],
  create,
};
