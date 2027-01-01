import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { between, Shore, TIMBER } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bin,
  edging,
  ground,
  hoops,
  laid,
  round,
  places,
} from "./stationParts";

// Bunny Street between the law school and Rutherford House: brick from wall to
// wall, six walled beds with timber to sit on, and the marble discs of Seismic,
// one cracked, one turned like a shell and one broken open.
//
// The outlines, seats and stands are OpenStreetMap's, checked against the
// council's aerial photo of 2025, which has where the four discs are. Three of
// them are as in Wikimedia Commons' Seismic.jpg. The fourth, by the corner, is
// only known from the air, where it's a thin oval: it's guessed to be a disc
// stood nearly on its edge.

const MIDDLE: Plan = [-31, 731];

/** The walled beds, each with the side to the street first. */
const BEDS: Plan[][] = [
  places([-47.5, 760], [-42.5, 753.8], [-40.6, 755.2], [-44.9, 761.6]),
  places([-40.8, 751.9], [-34.5, 743.9], [-33.4, 745.2], [-39.1, 753.4]),
  places([-33.3, 742.1], [-29, 736.9], [-28.4, 737.3], [-32.2, 743.2]),
  places([-25, 726.9], [-21.6, 722], [-19.6, 724.3], [-23.4, 728.8]),
  places([-18.8, 717.7], [-17.2, 715.5], [-14, 718], [-16.1, 720.5]),
  places([-15.6, 712.1], [-7.6, 700.2], [-4.6, 705.9], [-11.8, 715.1]),
];

const WALL = 0.42;

function bed(s: Shore, ring: Plan[]) {
  laid(s.use(0x565656), ring, WALL - 0.08);
  edging(s.use(0x888888), [...ring, ring[0]], {
    wide: [0, 0.28],
    tall: WALL,
  });
  // Slats along the top of the side to the street.
  edging(s.use(TIMBER), ring.slice(0, 2), {
    wide: [-0.06, 0.36],
    tall: WALL + 0.07,
    sunk: -WALL,
  });
}

/**
 * A marble disc, thick in the middle and thin at the edge, leant over by
 * `lean` towards `way`. Its middle's `up` m over the ground.
 */
function disc(
  s: Shore,
  p: Plan,
  {
    up,
    lean,
    way,
    wide = 0.92,
    ridges = 0,
  }: { up: number; lean: number; way: number; wide?: number; ridges?: number }
) {
  const [x, y, z] = s.at(p, ground(p), up);
  const [cos, sin] = [Math.cos(way), Math.sin(way)];

  const at = (r: number, angle: number, rise: number): Vec => {
    const [a, b] = [Math.cos(angle) * r, Math.sin(angle) * r];
    const along = a * Math.cos(lean) + rise * Math.sin(lean);

    return [
      x + along * cos - b * sin,
      y - a * Math.sin(lean) + rise * Math.cos(lean),
      z - along * sin - b * cos,
    ];
  };

  const ring = (r: number, rise: number) =>
    Array.from({ length: 16 }, (_, i) => at(r, (i / 16) * Math.PI * 2, rise));

  const dome = (k: number, deep: number) => deep * (1 - k * k);
  const over: Vec[][] = [];

  // Each turn of the shell steps down to the next.
  for (let i = 0; i <= Math.max(ridges, 3); i++) {
    const k = 1 - i / (Math.max(ridges, 3) + 0.6);
    over.push(ring(wide * k, dome(k, 0.24)));

    if (ridges && i < ridges)
      over.push(ring(wide * (k - 0.03), dome(k, 0.24) + 0.045));
  }

  s.use(0xc0c0c0).b.loft(over);
  s.use(0xa8a8a8).b.loft(
    [1, 0.75, 0.45, 0.15].map((k) => ring(wide * k, -dome(k, 0.28)))
  );

  return at;
}

/** The one with a crack right across it, on its block. */
function cracked(s: Shore, p: Plan) {
  const h = ground(p);
  s.use(0x707070).post(p, h + 0.2, 0.62, 0.3, [0.56, -0.83]);
  const at = disc(s, p, { up: 0.92, lean: 0.35, way: -2.55 });
  s.use(0x484848);

  const crack = [-0.94, -0.6, -0.25, 0.1, 0.45, 0.93].map((r, i): Vec => {
    const side = (i % 2 ? 1 : -1) * 0.07;
    const k = r / 0.92;

    return at(
      Math.hypot(r, side),
      Math.atan2(side, r),
      0.24 * (1 - Math.min(1, k * k)) + 0.012
    );
  });

  crack.slice(1).forEach((q, i) => s.beam(crack[i], q, 0.035, 0.03));
}

