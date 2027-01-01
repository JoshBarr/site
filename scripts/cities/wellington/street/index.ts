import { readFileSync } from "node:fs";
import type { BufferGeometry } from "three/webgpu";
import type { Point } from "../../../../src/components/scene/assets/modelPack";
import type { Detail } from "../../../../src/components/scene/details/types";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { FURNITURE } from "./furniture";
import { stairs } from "./stairs";
import type { Settled } from "./types";

// The central city's stairs, seats, bins, bollards and car park bays, where
// they've been settled (./settle.ts): one mesh of each sort to a block.

const settled: Settled = JSON.parse(
  readFileSync("scripts/cities/wellington/street/settled.json", "utf8")
);

/** Where nothing grows for them, in metres east and north of the origin. */
export const clearingsFor = ({
  things,
  flights,
}: Pick<Settled, "things" | "flights">) => [
  ...things.map(([, e, n]): [number, number, number] => [e, n, 0.9]),
  ...flights.flatMap(({ steps, wide }) =>
    steps
      .filter((_, k) => k % 3 === 0)
      .map(([e, n]): [number, number, number] => [e, n, wide / 2 + 0.5])
  ),
];

export const streetClearings = clearingsFor(settled);

/** Metres a side. */
const BLOCK = 128;

/** How pale a bay's lines are, how wide, and how far off the ground, m. */
const PAINT = 0xc4c4c4;
const LINE = 0.1;
const LIFT = 0.035;

/**
 * How many metres a pixel each sort is drawn up to. There's no plainer mesh of
 * any for further off: they're boxes already, and leaving off what was small
 * only ever saved a twentieth of them.
 */
const LIMITS = { stairs: 0.4, furniture: 0.14, bays: 0.16 };

type Sort = keyof typeof LIMITS;

/** A builder whose next model's turned to face a bearing and stood somewhere. */
export class Standing extends ModelBuilder {
  private place: [x: number, y: number, z: number, cos: number, sin: number] = [
    0, 0, 0, 1, 0,
  ];

  stand([x, y, z]: Point, bearing: number) {
    const turn = (bearing * Math.PI) / 180;
    this.place = [x, y, z, Math.cos(turn), Math.sin(turn)];
  }

  private put = ([x, y, z]: Vec): Vec => {
    const [dx, dy, dz, cos, sin] = this.place;

    return [dx + x * cos - z * sin, dy + y, dz + x * sin + z * cos];
  };

  override triangle(inside: Vec, a: Vec, b: Vec, c: Vec) {
    super.triangle(this.put(inside), this.put(a), this.put(b), this.put(c));
  }
}

function line(b: ModelBuilder, [e, n, f, m, ...heights]: number[]) {
  const long = Math.hypot(f - e, m - n);
  const [x, z] = [((m - n) / long) * (LINE / 2), ((f - e) / long) * (LINE / 2)];
  const last = heights.length - 1;

  const ends = heights.map((y, i): [Vec, Vec] => {
    const [at, up] = [e + ((f - e) * i) / last, n + ((m - n) * i) / last];

    return [
      [at - x, y + LIFT, -(up + z)],
      [at + x, y + LIFT, -(up - z)],
    ];
  });

  for (let i = 1; i < ends.length; i++) {
    const [[a, c], [d, g]] = [ends[i - 1], ends[i]];
    b.quad([a[0], a[1] - 9, a[2]], a, c, g, d);
  }
}

export function streetDetails(origin: Point) {
  const blocks = new Map<string, Standing>();

  const block = (sort: Sort, e: number, n: number) => {
    const key = [sort, Math.floor(e / BLOCK), Math.floor(n / BLOCK)].join("_");
    let own = blocks.get(key);

    if (!own) blocks.set(key, (own = new Standing()));

    return own;
  };

  for (const flight of settled.flights) {
    const [e, n] = flight.steps[0];
    stairs(block("stairs", e, n), flight);
  }

  for (const [kind, e, n, y, facing, size] of settled.things) {
    const own = block("furniture", e, n);
    own.stand([e, y, -n], facing);
    FURNITURE[kind](own, size);
  }

  for (const bay of settled.bays)
    line(block("bays", bay[0], bay[1]).use(PAINT), bay);

  return Array.from(blocks, ([key, own]): [BufferGeometry, Detail] => {
    // SAFETY: the keys are made just above, from a sort and a place.
    const sort = key.split("_")[0] as Sort;

    return [
      own.build(),
      {
        id: "street-" + key,
        name: "street " + sort,
        toggle: "street",
        position: origin,
        limit: LIMITS[sort],
        finish: { type: "paint", roughness: 0.95, doubleSided: true },
      },
    ];
  });
}
