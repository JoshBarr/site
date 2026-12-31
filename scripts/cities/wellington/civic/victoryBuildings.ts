import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { awning, clearOf, returned, skyline, SUNK } from "./courtenayParts";
import { sashes, shops, turned } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { widthOf } from "./letters";
import { around, lights, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { hanging } from "./shopParts";
import { wire } from "./teAroParts";
import type { Civic } from "./types";

// Victory Buildings on Courtenay Place (1919): four bays, each with an arched
// parapet, a winged globe under it and tall white casements, and lamps on
// iron brackets between them.
//
// It's off Alixun's street photos (Panoramax, 2025), with its heights off the
// council's textured survey of 2022. The council's block and its verandah's
// slab are behind it.
//
// Guessed: all of the street floor, which is in deep shade in every photo,
// how high the arches go, as the survey cut them off, and whether the lamps
// still light.

const WALL = 0x8a8a8a;
const PIER = 0x808080;
const RAISED = 0x969696;
const STAIN = 0x767676;
const WHITE = 0xb4b4b4;
const IRON = 0x464646;
const BOARD = 0x9a9a9a;

const BAY = 4.93;
const WIDE = 19.65;
const PIERS = [0.26, BAY, BAY * 2, BAY * 3, WIDE - 0.26];
const PANES: Span = [5.2, 7.08];

/** How far up an arch is, `off` from its middle, with `half` its half-width. */
const arch = (off: number, half: number, spring: number, rise: number) =>
  spring +
  rise * Math.sqrt(Math.max(0, 1 - (off / half) ** 2 * 0.92)) -
  rise * Math.sqrt(0.08);

const arching = (
  middle: number,
  half: number,
  spring: number,
  rise: number,
  steps = 12
) =>
  Array.from({ length: steps + 1 }, (_, i): Span => {
    const off = -half + (2 * half * i) / steps;

    return [middle + off, arch(off, half, spring, rise)];
  });

/** A globe with a wing to each side of it. */
function winged(front: Elevation, u: number, y: number) {
  const { b } = front;
  b.use(IRON);
  front.disc(u, y, 0.2, 0.16, { sides: 9, back: 0 });
  b.use(0x5c5c5c);
  front.disc(u, y, 0.12, 0.18, { sides: 7 });
  b.use(IRON);

  for (const side of [-1, 1]) {
    front.shape(
      [
        [u + side * 0.16, y - 0.06],
        [u + side * 0.52, y - 0.12],
        [u + side * 0.78, y - 0.05],
        [u + side * 0.56, y + 0.08],
        [u + side * 0.16, y + 0.16],
      ],
      0.09
    );
    front.disc(u + side * 0.3, y - 0.17, 0.08, 0.1, { sides: 6, back: 0 });
  }
}

/** A letter at a time, up and over with the arch. */
function curved(front: Elevation, middle: number, text: string) {
  const wide = 2.5;
  const size = wide / widthOf(text);
  front.b.use(0x565656);

  [...text].forEach((letter, i) => {
    const from = widthOf(text.slice(0, i)) * size;
    const to = widthOf(text.slice(0, i + 1)) * size;
    const off = (from + to - wide) / 2;
    front.letters(
      letter,
      [middle + off, 7.6 + 0.26 * (1 - (off / (wide / 2)) ** 2), 0.012],
      Math.min(size, 0.36),
      { depth: 0.02, weight: 0.16, flat: true }
    );
  });
}

function bays(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  const holes: Opening[] = [];

  for (let i = 0; i < 4; i++) {
    const middle = BAY * (i + 0.5);

    for (const off of [-1.08, 1.08])
      holes.push({ u: around(middle + off, 0.9), y: PANES });
  }

  b.use(WALL);
  front.skin([0, WIDE], [4.3, 8.9], 0, holes, -0.24);

  holes.forEach((hole, i) => {
    lights(hole.u, 3, 0.12).forEach((u) =>
      sashes(
        front,
        glass,
        { u, y: hole.y },
        {
          v: SUNK,
          paint: WHITE,
          meet: 0,
          grid: [2, 4],
          lit: 0.4,
          frame: 0.05,
          seed: Math.floor(i / 2) * 7 + 3,
        }
      )
    );
    b.use(WHITE);

    for (const share of [1, 2])
      front.block(
        around(hole.u[0] + (share * (1.8 + 0.12)) / 3 - 0.06, 0.06),
        hole.y,
        -0.04,
        SUNK,
        "upright"
      );
    front.block(
      [hole.u[0] - 0.08, hole.u[1] + 0.08],
      [hole.y[0] - 0.13, hole.y[0]],
      0.1
    );
  });

  b.use(STAIN);
  patch(front, [0, WIDE], [4.35, 4.95], 0.008);

  for (let i = 0; i < 4; i++) {
    const middle = BAY * (i + 0.5);
    const half = BAY / 2 - 0.2;
    const line = arching(middle, half, 9.05, 0.72, 14);
    b.use(WALL);
    skyline(front, line, 8.9, 0, -0.34);
    b.use(STAIN);
    front.band(line, 0.07, 0.03, -0.37);
    b.use(RAISED);
    front.band(
      arching(middle, half - 0.32, 7.35, 1.62, 12),
      0.05,
      0.035,
      0,
      true
    );
    winged(front, middle, 8.5);
  }

  curved(front, BAY * 1.5, "VICTORY");
  curved(front, BAY * 2.5, "BUILDINGS");
}

function piers(front: Elevation) {
  const { b } = front;

  for (const [i, u] of PIERS.entries()) {
    const half = i % 4 ? 0.3 : 0.26;
    b.use(PIER);
    front.block(around(u, half), [4.3, 9.55], 0.12, -0.36);
    b.use(STAIN);
    front.block(around(u, half + 0.04), [9.55, 9.63], 0.17, -0.4);

    // An iron bracket, and the lamp on it.
    b.use(IRON);
    front.block(around(u, 0.09), [7.2, 8], 0.16, 0.12);
    front.block(around(u, 0.04), [7.86, 7.95], 0.46, 0.12);
    front.block(around(u, 0.05), [7.72, 7.9], 0.47, 0.37);
    front.disc(u, 7.72, 0.12, 0.2, { sides: 7, back: 0.12 });
    b.use(0x8c8c8c, 0x787878);
    turned(
      front,
      [u, 0.42],
      [
        [7.3, 0.05],
        [7.36, 0.13],
        [7.5, 0.18],
        [7.64, 0.13],
        [7.73, 0.06],
      ],
      [-1, -0.62, 0, 0.62, 1]
    );
  }

  b.use(WHITE);

  for (const u of [0.05, WIDE - 0.62])
    wire(b, front.at([u, 8.6, 0.2]), front.at([u, 4.45, 0.2]), 0.05);
}

function street(front: Elevation, glass: PaneBuilder) {
  const { b } = front;
  shops(
    front,
    glass,
    [0, 1, 2, 3].map((i) => ({
      span: [BAY * i + 0.5, BAY * (i + 1) - 0.4] as const,
      door:
        i % 2
          ? ([BAY * i + 0.7, BAY * i + 2.1] as const)
          : ([BAY * i + 2.9, BAY * i + 4.3] as const),
      over: 4,
      seed: 21 + i * 6,
    })),
    {
      foot: () => -0.2,
      top: 3.3,
      tone: 0x606060,
      frame: IRON,
      riser: 0.55,
      transom: 0.7,
      back: SUNK - 0.05,
    }
  );
  b.use(0x747474);

  for (const u of PIERS)
    front.block(around(u, 0.28), [-0.7, 3.95], 0.08, 0, "upright");

  // Pale boards along the verandah's edge.
  awning(front, [-0.18, 20.44], {
    slab: [4.02, 4.38],
    board: [3.72, 4.42],
    out: 3.75,
    tone: BOARD,
    lamps: [2.5, 7.4, 12.3, 17.3],
    stays: PIERS.flatMap((u, i) => [
      [u, 6.9] as const,
      ...(i < 4 ? [[u + BAY / 2, 6.6] as const] : []),
    ]),
    stay: 0x545454,
  });
  b.use(0x808080);

  for (const y of [3.87, 4.05, 4.23])
    patch(front, [-0.18, 20.44], around(y, 0.012), 3.826);

  // The pool hall's sign, square to the wall.
  b.use(0xa2a2a2);
  hanging(front, 19.2, [1.6, 3.5], [3, 3.55], 0.06);
}

export const victoryBuildings: Civic = {
  id: "victory-buildings",
  name: "Victory Buildings",
  osm: 258024513,
  site: [1749103.3, 5427185.9, 2.7],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const front = clearOf(b, [-18.76, 11.39], [-0.91, 19.61]);
    bays(front, glass);
    piers(front);
    street(front, glass);
    b.use(WALL);
    returned(front, [-0.7, 9.05]);

    return { solid: b.build(), glass: glass.build() };
  },
};
