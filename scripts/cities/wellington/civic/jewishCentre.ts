import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Civic } from "./types";

// The Wellington Jewish Community Centre's great square roof: ribbed metal up
// to a steep peak. The council's 2022 block has its shape, and its 2025 aerials
// the lines of its sheets. That's all that's here: it's a private place, and
// the rest is as the council drew it.
//
// Guessed: how far apart the ribs are, and how deep.

const RIB = 0x9c9c9c;
const RIDGE = 0xb0b0b0;

const EAVES: Vec[] = [
  [-35.8, 7, -7.7],
  [-16, 7, 1.3],
  [-7.1, 7, -18.5],
  [-26.9, 7, -27.4],
];

const SHOULDER: Vec[] = [
  [-24.2, 12.2, -12.1],
  [-20.5, 12.2, -10.4],
  [-18.8, 12.2, -14],
  [-22.5, 12.2, -15.7],
];

const PEAK: Vec = [-21.5, 16.75, -13.2];

const mix = (p: Vec, q: Vec, t: number): Vec => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
  p[2] + (q[2] - p[2]) * t,
];

/** A rib on a slope, from low on it to high, that stands up off its sheet. */
function rib(b: ModelBuilder, low: Vec, high: Vec, way: Vec, tall: number) {
  const half = 0.03;

  const [p, q] = [low, high].map((at): Vec[] =>
    [-1, 1].map((side): Vec => [
      at[0] + way[0] * half * side,
      at[1] + 0.02,
      at[2] + way[2] * half * side,
    ])
  );

  const top = (at: Vec): Vec => [at[0], at[1] + tall, at[2]];
  const under: Vec = [PEAK[0], 0, PEAK[2]];

  // Two faces that lean together, as a seam looks from any way off.
  b.quad(under, p[0], q[0], top(high), top(low));
  b.quad(under, p[1], q[1], top(high), top(low));
}

function roof(b: ModelBuilder) {
  EAVES.forEach((l, i) => {
    const j = (i + 1) % 4;
    const [r, m, n] = [EAVES[j], SHOULDER[j], SHOULDER[i]];
    const wide = Math.hypot(r[0] - l[0], r[2] - l[2]);

    const way: Vec = [(r[0] - l[0]) / wide, 0, (r[2] - l[2]) / wide];

    // Each runs straight up its slope, to the shoulder or else to the hip.
    const [from, to] = [n, m].map(
      (at) => ((at[0] - l[0]) * way[0] + (at[2] - l[2]) * way[2]) / wide
    );

    const count = Math.round(wide / 0.9);
    b.use(RIB);

    for (let k = 1; k < count; k++) {
      const t = k / count;

      const high =
        t < from
          ? mix(l, n, t / from)
          : t > to
            ? mix(r, m, (1 - t) / (1 - to))
            : mix(n, m, (t - from) / (to - from));

      rib(b, mix(l, r, t), high, way, 0.07);
    }

    for (let k = 1; k < 4; k++) rib(b, mix(n, m, k / 4), PEAK, way, 0.06);

    b.use(RIDGE);
    b.sides = 6;
    b.cylinder(l, n, 0.1);
    b.cylinder(n, m, 0.1);
    b.cylinder(n, mix(n, PEAK, 0.98), 0.07);
  });
}

export const jewishCentre: Civic = {
  id: "jewishCentre",
  name: "Wellington Jewish Community Centre",
  osm: 251559290,
  site: [1748372.5, 5426746.6, 26.3],
  create: () => {
    const b = new ModelBuilder();
    roof(b);

    return { solid: b.build() };
  },
};
