import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// The climbing tower in the bigger playground at Pukehuia Park: a trunk with a
// flower of pale leaves for its roof, two tube slides out of it, and a rope
// bridge over to a little lookout on poles.
//
// Where it all is and how far across is off the council's aerial photo of 2025.
// No open photo of it turned up, so how high it is goes by its shadow, and what
// holds it up is a guess.

const LEAF = 0xb0b0b0;
const TUBE = 0x9a9a9a;
const WOOD = 0x787878;
const STEEL = 0x4a4a4a;
const HOLE = 0x2a2a2a;

/** A place, and how high over the ground there. */
type Bend = [e: number, n: number, ground: number, up: number];

const around = ([e, n]: Plan, r: number, count: number, from = 0): Plan[] =>
  Array.from({ length: count }, (_, i) => {
    const turn = from + (i * 2 * Math.PI) / count;

    return [e + r * Math.cos(turn), n + r * Math.sin(turn)];
  });

/** A tube slide through some bends, and dark at its bottom end. */
export function tubeSlide(
  s: Shore,
  bends: Bend[],
  radius: number,
  tone: number
) {
  const spots = bends.map(([e, n, ground, up]) => s.at([e, n], ground, up));

  const rings = spots.map(([x, y, z], i) => {
    const [a, b] = [
      spots[Math.max(0, i - 1)],
      spots[Math.min(spots.length - 1, i + 1)],
    ];

    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = Math.hypot(dx, dz) || 1;
    const long = Math.hypot(flat, dy);
    const side = [-dz / flat, 0, dx / flat];

    const over = [
      (-dx * dy) / flat / long,
      flat / long,
      (-dz * dy) / flat / long,
    ];

    return (r: number) =>
      Array.from({ length: 9 }, (_, j): [number, number, number] => {
        const turn = (j * 2 * Math.PI) / 9;
        const [c, d] = [Math.cos(turn) * r, Math.sin(turn) * r];

        return [
          x + side[0] * c + over[0] * d,
          y + over[1] * d,
          z + side[2] * c + over[2] * d,
        ];
      });
  });

  s.use(tone).b.loft(rings.map((ring) => ring(radius)));

  // Its mouth: a dark round just proud of the end.
  const [last, before] = [spots.at(-1)!, spots.at(-2)!];
  const gap = Math.hypot(...last.map((v, k) => v - before[k]));

  const end = last.map((v, k) => v + ((v - before[k]) / gap) * 0.03);

  s.use(HOLE).b.cylinder(last, [end[0], end[1], end[2]], radius * 0.84);
}

const GROUND = 187.3;
const MIDDLE: Plan = [3786.2, 6696.2];
const LOOKOUT: Plan = [3778.2, 6697.2];

/** The deck in the tower, and the lookout's. */
const HIGH = 2.3;
const LOW = 1.7;

const tower: Monument = {
  id: "newlandsTreeTower",
  name: "Pukehuia Park's climbing tower",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const spot = (p: Plan, up: number) => s.at(p, GROUND, up);

    // Posts in a ring, a floor at two heights, and rails round the top one.
    const posts = around(MIDDLE, 1.05, 6, 0.3);
    s.use(WOOD);

    for (const p of posts) s.b.cylinder(spot(p, -0.3), spot(p, 4.1), 0.07);

    const floor = (ring: Plan[], up: number) => {
      s.b.loft([up - 0.1, up].map((h) => ring.map((p) => spot(p, h))));
    };

    floor(around(MIDDLE, 1.15, 6, 0.3), HIGH);
    floor(around(MIDDLE, 1.1, 6, 0.3), 1.1);
    s.use(STEEL);

    posts.forEach((p, i) => {
      const q = posts[(i + 1) % posts.length];

      // Open to the bridge, and where the slides go.
      if (![0, 3, 5].includes(i))
        for (const up of [0.35, 0.65, 0.95])
          s.cable(spot(p, HIGH + up), spot(q, HIGH + up), 0.025);

      for (const up of [0.4, 0.75, 1.5, 1.9])
        if (i % 2) s.cable(spot(p, up), spot(q, up), 0.025);
    });

    // The flower: a leaf in the middle, and eight round it that lean out.
    s.use(LEAF);

    const leaf = (at: Plan, up: number, r: number, lean: number) => {
      const way: Plan = [at[0] - MIDDLE[0], at[1] - MIDDLE[1]];
      const out = Math.hypot(...way) || 1;

      s.b.loft(
        [0, 0.06].map((thick) =>
          around(at, r, 9).map((p) => {
            const far =
              ((p[0] - at[0]) * way[0] + (p[1] - at[1]) * way[1]) / out;

            return spot(p, up + thick - far * lean);
          })
        )
      );
    };

    leaf(MIDDLE, 4.55, 0.85, 0);

    around(MIDDLE, 1.5, 8, 0.2).forEach((at, i) =>
      leaf(at, i % 2 ? 4.3 : 4.42, 0.68, 0.22)
    );

    tubeSlide(
      s,
      [
        [3786.9, 6695.5, GROUND, HIGH + 0.4],
        [3787.8, 6694.7, GROUND, 2.35],
        [3788.3, 6693.6, GROUND, 1.95],
        [3788, 6692.6, GROUND, 1.5],
        [3787, 6692.2, GROUND, 1.05],
        [3786.2, 6692.7, GROUND, 0.65],
        [3786.1, 6693.5, GROUND, 0.45],
      ],
      0.42,
      TUBE
    );

    tubeSlide(
      s,
      [
        [3787.2, 6696, GROUND, 1.55],
        [3788.5, 6695, GROUND, 1.35],
        [3789.7, 6694.6, GROUND, 0.95],
        [3790.7, 6694.2, GROUND, 0.5],
        [3791.3, 6693.8, GROUND, 0.42],
      ],
      0.38,
      TUBE
    );

    // The lookout: a small floor on three poles that lean together.
    s.use(WOOD);
    floor(around(LOOKOUT, 0.75, 6), LOW);
    s.use(STEEL);

    for (const [e, n] of [
      [3776.1, 6695],
      [3777.3, 6695.5],
      [3778.7, 6698.6],
      [3779.1, 6696.2],
    ])
      s.b.cylinder(
        spot([e, n], -0.2),
        spot([LOOKOUT[0], LOOKOUT[1]], LOW + 1.1),
        0.05
      );

    // The bridge sags: slats on two ropes, and a rope each side to hold.
    const from: Plan = [3779, 6697.1];
    const to: Plan = [3785.2, 6696.4];

    const along = (t: number, across: number, up: number) => {
      const [e, n] = [to[0] - from[0], to[1] - from[1]];
      const long = Math.hypot(e, n);

      return spot(
        [
          from[0] + e * t - (n / long) * across,
          from[1] + n * t + (e / long) * across,
        ],
        LOW + (HIGH - LOW) * t - Math.sin(Math.PI * t) * 0.3 + up
      );
    };

    for (const across of [-0.45, 0.45])
      for (let i = 0; i < 8; i++) {
        const [t, next] = [i / 8, (i + 1) / 8];
        s.cable(along(t, across, 0), along(next, across, 0), 0.025);
        s.cable(along(t, across, 0.85), along(next, across, 0.85), 0.025);
        s.cable(along(t, across, 0), along(t, across, 0.85), 0.014);
      }

    s.use(WOOD);

    for (let i = 1; i < 20; i++)
      s.beam(along(i / 20, -0.45, 0), along(i / 20, 0.45, 0), 0.14, 0.05);

    return s.build();
  },
};

export const newlandsModels: Monument[] = [tower];
