import type { Vec } from "../models/builder";
import type { AirframeBuilder } from "./aircraftModels";
import { fleet } from "./fleet";

export const WHITE = 0xeeeeee,
  WING = 0xcacaca,
  EDGE = 0xaaaaaa,
  ALLOY = 0x777777,
  DARK = 0x242424;

export type Chord = [number, number, number, number, number]; // span, height, front, back, thickness

export function flyingSurface(
  b: AirframeBuilder,
  sections: Chord[],
  tone = WING,
  leadingEdge = EDGE
) {
  for (const side of [-1, 1]) {
    const rings = sections.map(([x, y, front, back, t]) => {
      const at = (u: number, h: number): Vec => [
        side * x,
        y + h * t,
        front + (back - front) * u,
      ];

      return b.medium
        ? [
            at(0, 0),
            at(0.035, 0.28),
            at(0.24, 0.65),
            at(0.65, 0.42),
            at(1, 0),
            at(0.64, -0.22),
            at(0.2, -0.35),
          ]
        : [at(0, 0), at(0.25, 0.55), at(1, 0), at(0.25, -0.35)];
    });

    b.use(tone).loft(rings);

    if (!b.close) continue;

    for (let i = 1; i < rings.length; i++) {
      const p = rings[i - 1],
        q = rings[i];

      const strip = (a: Vec, c: Vec, f: number): Vec => [
        a[0],
        a[1] + (c[1] - a[1]) * f + 0.22,
        a[2] + (c[2] - a[2]) * f,
      ];

      // Keep the reference below this panel, even on wings with dihedral.
      const inside: Vec = [q[0][0], q[0][1] - 30, q[0][2]];

      for (const [start, amount, width] of [
        [1, 0.04, 0.16],
        [3, 0.21, 0.016],
      ]) {
        const edge = (s: Vec[], f: number) => strip(s[start], s[start + 1], f);
        b.use(start === 1 ? leadingEdge : ALLOY).quad(
          inside,
          edge(p, amount),
          edge(q, amount),
          edge(q, amount + width),
          edge(p, amount + width)
        );
      }
    }
  }
}

// Rounded nose, cambered upper skin and a sharp trailing edge. Include
// the hinge station in the section so the seam follows the actual skin.
const profile = [
  [0, 0],
  [0.008, 0.165],
  [0.03, 0.31],
  [0.085, 0.46],
  [0.16, 0.562],
  [0.29, 0.61],
  [0.44, 0.565],
  [0.6, 0.466],
  [0.735, 0.335],
  [0.745, 0.324],
  [0.9, 0.137],
  [1, 0.012],
  [1, -0.012],
  [0.745, -0.137],
  [0.735, -0.142],
  [0.57, -0.238],
  [0.36, -0.35],
  [0.22, -0.39],
  [0.11, -0.351],
  [0.04, -0.255],
  [0.008, -0.128],
];

