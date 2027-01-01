import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { PARK } from "./park";

// Street furniture, as plain as it can be and still be told apart from across
// the road. Each stands at the origin on the ground, facing north (-z), in
// metres; their sizes are the usual ones and not measured off any here.

const STEEL = 0x3c3c3c;
const DARK = 0x2e2e2e;
const SLAT = 0x7c7c7c;
const PALE = 0xa2a2a2;
const PLINTH = 0x8f8f8f;

const box = (
  b: ModelBuilder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number
) => b.box([x - w / 2, y, z - d / 2], [x + w / 2, y + h, z + d / 2]);

/** A tapering round post: rings of height and radius. */
const turned = (
  b: ModelBuilder,
  sides: number,
  rings: [y: number, r: number][]
) =>
  b.loft(
    rings.map(([y, r]) =>
      Array.from({ length: sides }, (_, i): Vec => {
        const turn = ((i + 0.5) * 2 * Math.PI) / sides;

        return [Math.cos(turn) * r, y, Math.sin(turn) * r];
      })
    )
  );

function bench(b: ModelBuilder, size: number) {
  b.use(STEEL);

  for (const x of [-0.7, 0.7]) box(b, x, 0, 0, 0.07, 0.42, 0.42);
  b.use(SLAT);

  for (const z of [-0.17, 0, 0.17]) box(b, 0, 0.42, z, 1.8, 0.05, 0.14);

  if (!size) return;
  b.use(STEEL);

  for (const x of [-0.7, 0.7]) box(b, x, 0.42, 0.25, 0.06, 0.42, 0.05);
  b.use(SLAT);

  for (const y of [0.56, 0.72]) box(b, 0, y, 0.215, 1.8, 0.12, 0.04);
}

function bin(b: ModelBuilder) {
  b.use(STEEL);
  box(b, 0, 0, 0, 0.58, 0.98, 0.58);
  b.use(DARK);
  box(b, 0, 0.98, 0.04, 0.5, 0.2, 0.44);
  b.use(SLAT);
  box(b, 0, 1.18, 0, 0.62, 0.06, 0.62);
}

/** Hoops in a row along the kerb, end on to it. */
function racks(b: ModelBuilder, hoops: number) {
  b.use(PALE);
  b.sides = 5;

  for (let i = 0; i < hoops; i++) {
    const x = (i - (hoops - 1) / 2) * 0.9;

    const bend: Vec[] = [
      [x, 0, -0.38],
      [x, 0.66, -0.38],
      [x, 0.8, -0.24],
      [x, 0.8, 0.24],
      [x, 0.66, 0.38],
      [x, 0, 0.38],
    ];

    for (let k = 1; k < bend.length; k++)
      b.cylinder(bend[k - 1], bend[k], 0.027);
  }
}

function post(b: ModelBuilder) {
  b.use(DARK);
  box(b, 0, 0, 0, 0.44, 0.16, 0.44);
  b.use(0x4a4a4a);
  box(b, 0, 0.16, 0, 0.52, 1.04, 0.5);
  b.use(DARK);
  box(b, 0, 0.96, -0.255, 0.34, 0.05, 0.02);
  b.use(0x565656);
  box(b, 0, 1.2, 0, 0.58, 0.1, 0.56);
}

/** A glazed box on three sides, open at the front. */
function phone(b: ModelBuilder) {
  b.use(STEEL);

  for (const x of [-0.42, 0.42])
    for (const z of [-0.42, 0.42]) box(b, x, 0, z, 0.06, 2.2, 0.06);

  for (const y of [0.25, 1.15]) {
    box(b, 0, y, 0.42, 0.8, 0.05, 0.04);

    for (const x of [-0.42, 0.42]) box(b, x, y, 0, 0.04, 0.05, 0.8);
  }

  b.use(0x525252);
  box(b, 0, 2.2, 0, 0.96, 0.18, 0.96);
  b.use(DARK);
  box(b, 0, 0.95, 0.32, 0.34, 0.6, 0.14);
}

function fountain(b: ModelBuilder) {
  b.use(STEEL);
  box(b, 0, 0, 0.05, 0.22, 0.86, 0.26);
  b.use(PALE);
  box(b, 0, 0.86, -0.02, 0.32, 0.07, 0.42);
}

function table(b: ModelBuilder) {
  b.use(SLAT);
  box(b, 0, 0.72, 0, 1.8, 0.05, 0.75);

  for (const z of [-0.72, 0.72]) box(b, 0, 0.43, z, 1.8, 0.05, 0.28);
  b.use(STEEL);

  for (const x of [-0.62, 0.62]) {
    box(b, x, 0, 0, 0.08, 0.72, 0.1);
    box(b, x, 0.37, 0, 0.08, 0.06, 1.6);
  }
}

function flagpole(b: ModelBuilder, high: number) {
  b.use(PLINTH);
  turned(b, 8, [
    [0, 0.2],
    [0.12, 0.2],
  ]);
  b.use(0xb0b0b0);
  turned(b, 6, [
    [0.12, 0.07],
    [high, 0.035],
  ]);
  turned(b, 6, [
    [high, 0.03],
    [high + 0.07, 0.085],
    [high + 0.16, 0.02],
  ]);
}

function cabinet(b: ModelBuilder) {
  b.use(PLINTH);
  box(b, 0, 0, 0, 1.3, 0.1, 0.5);
  b.use(0x5c5c5c);
  box(b, 0, 0.1, 0, 1.2, 1.25, 0.42);
}

/** A poster drum, with nothing on it. */
function column(b: ModelBuilder) {
  b.use(DARK);
  turned(b, 16, [
    [0, 0.62],
    [0.22, 0.62],
  ]);
  b.use(0x8a8a8a);
  turned(b, 16, [
    [0.22, 0.56],
    [2.5, 0.56],
  ]);
  b.use(DARK);
  turned(b, 16, [
    [2.5, 0.64],
    [2.62, 0.64],
    [2.84, 0.2],
  ]);
}

function bollard(b: ModelBuilder) {
  b.use(STEEL);
  turned(b, 7, [
    [0, 0.085],
    [0.84, 0.085],
    [0.9, 0.05],
  ]);
  b.use(0xb8b8b8);
  turned(b, 7, [
    [0.66, 0.09],
    [0.73, 0.09],
  ]);
}

type Maker = (b: ModelBuilder, size: number) => void;

/** What goes up for each kind of thing that's mapped. */
export const FURNITURE = {
  ...PARK,
  bench,
  bin,
  racks,
  post,
  phone,
  fountain,
  table,
  flagpole,
  cabinet,
  column,
  bollard,
} satisfies Record<string, Maker>;

export type FurnitureKind = keyof typeof FURNITURE;