/** The one that's broken open: a bowl with what was in it in waves. */
function broken(s: Shore, p: Plan) {
  const h = ground(p);

  const turned = (r: number, up: number | ((i: number) => number)) =>
    round(p, r, 20).map((q, i) =>
      s.at(q, h, up instanceof Function ? up(i) : up)
    );

  const waves = (r: number) => (i: number) => {
    const angle = (i / 20) * Math.PI * 2;

    return (
      0.62 +
      0.05 * Math.sin(angle * 6 + r * 9) +
      0.08 * Math.sin(angle * 2 + r * 4) -
      (1 - r) * 0.1
    );
  };

  s.use(0x9c9c9c).b.loft([
    turned(0.3, 0.02),
    turned(0.58, 0.14),
    turned(0.8, 0.34),
    turned(0.9, 0.52),
  ]);
  s.use(0xc0c0c0).b.loft([turned(0.9, 0.52), turned(0.92, waves(1))], {
    caps: false,
  });

  const rings = [1, 0.74, 0.48, 0.22].map((r) => turned(0.92 * r, waves(r)));
  const under = s.at(p, h, 0);

  for (let k = 1; k < rings.length; k++)
    for (let i = 0; i < 20; i++) {
      const j = (i + 1) % 20;
      const [a, b] = [rings[k - 1], rings[k]];
      s.b.triangle(under, a[i], a[j], b[j]);
      s.b.triangle(under, a[i], b[j], b[i]);
    }

  s.b.polygon(under, rings[3]);
}

/** A drum for posters, blank. */
function drum(s: Shore, p: Plan) {
  const h = ground(p);

  const ring = (r: number, up: number) =>
    round(p, r, 12).map((q) => s.at(q, h, up));

  s.use(0x484848).b.loft([ring(0.66, -0.1), ring(0.66, 0.35)]);
  s.use(0x9a9a9a).b.loft([ring(0.6, 0.35), ring(0.6, 2.75)]);
  s.use(0x484848).b.loft([
    ring(0.74, 2.75),
    ring(0.74, 2.9),
    ring(0.45, 3.1),
    ring(0.08, 3.2),
  ]);
}

const SEATS = places(
  [-26.4, 721.5],
  [-33.3, 731.9],
  [-35.5, 735.1],
  [-36.9, 737.2],
  [-43.5, 747.1],
  [-46.6, 751.8]
);

export const bunnyPlaza: Monument = {
  id: "bunnyPlaza",
  name: "Bunny Street's plaza",
  site: Shore.site(MIDDLE),
  create() {
    const s = new Shore(MIDDLE);

    for (const ring of BEDS) bed(s, ring);

    for (const p of SEATS) bench(s, p, [0.83, 0.56]);

    cracked(s, [-42.9, 756.9]);
    disc(s, [-39.9, 748.6], { up: 0.38, lean: 0.38, way: 2.2, ridges: 7 });
    broken(s, [-40.2, 743.5]);
    disc(s, [-49.5, 757.2], { up: 0.84, lean: 1.28, way: 1.5 });

    hoops(
      s,
      [
        [-48.6, 761],
        [-45.8, 762.9],
      ],
      6
    );
    hoops(
      s,
      [
        [-43.1, 761.3],
        [-40, 756.7],
      ],
      8
    );
    drum(s, [-17.6, 691.1]);

    for (const p of places([-40.7, 721.9], [-15.6, 688.5])) bin(s, p);

    // The map by the crossing, blank.
    const [from, to] = places([-54.9, 762.1], [-53.1, 763.3]);
    s.use(0x909090).beam(
      s.at(from, ground(from), 1.25),
      s.at(to, ground(to), 1.25),
      0.16,
      1.5
    );
    s.use(0x484848);

    for (const t of [0.1, 0.9])
      s.post(between(from, to, t), ground(from) - 0.15, 0.7, 0.08);

    return s.build();
  },
};

export const bunnyStreet: Monument[] = [bunnyPlaza];
