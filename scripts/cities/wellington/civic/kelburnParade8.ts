import type { Vec } from "../../../../src/components/scene/models/builder";
import { bar } from "./chapelParts";
import { type House, house } from "./kelburnParadeParts";
import type { Civic } from "./types";

// 8 Kelburn Parade: a long, low, pale house of two storeys, with a pale hipped
// roof that steps down behind, a gable to the street at its uphill end, and a
// glass-roofed conservatory across the front.
//
// All of it is modelled. Its plan, its roofs and the windows of three sides are
// off the council's survey of 2022, and the ends of the rafters off a photo of
// the row on Wikimedia Commons (2002). The aerial photo of 2025 shows it the
// same.
//
// Guessed: the conservatory's sides, which are behind bushes, how they meet
// the ground, and how high the slats over the yard on the north side are. The
// back is all behind trees, so it's blank.

const PAINTS = {
  wall: 0xa6a6a6,
  joint: 0x858585,
  trim: 0xc8c8c8,
  roof: 0xb0b0b0,
  rib: 0xa2a2a2,
  cap: 0xbebebe,
  ribs: 0.75,
};

const LOW = -1.8;

function roofs({ hip, slope, cap, gutter, skylight }: House) {
  hip({
    east: [-5.5, 9.25],
    south: [-5.2, 7],
    eave: 5.3,
    ridge: [
      [0.4, 0.95],
      [3.4, 0.95],
    ],
    top: 8.9,
    sides: "nw",
  });

  // Its slope to the street stops at the gable's.
  slope([9.25, -5.2, 5.3], [9.25, 0.85, 5.3], [6, 3.85, 7.3], [3.4, 0.95, 8.9]);
  gutter([9.25, 0.8], [9.25, -5.2], 5.3);
  cap([9.25, -5.2, 5.3], [3.4, 0.95, 8.9]);
  cap([6, 3.85, 7.3], [3.4, 0.95, 8.9]);

  // One slope goes all the way along the uphill side, under three ridges.
  slope(
    [-1, 2.35, 8.07],
    [0.4, 0.95, 8.9],
    [3.4, 0.95, 8.9],
    [9.25, 7, 5.3],
    [-1, 7, 5.3]
  );
  slope([-7, 2.35, 8.07], [-1, 2.35, 8.07], [-1, 7, 5.3], [-7, 7, 5.3]);
  slope([-12.8, 2.97, 7.65], [-7, 2.97, 7.7], [-7, 7, 5.3], [-16.6, 7, 5.3]);
  gutter([-16.6, 7], [9.2, 7], 5.3);

  slope(
    [-1, 2.35, 8.07],
    [-6.4, 2.35, 8.07],
    [-9.95, -1.95, 5.4],
    [-5, -1.95, 5.4]
  );
  slope([-6.4, 2.35, 8.07], [-9.95, -1.95, 5.4], [-9.95, 2.35, 5.4]);
  gutter([-5.2, -1.95], [-9.95, -1.95], 5.4);
  slope(
    [-12.8, 2.97, 7.65],
    [-6.5, 2.97, 7.65],
    [-6.5, -0.5, 5.4],
    [-16.6, -0.5, 5.4]
  );
  gutter([-9.6, -0.5], [-16.6, -0.5], 5.4);
  slope([-12.8, 2.97, 7.65], [-16.6, -0.5, 5.35], [-16.6, 7, 5.35]);
  gutter([-16.6, -0.5], [-16.6, 7], 5.35);
  cap([-6.4, 2.35, 8.07], [-1, 2.35, 8.07]);
  cap([-12.8, 2.97, 7.67], [-7, 2.97, 7.67]);

  for (const [east, south, size] of [
    [0.4, -3.6, 0.55],
    [1.5, -3.6, 0.55],
    [4.6, -3.3, 0.6],
    [-2.5, -3.6, 0.35],
  ]) {
    const y = (s: number) => 8.9 - (0.95 - s) * 0.585;
    const [n, s] = [south - size, south + size];

    skylight(
      [east - 0.32, n, y(n)],
      [east + 0.32, n, y(n)],
      [east + 0.32, s, y(s)],
      [east - 0.32, s, y(s)]
    );
  }
}

function street({ b, front, wall, window, gable }: House) {
  const e = front(8.8);
  const attic = { u: [-4.35, -2.75], y: [4.65, 5.75] } as const;
  const middle = { u: [-0.2, 1.4], y: [4.3, 5.1] } as const;
  const end = { u: [2.15, 3.45], y: [4.3, 5.1] } as const;
  const low = { u: [-5.45, -4.35], y: [1.3, 2.9] } as const;

  wall(e, [-6.25, 4.8], [LOW, 5.5], { holes: [attic, middle, end, low] });
  window(e, attic, { lights: 3 });
  window(e, middle, { lights: 2 });
  window(e, end, { lights: 2, rails: [4.82] });
  window(e, low, { lights: 2 });

  gable(e, {
    middle: -3.85,
    top: 7.3,
    eaves: [
      [-7, 5.3],
      [-0.85, 5.4],
    ],
    out: 0.42,
    back: [2.8, 2.8, -0.42],
    wall: [-6.25, -1.2, 5.45],
    holes: [attic],
  });

  // The ends of the rafters.
  b.use(PAINTS.trim);
  e.row([-0.7, 4.7], [5.2, 5.32], 0.38, 0.55, 0.07, 0);
}