export function airfoil(
  b: AirframeBuilder,
  stations: Chord[],
  split: number,
  fittings?: "high" | "low" | "tomahawk"
) {
  if (!b.medium) {
    flyingSurface(
      b,
      stations.filter((_, i) => i < 2 || i === stations.length - 1),
      0xededed
    );

    return;
  }

  const section = b.close
    ? profile
    : profile.filter((_, i) => [0, 2, 5, 8, 11, 14, 17, 19].includes(i));

  for (const sign of [-1, 1]) {
    const rings = stations.map(([x, y, front, back, t]) =>
      section.map(([u, v]): Vec => [
        x * sign,
        y + t * v,
        front + (back - front) * u,
      ])
    );

    b.smooth(() => b.use(0xededed).loft(rings, { caps: false }));
    const tip = rings.at(-1)!;
    b.use(0xd5d5d5).polygon([0, tip[0][1], tip[0][2]], tip);

    if (!b.close) continue;

    if (fittings) {
      const [x, y, z] = tip[5];
      b.sides = 10;
      b.use(0x787878).shell(
        [
          [z - 11, 1, y, 1],
          [z - 6, 4, y, 4],
          [z + 6, 4, y, 4],
          [z + 12, 1, y, 1],
        ],
        x - sign * 2
      );
    }

    // Separate the flaps, ailerons and tip fairing. Overlay narrow strips
    // interpolated on the skin, including the underside of the hinge.
    for (let i = 1; i < rings.length; i++) {
      const a = rings[i - 1],
        c = rings[i];

      const x0 = stations[i - 1][0],
        x1 = stations[i][0];

      const inside: Vec = [a[0][0], a[0][1], a[5][2]];

      const point = (j: number, f: number, dy: number): Vec => [
        a[j][0] + f * (c[j][0] - a[j][0]),
        a[j][1] + dy + f * (c[j][1] - a[j][1]),
        a[j][2] + f * (c[j][2] - a[j][2]),
      ];

      if (i < rings.length - 1) {
        for (const j of [8, 13]) {
          const dy = j === 8 ? 0.33 : -0.33;
          b.use(0x888888).quad(
            inside,
            point(j, 0, dy),
            point(j, 1, dy),
            point(j + 1, 1, dy),
            point(j + 1, 0, dy)
          );
        }
      }

      // The skin is piecewise linear across each bay. Put the filler cap
      // and the non-slip tread directly on it, even on a swept wing.
      if (fittings && i === 1) {
        const [x, y, z] = point(5, (fittings === "high" ? 140 : 186) / x1, 0);
        b.sides = 14;
        b.use(0xa8a8a8).cylinder([x, y - 2, z], [x, y + 1.6, z], 9);
        b.use(0x666666).cylinder([x, y, z], [x, y + 2, z], 5);

        if (fittings !== "high" && (sign === 1 || fittings === "tomahawk")) {
          const start = 62 / x1,
            end = 125 / x1;

          for (let j = 5; j < 11; j++)
            b.use(0x686868).quad(
              inside,
              point(j, start, 0.68),
              point(j, end, 0.68),
              point(j + 1, end, 0.68),
              point(j + 1, start, 0.68)
            );
        }
      }

      // Pressed ribs on the control surfaces. End each at the hinge.
      if (fittings || stations.at(-1)![0] < 270) {
        for (
          let x = Math.max(86, Math.ceil((x0 + 2) / 14) * 14);
          x < x1 && x < stations.at(-3)![0];
          x += 14
        ) {
          const f = (x - x0) / (x1 - x0),
            g = f - 1.45 / (x1 - x0);

          for (let j = 9; j < 11; j++)
            b.use(0xcbcbcb).quad(
              inside,
              point(j, f, 0.48),
              point(j, g, 0.48),
              point(j + 1, g, 0.48),
              point(j + 1, f, 0.48)
            );
        }
      }

      const cuts = fittings
        ? [split, stations.at(-3)![0], 175, stations[1][0]]
        : [split, stations.at(-2)![0]];

      for (const cut of cuts) {
        if (cut <= x0 || cut > x1) continue;

        const f = (cut - x0) / (x1 - x0),
          g = f - 1.45 / (x1 - x0);

        for (let j = cut === split ? 8 : 1; j < 11; j++)
          b.use(cut === split ? 0x909090 : 0xbcbcbc).quad(
            inside,
            point(j, f, 0.38),
            point(j, g, 0.38),
            point(j + 1, g, 0.38),
            point(j + 1, f, 0.38)
          );
      }
    }
  }
}

export function fin(
  b: AirframeBuilder,
  points: [number, number][],
  width: number,
  x = 0
) {
  b.painted(
    () =>
      b.slab(
        points.map(([z, y]): Vec => [x - width / 2, y, z]),
        [width, 0, 0]
      ),
    "fin"
  );
}

export function wheels(
  b: AirframeBuilder,
  x: number,
  z: number,
  top: number,
  r: number,
  spread: number,
  single = false
) {
  const y = -fleet[b.id].ride * 1000 + r;
  const at: Vec = [x, y, z];
  const from: Vec = [spread, top, z - 4];
  b.sides = b.close ? 14 : b.medium ? 8 : 5;
  b.use(EDGE).cylinder(from, at, r * 0.2);

  if (b.close)
    b.use(ALLOY).cylinder([spread, top, z + 16], [x, y + 6, z], r * 0.11);

  for (const side of single ? [1] : [-1, 1]) {
    const axle = (d: number): Vec => [
      x + side * r * (d - (single ? 0.43 : 0)),
      y,
      z,
    ];

    b.use(DARK).cylinder(axle(0.13), axle(0.73), r);

    if (b.medium) b.use(EDGE).cylinder(axle(0.09), axle(0.77), r * 0.5);

    if (b.close) b.use(ALLOY).cylinder(axle(0.08), axle(0.79), r * 0.24);
  }
}

type Station = [number, number, number, number];

