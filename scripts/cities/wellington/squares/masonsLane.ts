import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import { flight, handrail } from "./lambtonParts";

// Mason's Lane, from Lambton Quay up to The Terrace: pale concrete steps
// between the buildings to the wall the street stands on, with a strip of
// planting up that and a bunch of lamps, as it was done over in 2015.
//
// The gap is off the council's survey of the buildings, the levels off the
// lidar, and the rest off photos on wellingtonsteps.com. Guessed: how far along
// the steps start and how many there are. Past the landing it goes on up inside
// the building, which isn't built.

const MIDDLE: Plan = [-309, 622];
const HALF = 1.62;

/** Across the lane: left and right, going up. */
const across = (e: number): [Plan, Plan] => {
  const n = 623.2 - 0.25 * (e + 313.4);

  return [
    [e - 0.243 * HALF, n - 0.97 * HALF],
    [e + 0.243 * HALF, n + 0.97 * HALF],
  ];
};

const LOW = 2.5;
const LANDING = 6.55;
const STREET = 13.85;

const lane: Monument = {
  id: "masonsLane",
  name: "Mason's Lane's steps",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);
    const [foot, top, back] = [across(-303.4), across(-311.3), across(-313.5)];

    const middle = ([l, r]: [Plan, Plan]): Plan => [
      (l[0] + r[0]) / 2,
      (l[1] + r[1]) / 2,
    ];

    flight(s, foot, top, [LOW, LANDING], 27, [0x848484, 0x8c8c8c]);
    s.deck([...top, back[1], back[0]], LANDING, { foot: 5 }, 0x808080);
    handrail(s, middle(foot), middle(top), [LOW, LANDING]);

    // The wall at the end, up to the footpath, and the beam over it.
    s.use(0x484848).bar([back[0], back[1]], [-0.4, 0], [LANDING - 1, STREET]);
    s.use(0xa0a0a0).bar(
      [back[0], back[1]],
      [-0.45, 0.25],
      [STREET - 0.9, STREET],
      [0, 0.95]
    );

    // A strip of planting up the right of it.
    const any = [0.2, 0.9, 0.5, 0.7, 0.1, 0.8, 0.4, 0.6, 0.3, 1];

    any.forEach((k, i) => {
      const t = 0.72 + 0.04 * (k - 0.5);

      const own = (u: number, out: number): Plan => [
        back[0][0] + (back[1][0] - back[0][0]) * u + out,
        back[0][1] + (back[1][1] - back[0][1]) * u - out * 0.25,
      ];

      const h = LANDING + 1.3 + i * 0.42;
      s.use(i % 2 ? 0x4a4a4a : 0x565656);
      s.b.loft(
        [
          [0, 0.24, 0],
          [0.14 + 0.08 * k, 0.18, 0.1],
        ].map(([out, wide, up]) =>
          [
            [t - wide, -0.3],
            [t + wide, -0.3],
            [t + wide, 0.32],
            [t - wide, 0.32],
          ].map(([u, rise]) => s.at(own(u, out), h, rise * (1 - up * 2)))
        )
      );
    });

    // Lamps hung at different heights, over the landing.
    const lamp = middle(top);

    [0, 1, 2, 3, 4].forEach((i) => {
      const angle = (i / 5) * Math.PI * 2;

      const p: Plan = [
        lamp[0] - 0.9 + Math.cos(angle) * 0.42,
        lamp[1] + 0.2 + Math.sin(angle) * 0.42,
      ];

      const up = 3.1 + ((i * 2) % 5) * 0.34;
      s.use(0x3c3c3c).cable(s.at(p, LANDING, up), s.at(p, STREET, -0.9), 0.012);
      const [x, y, z] = s.at(p, LANDING, up);
      s.globe([x, y, z], 0.17);
    });

    // What they hang from, out from the wall.
    s.use(0x484848).beam(
      s.at(middle(back), STREET, -0.85),
      s.at([lamp[0] - 0.3, lamp[1] + 0.1], STREET, -0.85),
      1,
      0.12
    );

    return s.build();
  },
};

export const masonsLane: Monument[] = [lane];