/** Panes in white bars, hipped at both ends. */
function conservatory(made: House) {
  const { b, at, front, north, south, wall, window } = made;
  const [n, s, near, far] = [-2.9, 4.2, 8.85, 11.75];
  const [eave, top] = [2.6, 3.9];
  const [ridge, first, last] = [9.95, -0.95, 2.1];

  const spots: Vec[][] = [
    [
      [far, n, eave],
      [far, s, eave],
      [ridge, last, top],
      [ridge, first, top],
    ],
    [
      [near, n, eave],
      [far, n, eave],
      [ridge, first, top],
    ],
    [
      [near, s, eave],
      [far, s, eave],
      [ridge, last, top],
    ],
    [
      [near, n, eave],
      [near, s, eave],
      [ridge, last, top],
      [ridge, first, top],
    ],
  ];

  b.use(0x565656, 0x1c1c1c);

  for (const corners of spots)
    b.polygon(
      at(10.2, 0.6, 1),
      corners.map((p) => at(...p))
    );

  b.use(PAINTS.trim);

  const rod = (p: Vec, q: Vec, half = 0.035) =>
    bar(b, at(...p), at(...q), half, [1, 0]);

  rod([ridge, first, top], [ridge, last, top], 0.05);

  for (const [corner, end] of [
    [n, first],
    [s, last],
  ]) {
    rod([far, corner, eave], [ridge, end, top], 0.05);
    rod([(far + ridge) / 2 + 0.45, corner, eave], [ridge, end, top]);
    rod([ridge - 0.3, corner, eave], [ridge, end, top]);
  }

  for (let i = 0; i < 6; i++) {
    const t = first + ((last - first) * i) / 5;
    rod([far, t, eave], [ridge, t, top]);
  }

  const face = front(far);
  const across = { u: [-s + 0.12, -n - 0.12], y: [0.55, 2.4] } as const;
  wall(face, [-s, -n], [LOW, 2.6], { every: 0 });
  window(face, across, { lights: 7, rails: [1.95] });

  for (const [e, l, r] of [
    [north(n), -far, -near],
    [south(s), near, far],
  ] as const) {
    wall(e, [l, r], [LOW, 2.6], { every: 0 });
    window(
      e,
      { u: [l + 0.12, r - 0.12], y: [0.55, 2.4] },
      { lights: 3, rails: [1.95], sill: false }
    );
  }
}

function sides({ b, north, south, back, wall, window }: House) {
  const by6 = north(-4.8);
  const tall = { u: [-8.2, -7.25], y: [0.8, 2.8] } as const;
  const high = { u: [-6.95, -5.95], y: [4.45, 4.85] } as const;
  const mid = { u: [-5.2, -4.2], y: [3.35, 3.75] } as const;

  wall(by6, [-8.8, 5.1], [LOW, 5.5], { holes: [tall, high, mid], every: 0.4 });
  window(by6, tall, { lights: 2 });
  window(by6, high, { slim: true });
  window(by6, mid, { slim: true });

  wall(north(-1.5), [5.1, 9.6], [LOW, 5.65], { every: 0.5 });
  wall(north(-0.1), [9.6, 16.2], [LOW, 5.5], { every: 0.5 });
  wall(back(-16.2), [-0.1, 6.3], [LOW, 5.55], { every: 0.5 });
  wall(back(-9.6), [-1.5, -0.1], [LOW, 5.5], { every: 0 });
  wall(back(-5.1), [-4.8, -1.5], [LOW, 5.5], { every: 0.5 });

  const by10 = south(6.25);
  const stairs = { u: [6.95, 7.6], y: [1.4, 3.9] } as const;
  const eaves = { u: [2.6, 3.4], y: [4.5, 5.1] } as const;
  wall(by10, [-16.2, 8.8], [LOW, 5.55], { holes: [stairs, eaves], every: 0.4 });
  window(by10, stairs, { rails: [2.2, 3.05] });
  window(by10, eaves, { lights: 2 });

  // White slats over the yard.
  const yard = north(-1.6);
  b.use(PAINTS.trim);

  for (const u of [5.25, 7.65])
    yard.block([u, u + 0.1], [LOW, 2.7], 2.2, 2.1, "upright");

  yard.block([5.1, 7.9], [2.7, 2.86], 2.2, 2.1);

  for (let u = 5.2; u < 7.9; u += 0.42)
    yard.block([u, u + 0.09], [2.86, 2.96], 2.35, 0);
}

export const kelburnParade8: Civic = {
  id: "kelburn-parade-8",
  name: "8 Kelburn Parade",
  osm: 650813867,
  site: [1748097.8, 5427874.9, 80.6],
  instead: "building",

  create() {
    const made = house(-26.9, PAINTS);

    for (const part of [roofs, street, conservatory, sides]) part(made);

    return made.finish();
  },
};