export function cabin(b: AirframeBuilder, stations: Station[], power: number) {
  // Interpolate all four coordinates together, keeping each of the original
  // stations on the surface. Extra rings only matter in the close model.
  const rings: Vec[][] = [];
  const curve = (v: number) => Math.sign(v) * Math.abs(v) ** power;

  for (const [i, current] of stations.entries()) {
    if (!b.medium && i > 0 && i < stations.length - 1 && i % 2) continue;
    const next = stations[i + 1];
    const steps = b.close && next ? 3 : 1;

    for (let step = 0; step < steps; step++) {
      const u = step / steps;

      const [z, w, y, h] =
        step === 0
          ? current
          : current.map((value, k) => {
              const before = (stations[i - 1] ?? current)[k];
              const after = (stations[i + 2] ?? next)[k];

              // Limit the slopes at abrupt changes of spacing (e.g. a
              // cylindrical passenger cabin immediately behind a short nose).
              const slope = (a: number, b: number) =>
                a * b <= 0 ? 0 : (2 * a * b) / (a + b);

              const a = slope(value - before, next[k] - value);
              const c = slope(next[k] - value, after - next[k]);

              return (
                value +
                u *
                  (a +
                    u *
                      ((3 - 2 * u) * (next[k] - value) +
                        (u - 2) * a +
                        (u - 1) * c))
              );
            });

      rings.push(
        Array.from({ length: b.sides }, (_, j): Vec => {
          const angle = (j * 2 * Math.PI) / b.sides;

          return [
            w * curve(Math.cos(angle)),
            y + h * curve(Math.sin(angle)),
            z,
          ];
        })
      );
    }
  }

  b.painted(() => b.smooth(() => b.loft(rings)));
}

export function tail(b: AirframeBuilder, rows: Station[]) {
  // [height, leading edge, trailing edge, half-thickness]
  const section = b.medium
    ? [
        [0, 0],
        [0.035, 0.58],
        [0.17, 0.96],
        [0.34, 1],
        [0.72, 0.55],
        [1, 0.12],
      ]
    : [
        [0, 0],
        [0.3, 1],
        [1, 0.12],
      ];

  const outline = section.concat(
    section
      .slice(1)
      .reverse()
      .map(([u, v]) => [u, -v])
  );

  const rings = rows.map(([y, a, c, r]) =>
    outline.map(([u, v]): Vec => [v * r, y, a + u * (c - a)])
  );

  b.painted(() => b.smooth(() => b.loft(rings)), "fin");
}

export function wheel(
  b: AirframeBuilder,
  x: number,
  z: number,
  r: number,
  faired: boolean,
  from: Vec,
  y = -1000 * fleet[b.id].ride + r
) {
  const axle = (d: number): Vec => [x + d * r, y, z];
  b.sides = b.close ? 12 : b.medium ? 8 : 5;
  const nose = x === 0;
  const end: Vec = [x, y + 0.55 * r, z];
  b.use(0xdddddd).cylinder(from, end, nose ? 4.5 : 5.5);

  if (!b.close) {
    b.use(0x282828).cylinder(axle(-0.32), axle(0.32), r);

    if (b.medium) b.use(0xbbbbbb).cylinder(axle(-0.34), axle(0.34), r * 0.5);
  } else {
    const tyre = [
      [-0.31, 0.49],
      [-0.34, 0.68],
      [-0.29, 0.89],
      [-0.17, 0.98],
      [0, 1],
      [0.17, 0.98],
      [0.29, 0.89],
      [0.34, 0.68],
      [0.31, 0.49],
    ];

    b.smooth(() =>
      b.use(0x262626).loft(
        tyre.map(([d, k]) =>
          Array.from({ length: 20 }, (_, i): Vec => {
            const angle = (i * Math.PI) / 10;

            return [
              x + r * d,
              y + r * k * Math.sin(angle),
              z + r * k * Math.cos(angle),
            ];
          })
        ),
        { caps: false }
      )
    );
    b.use(0xbdbdbd).cylinder(axle(-0.32), axle(0.32), r * 0.54);
    b.use(0x616161).cylinder(axle(-0.36), axle(0.36), r * 0.28);
    b.use(0xaaaaaa).cylinder(axle(-0.44), axle(0.44), r * 0.13);

    for (const s of [-1, 1]) {
      const fork: Vec = [x + s * r * 0.39, y + r, z - 4];
      b.use(0xaaaaaa).cylinder([x, y + r * 1.4, z], fork, 2.5);
      b.cylinder(fork, axle(0.39 * s), 2.5);
    }
  }

  if (!faired || !b.medium) return;
  b.sides = b.close ? 20 : 8;
  b.use(0xeeeeee).shell(
    [
      [z - r * 1.46, 3, y + 4, 3],
      [z - r * 1.31, 9, y + 5, 10],
      [z - r * 0.89, 13, y + 7, 16],
      [z - r * 0.3, 14, y + 8, r * 0.81],
      [z + r * 0.3, 14, y + 8, r * 0.79],
      [z + r * 1.1, 11, y + 8, 14],
      [z + r * 1.75, 6, y + 8, 6],
      [z + r * 2, 1, y + 8, 2],
    ],
    x
  );
}
