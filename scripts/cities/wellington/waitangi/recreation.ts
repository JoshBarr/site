import { icosphere } from "../../../../src/components/scene/trees/icosphere";
import { random } from "../../../../src/components/scene/random";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { fingers, type Ground, type Point } from "./plan";

const steel = 0x484848,
  timber = 0x858585,
  concrete = 0xacacac,
  white = 0xeeeeee;

// A straight run of boards, split into short sections so the long ramps
// follow the grade rather than disappearing into the banks.
function boards(
  model: ModelBuilder,
  ground: Ground,
  [x, z]: Point,
  [u, v]: Point,
  width: number
) {
  const length = Math.hypot(u - x, v - z);

  const dx = (u - x) / length,
    dz = (v - z) / length;

  const at = (d: number, s: number): Vec => {
    const a = x + d * dx - s * dz,
      b = z + d * dz + s * dx;

    return [a, ground(a, b) + 0.19, b];
  };

  const bottom = ([x, y, z]: Vec): Vec => [x, y - 0.16, z];
  const count = Math.ceil(length / 0.42);

  for (let i = 0; i < count; i++) {
    const a = (i * length) / count,
      b = ((i + 1) * length) / count - 0.025;

    const left = at(a, -width / 2),
      right = at(a, width / 2);

    const endLeft = at(b, -width / 2),
      endRight = at(b, width / 2);

    const inside: Vec = [
      (left[0] + endRight[0]) / 2,
      (left[1] + endRight[1]) / 2 - 0.08,
      (left[2] + endRight[2]) / 2,
    ];

    // Only the top, outside edges and ends of the run are exposed.
    model.use(i % 4 ? timber : 0x777777);
    model.quad(inside, left, right, endRight, endLeft);
    model.quad(inside, left, endLeft, bottom(endLeft), bottom(left));
    model.quad(inside, right, endRight, bottom(endRight), bottom(right));

    if (i === 0) model.quad(inside, left, right, bottom(right), bottom(left));

    if (i === count - 1)
      model.quad(inside, endLeft, endRight, bottom(endRight), bottom(endLeft));
  }
}

// The grove is part of the regular tree tiles (scripts/trees/build_trees.py).
function streamEdge(model: ModelBuilder, ground: Ground) {
  const { points, faces } = icosphere(0);
  let seed = 3733;

  function stone(x: number, y: number, z: number, r: number, h: number) {
    const centre: Vec = [x, y, z];

    const vertices = points.map(([a, b, c]): Vec => {
      const k = 0.86 + 0.27 * random(seed++);

      return [x + r * k * a, y + h * k * b, z + r * k * c];
    });

    for (const [a, b, c] of faces)
      model.triangle(centre, vertices[a], vertices[b], vertices[c]);
  }

  for (let i = 0; i < 120; i++) {
    const z = 531 + random(seed++) * 16,
      x = 344 + (z - 531) * 0.13 + random(seed++) * 2;

    const r = 0.18 + random(seed++) * 0.52;
    model.use([0x676767, 0x888888, 0x555555][i % 3]);
    stone(x, ground(x, z) + 0.03, z, r, r * 0.72);
  }

  // Stepping stones and the low propeller in the gravel garden.
  for (let j = 0; j < 20; j++) {
    const x = 352.7 + j * 0.12,
      z = 562 + j * 0.84,
      y = ground(x, z) + 0.17;

    model
      .use(0x959595)
      .box([x - 0.79, y - 0.21, z - 0.22], [x + 0.79, y, z + 0.22]);
  }

  const y = ground(355.7, 563.4);
  model
    .use(0x535353)
    .cylinder([355.7, y, 563.4], [355.7, y + 0.87, 563.4], 0.22);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;

    const p = (r: number, w: number, h: number): Vec => [
      355.7 + Math.cos(a) * r - Math.sin(a) * w,
      y + h,
      563.4 + Math.sin(a) * r + Math.cos(a) * w,
    ];

    model.slab(
      [
        p(0, 0, 0.42),
        p(0.94, -0.33, 0.22),
        p(1.24, 0.1, 0.45),
        p(0.94, 0.49, 0.65),
        p(0.43, 0.34, 0.59),
      ],
      [0, -0.065, 0]
    );
  }
}

