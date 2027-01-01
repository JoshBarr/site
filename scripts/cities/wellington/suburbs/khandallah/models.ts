import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";
import { tubeSlide } from "../newlands/models";

// Khandallah's slides that go down a bank, which the playgrounds' usual slide
// can't: the pair at Nairnville Park from the playground to the turf, and the
// winding one at Khandallah School from its terraces to the field.
//
// Where they go is off the council's aerial photo of 2025, and how far down is
// its lidar's. What their platforms are made of is a guess.

const BLUE = 0x565656;
const ORANGE = 0x8c8c8c;
const WOOD = 0x747474;

/** A small platform on posts, with a rail on three sides: not the one that
 * looks along `way`. */
function platform(s: Shore, at: Plan, ground: number, up: number, way: Plan) {
  const long = Math.hypot(...way);
  const [e, n] = [way[0] / long, way[1] / long];

  const spot = (ahead: number, across: number): Plan => [
    at[0] + e * ahead - n * across,
    at[1] + n * ahead + e * across,
  ];

  const ring = [
    spot(0.6, -0.65),
    spot(0.6, 0.65),
    spot(-0.6, 0.65),
    spot(-0.6, -0.65),
  ];

  s.use(WOOD);
  s.b.loft([up - 0.12, up].map((h) => ring.map((p) => s.at(p, ground, h))));

  for (const p of ring)
    s.b.cylinder(s.at(p, ground, -0.4), s.at(p, ground, up + 1.1), 0.06);

  for (const [a, b] of [
    [ring[1], ring[2]],
    [ring[3], ring[0]],
  ])
    for (const h of [0.45, 0.75, 1.05])
      s.beam(s.at(a, ground, up + h), s.at(b, ground, up + h), 0.05, 0.1);

  // Over the way in to the slide.
  s.beam(
    s.at(ring[0], ground, up + 1.05),
    s.at(ring[1], ground, up + 1.05),
    0.06
  );
}

const NAIRNVILLE: Plan = [617.5, 3828];

const nairnville: Monument = {
  id: "khandallahNairnvilleSlides",
  name: "Nairnville Park's slides",
  site: Shore.site(NAIRNVILLE),
  create() {
    const s = new Shore(NAIRNVILLE);

    platform(s, [614.9, 3825.6], 147.2, 0.5, [2.9, 3.6]);

    tubeSlide(
      s,
      [
        [615.3, 3826.1, 147.1, 0.9],
        [616.4, 3827.4, 146.63, 0.75],
        [617.4, 3828.7, 146.1, 0.5],
        [618.3, 3829.9, 145.6, 0.42],
      ],
      0.4,
      BLUE
    );

    platform(s, [618.1, 3823.6], 147.26, 0.5, [0.9, 5]);

    tubeSlide(
      s,
      [
        [618.3, 3824.3, 147.2, 0.9],
        [618.8, 3826, 146.63, 0.75],
        [619.2, 3828, 145.95, 0.5],
        [619.6, 3829.8, 145.25, 0.45],
        [620.2, 3831.4, 144.65, 0.45],
        [620.9, 3832.4, 144.26, 0.42],
      ],
      0.42,
      BLUE
    );

    return s.build();
  },
};

const SCHOOL: Plan = [932.3, 4641];

const school: Monument = {
  id: "khandallahSchoolSlide",
  name: "Khandallah School's slide",
  site: Shore.site(SCHOOL),
  create() {
    const s = new Shore(SCHOOL);

    platform(s, [933.9, 4645.6], 171.2, 0.4, [-0.1, -2]);

    tubeSlide(
      s,
      [
        [933.8, 4645, 171.13, 0.8],
        [933.7, 4643.6, 170.3, 0.7],
        [933.4, 4642.2, 169.7, 0.5],
        [932.4, 4641.1, 169.2, 0.45],
        [931.2, 4640.5, 168.7, 0.45],
        [930.4, 4639.7, 168.1, 0.45],
        [930.3, 4638.5, 167.65, 0.45],
        [931, 4637, 167.35, 0.42],
      ],
      0.4,
      ORANGE
    );

    return s.build();
  },
};

export const khandallahModels: Monument[] = [nairnville, school];