export function createRecreation(ground: Ground, coarse = false) {
  const model = new ModelBuilder();
  model.sides = coarse ? 3 : 6;

  const post = (x: number, z: number, h: number, r: number) => {
    const y = ground(x, z);
    model.cylinder([x, y - 0.3, z], [x, y + h, z], r);
  };

  // Half court on the street edge, in the frame of the painted key.
  const court = (s: number, d: number, h: number): Vec => [
    404 + 0.922 * s - 0.388 * d,
    h,
    696 + 0.388 * s + 0.922 * d,
  ];

  const hoop = ground(411, 698) + 3.2;
  model
    .use(steel)
    .cylinder(court(7.5, 1, hoop - 3.6), court(7.5, 1, hoop + 0.55), 0.11);
  model.cylinder(
    court(7.5, 1, hoop + 0.55),
    court(7.5, -0.38, hoop + 0.55),
    0.1
  );
  model
    .use(white)
    .slab(
      [
        court(6.58, -0.4, hoop - 0.14),
        court(8.42, -0.4, hoop - 0.14),
        court(8.42, -0.4, hoop + 1),
        court(6.58, -0.4, hoop + 1),
      ],
      [0, 0, 0.1]
    );

  if (!coarse) {
    const rim = (i: number) =>
      court(
        7.5 + 0.25 * Math.cos((i * Math.PI) / 6),
        -0.7 + 0.25 * Math.sin((i * Math.PI) / 6),
        hoop
      );

    for (let i = 0; i < 12; i++)
      model.use(steel).cylinder(rim(i), rim(i + 1), 0.034);
  }

  // The DEM already dips into the skate bowl. Follow its two lobes with
  // a concrete lip and coping, then build the banks and street obstacles.
  const edge = (i: number, inset = 0): Vec => {
    const t = (i * Math.PI) / 24;

    const x = 433 + 7.4 * Math.cos(t),
      z =
        701.8 +
        3 * Math.cos(t) +
        4.3 * Math.sin(t) * (1 + 0.16 * Math.cos(t * 2));

    const a = x + (433 - x) * inset,
      b = z + (701.8 - z) * inset;

    return [
      a,
      Math.max(3.47 - 1.6 * Math.sqrt(inset * 1.6), ground(a, b) + 0.19),
      b,
    ];
  };

  const stride = coarse ? 3 : 1;

  for (let i = 0; i < 48; i += stride) {
    const a = edge(i),
      b = edge(i + stride);

    if (coarse) {
      model
        .use(concrete)
        .quad([433, 0, 702], a, b, edge(i + stride, 0.48), edge(i, 0.48));
      continue;
    }

    model
      .use(concrete)
      .slab([a, b, [b[0], 2.25, b[2]], [a[0], 2.25, a[2]]], [0.12, 0, 0.08]);

    for (let k = 0; k < 4; k++) {
      const r = k * 0.12;
      model
        .use(k === 0 ? 0x858585 : 0xb7b7b7)
        .quad(
          [433, 0, 702],
          edge(i, r),
          edge(i + 1, r),
          edge(i + 1, r + 0.12),
          edge(i, r + 0.12)
        );
    }

    model.use(steel).cylinder(a, b, 0.105);
  }

  for (const [s, d, width, rise] of [
    [18, -12, 3, 1.2],
    [47, -6, 5, 0.65],
    [53, -6, 5, 1.55],
  ]) {
    const [x, , z] = court(s, d, 0);
    const y = ground(x, z) + 0.17;
    model
      .use(concrete)
      .loft(
        [d, d + width].map((w) => [
          court(s, w, y - 0.6),
          court(s, w, y),
          court(s + 3, w, y + rise),
          court(s + 4, w, y + rise),
          court(s + 4, w, y - 0.6),
        ])
      );
    model
      .use(steel)
      .cylinder(
        court(s + 3, d, y + rise),
        court(s + 3, d + width, y + rise),
        0.09
      );
  }

  for (const s of [26, 35, 44]) {
    const [x, , z] = court(s, -11, 0);
    const y = ground(x, z) + 0.9;
    model.use(steel).cylinder(court(s, -11, y), court(s + 6, -11, y), 0.072);

    for (const p of [s, s + 3, s + 6])
      model.cylinder(court(p, -11, y - 1.3), court(p, -11, y), 0.062);
  }

  // Children's garden. Double swing bay and climbing pyramid with a
  // triangular rope grid, within the rubber play surfaces.
  const swing = (i: number, side: number, h: number): Vec => [
    539 + i + side,
    h,
    683 - i + side,
  ];

  const beam = ground(540, 682) + 3.15;
  model.use(steel).cylinder(swing(0, 0, beam), swing(5, 0, beam), 0.105);

  for (const i of [0, 2.5, 5])
    for (const s of [-1, 1])
      model.cylinder(swing(i, s, beam - 3.45), swing(i, 0, beam), 0.09);

  for (const i of [1.25, 3.75]) {
    for (const d of [i - 0.27, i + 0.27])
      model.cylinder(swing(d, 0, beam), swing(d, 0, beam - 2.55), 0.022);
    model.slab(
      [
        swing(i - 0.29, -0.12, beam - 2.55),
        swing(i + 0.29, -0.12, beam - 2.55),
        swing(i + 0.29, 0.12, beam - 2.55),
        swing(i - 0.29, 0.12, beam - 2.55),
      ],
      [0, -0.08, 0]
    );
  }

  const y = ground(550, 673);
  model.use(timber);
  post(550, 673, 4.7, 0.17);

  const net = (i: number, t: number): Vec => [
    550 + 3.7 * t * Math.cos((i * Math.PI) / 4),
    y + 4.5 - 4.25 * t,
    673 + 3.7 * t * Math.sin((i * Math.PI) / 4),
  ];

  for (let i = 0; i < 8; i++) {
    model.use(steel).cylinder(net(i, 0), net(i, 1), 0.052);

    if (!coarse)
      for (let j = 1; j <= 6; j++)
        model.cylinder(net(i, j / 6), net(i + 1, j / 6), 0.032);
  }

  // Benches on the field-side paths and in the northern gardens.
  for (const [x, z] of [
    [399, 565],
    [404, 578],
    [394, 573],
    [401, 604],
    [398, 613],
    [401, 642],
    [462, 604],
    [502, 609],
    [477, 710],
    [524, 680],
  ]) {
    const h = ground(x, z) + 0.58;
    model
      .use(timber)
      .box([x - 1.35, h - 0.13, z - 0.28], [x + 1.35, h, z + 0.28]);

    if (!coarse)
      for (const s of [-1, 1])
        model
          .use(steel)
          .box(
            [x + s - 0.09, h - 0.8, z - 0.22],
            [x + s + 0.09, h - 0.11, z + 0.22]
          );
  }

  // The surface already carries the boardwalks and stepping stones.
  // Put their close-up relief last, in the same draw as the equipment.
  const equipment = model.size;

  if (coarse) return Object.assign(model.build(), { equipment });
  streamEdge(model, ground);

  for (const [a, b] of fingers) boards(model, ground, a, b, 2.3);
  boards(model, ground, [356, 664], [393, 681], 3.8);
  boards(model, ground, [480, 718], [491, 724], 1.7);
  boards(model, ground, [491, 724], [500, 725], 1.7);
  boards(model, ground, [500, 725], [510, 721], 1.7);
  boards(model, ground, [510, 721], [521, 711], 1.7);

  return Object.assign(model.build(), { equipment });
}
