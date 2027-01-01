import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { beside, between, chance, Shore, spaced } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  apron,
  bench,
  bins,
  bollard,
  close,
  ground,
  hedge,
  IRON,
  kerb,
  palings,
  plans,
  round,
  scattered,
  shrub,
  unit,
} from "./parliamentParts";

// The grounds of the Old Government Buildings, which are modelled in
// ../civic/oldGovernmentBuildings.ts: a fence right round with a clipped hedge
// behind it, lawns, beds against the walls, car parks, and the yard at the
// back. The glass over the footpath on Stout Street is lambtonInterchange.ts's.
//
// The fence, gates, hedges, lawns, beds, benches and bollards are
// OpenStreetMap's, checked against the council's aerial photo of 2025, which
// has the bay lines. The fence's make is off a street photo of Lambton Quay
// (Panoramax, April 2025) and two of its Whitmore Street corner (Wikimedia
// Commons, "The Beehive viewed from Whitmore Street" and "Intersection between
// Lambton Quay and Whitmore Street 02"): a rendered wall to your knee, iron
// palings on it, and carved piers at the gates with a ball or a lantern on top.
// Heights of the gateways on Stout Street, the shed and the frame by the
// lecture theatre are the council's lidar's.
//
// Guessed: that the fence is the same along Stout Street and Bunny Street;
// what the two gateways on Stout Street look like (lidar has them 5 m tall with
// a wall 3.7 m tall beside, the aerial photo their plan); what's planted. Two
// statues aren't here, only the round paving one stands on.

const RENDER = 0x9a9a9a;
const GLASS = 0x7c7c7c;
const LEAVES = [0x424242, 0x4e4e4e, 0x484848];

/** The wall with its palings. `seed` is the hedge behind, if there's one. */
function fence(s: Shore, path: Plan[], hedged?: number) {
  const line = close(path, 3);
  const h = (i: number) => ground(line[i]);

  s.use(RENDER).sweep(line, [
    [-0.18, h, -0.3],
    [-0.18, h, 0.42],
    [-0.23, h, 0.44],
    [-0.23, h, 0.52],
    [0.23, h, 0.52],
    [0.23, h, 0.44],
    [0.18, h, 0.42],
    [0.18, h, -0.3],
  ]);
  palings(s, path, { from: 0.56, tall: 1, gap: 0.2, bay: 3 });

  if (hedged !== undefined) hedge(s, beside(path, 0.95), 0.8, 1.35, hedged);
}

/** A carved gate pier: a plinth, a panelled shaft and a pediment each way. */
function gatePost(s: Shore, p: Plan, way: Plan, lantern = false) {
  const h = ground(p);
  const over = (up: number) => h + up / 1.15;
  s.use(RENDER - 0x080808).post(p, h - 0.3, 0.75, 0.84, way);
  s.use(RENDER).post(p, h, 2, 0.66, way);
  s.use(RENDER - 0x0c0c0c).post(p, over(0.95), 0.9, 0.7, way);
  s.use(RENDER).post(p, over(1.95), 0.16, 0.92, way);
  s.post(p, over(2.1), 0.2, 0.72, way).post(p, over(2.28), 0.14, 0.44, way);

  if (!lantern) {
    s.b.loft(
      [0.06, 0.17, 0.21, 0.17, 0.05].map((r, i) =>
        round(s, p, h, r, 2.4 + i * 0.1, 6)
      )
    );

    return;
  }

  s.use(IRON);
  s.b.loft([round(s, p, h, 0.12, 2.4, 6), round(s, p, h, 0.05, 2.75, 6)]);
  s.b.loft([round(s, p, h, 0.15, 3.2, 6), round(s, p, h, 0.03, 3.42, 6)]);
  s.globe(s.at(p, h, 3), 0.21);
}

/** A leaf of plain iron bars, standing open or shut. */
function leaf(s: Shore, p: Plan, q: Plan, tall = 1.6) {
  const [low, high] = [ground(p), ground(q)];

  const at = (t: number, up: number) =>
    s.at(between(p, q, t), low + (high - low) * t, up);

  s.use(IRON);

  for (const t of [0, 1]) s.beam(at(t, 0.05), at(t, tall), 0.06);

  for (const up of [0.12, 0.9, tall - 0.12])
    s.beam(at(0, up), at(1, up), 0.045);

  const bars = Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.17);

  for (let i = 1; i < bars; i++)
    s.beam(at(i / bars, 0.08), at(i / bars, tall + 0.1), 0.022);
}

/** Shrubs all over a bed, lower at its edge than in the middle. */
function planted(s: Shore, ring: Plan[], seed: number, gap = 1.9, size = 1.5) {
  const any = chance(seed);

  for (const p of scattered(ring, gap, any))
    shrub(
      s,
      p,
      size * (0.65 + 0.7 * any()),
      any,
      LEAVES[Math.floor(any() * LEAVES.length)]
    );
}

/** A picnic table with a bench either side. `way` is along it. */
function picnic(s: Shore, p: Plan, way: Plan) {
  const [x, y] = unit([0, 0], way);
  const h = ground(p);

  const at = (along: number, out: number, up: number) =>
    s.at([p[0] + x * along + y * out, p[1] + y * along - x * out], h, up);

  s.use(0x707070);
  s.beam(at(-0.9, 0, 0.73), at(0.9, 0, 0.73), 0.75, 0.05);

  for (const out of [-0.68, 0.68])
    s.beam(at(-0.9, out, 0.44), at(0.9, out, 0.44), 0.28, 0.05);
  s.use(0x5c5c5c);

  for (const along of [-0.62, 0.62]) {
    s.beam(at(along, -0.72, 0.38), at(along, 0.72, 0.38), 0.05, 0.1);

    for (const side of [-1, 1])
      s.beam(
        at(along, side * 0.6, -0.1),
        at(along, side * 0.22, 0.7),
        0.05,
        0.1
      );
  }
}

/**
 * A gateway on Stout Street: two piers and a lintel over the path in, and a
 * wall beside it that ends in a pier. `wing` is where that is.
 */
function gateway(s: Shore, one: Plan, other: Plan, wing: Plan) {
  const way = unit(one, other);
  const mid = between(one, other, 0.5);
  const h = ground(mid);
  const over = (up: number) => h + up / 1.15;
  s.use(RENDER);

  for (const p of [one, other]) {
    s.use(RENDER - 0x080808).post(p, h - 0.3, 0.9, 0.86, way);
    s.use(RENDER).post(p, h, 3.9, 0.72, way);
    s.post(p, over(3.3), 0.14, 0.82, way);
  }

  const lintel = (wide: number, past: number, low: number, high: number) => {
    const path = plans(
      [one[0] - way[0] * past, one[1] - way[1] * past],
      [other[0] + way[0] * past, other[1] + way[1] * past]
    );

    s.bar(path, [-wide / 2, wide / 2], [h, h], [low, high]);
  };

  lintel(0.62, 0.3, 3.44, 4.3);
  lintel(1.1, 0.6, 4.3, 4.5);
  lintel(0.7, 0.4, 4.5, 5);

  const near = Math.hypot(wing[0] - one[0], wing[1] - one[1]);
  const far = Math.hypot(wing[0] - other[0], wing[1] - other[1]);
  const wall = plans(near < far ? one : other, wing);
  s.use(RENDER).bar(wall, [-0.2, 0.2], [h, h], [-0.3, 3.5]);
  s.use(RENDER + 0x060606).bar(wall, [-0.3, 0.3], [h, h], [3.5, 3.68]);
  s.use(RENDER).post(wing, h - 0.3, 3.95, 0.9, way);
  s.use(RENDER + 0x060606).post(wing, over(3.6), 0.16, 1.1, way);
}

const BEDS = {
  front: plans(
    [-129.9, 685.4],
    [-128.7, 683.6],
    [-125, 686],
    [-118.7, 676.8],
    [-116.4, 676.4],
    [-104.6, 685],
    [-107.5, 689.4],
    [-113.8, 690],
    [-121.2, 688.4],
    [-127.2, 688.3]
  ),
  corner: plans(
    [-157.8, 683.4],
    [-157.3, 680],
    [-152.6, 669],
    [-148.9, 669.8],
    [-154.1, 680.4],
    [-151.2, 685.1],
    [-150.6, 688.8]
  ),
  north: plans(
    [-84.7, 713.4],
    [-81, 716],
    [-82.5, 719.2],
    [-85, 716.9],
    [-88, 711.2],
    [-90.1, 707.8],
    [-93.6, 703],
    [-93.9, 698.5],
    [-91.2, 694],
    [-79.6, 702],
    [-79, 704.2]
  ),
  turn: plans(
    [-66.9, 720.5],
    [-69.5, 723],
    [-73.9, 723.8],
    [-77.4, 723],
    [-75.5, 720],
    [-71.7, 722.3],
    [-62.1, 708.6],
    [-59.6, 710.4]
  ),
  east: plans([-55.4, 704], [-57.6, 703], [-43.5, 683.6], [-42.6, 684.4]),
  woods: plans(
    [-44.5, 666.6],
    [-50.2, 662.6],
    [-49, 654],
    [-44.7, 649.6],
    [-37.9, 654.1],
    [-30.7, 659.9],
    [-27.4, 664.4],
    [-22.8, 672],
    [-21.9, 681],
    [-24, 680],
    [-23.6, 674.7],
    [-30.4, 668.6],
    [-33.4, 671.4],
    [-41, 666.2]
  ),
  west: plans(
    [-129.8, 662.6],
    [-137.5, 677.3],
    [-134, 680.4],
    [-135.6, 683.2],
    [-138.2, 680.1],
    [-138, 675.3],
    [-136.8, 672.1]
  ),
  southwest: plans(
    [-125.6, 657.8],
    [-126.7, 657],
    [-113.2, 637],
    [-111, 634.4],
    [-108.7, 633.1],
    [-104.5, 636],
    [-105, 637],
    [-109.5, 634.5]
  ),
};

/** Beds under the big trees by Whitmore Street, with the grass between. */
const COPSES = [
  plans(
    [-145.5, 656],
    [-149, 662.5],
    [-146.5, 664],
    [-141, 656.5],
    [-141, 651]
  ),
  plans(
    [-139, 642.2],
    [-142.6, 648],
    [-138, 650.5],
    [-131.3, 649.8],
    [-132, 645.2]
  ),
  plans(
    [-136.2, 634.4],
    [-134.4, 631.6],
    [-130.4, 634.5],
    [-128.6, 640.6],
    [-132.5, 639]
  ),
];

const frontWest: Monument = {
  id: "governmentFrontWest",
  name: "Old Government Buildings' fence on Lambton Quay",
  site: Shore.site([-133, 700]),
  create() {
    const s = new Shore([-133, 700]);
    fence(
      s,
      plans(
        [-158.6, 679.3],
        [-159, 680.7],
        [-158.9, 682.7],
        [-158.4, 684.5],
        [-157.1, 686],
        [-150.9, 690.4]
      ),
      311
    );
    fence(s, plans([-150.1, 691.1], [-115.4, 714.9]), 312);
    leaf(s, [-150.9, 690.4], [-151.2, 689.4], 1.5);

    // The little iron arch on the way in to the round paving.
    const [l, r]: [Plan, Plan] = [
      [-115.3, 714.9],
      [-114.2, 715.65],
    ];

    const h = ground(l);
    s.use(IRON);

    for (const p of [l, r])
      s.beam(s.at(p, h, -0.2), s.at(p, h, 2.6), 0.1).beam(
        s.at(p, h, 2.6),
        s.at(p, h, 2.85),
        0.2
      );

    const arch = (up: number) => (i: number) => {
      const turn = (i / 8) * Math.PI;

      return s.at(
        between(l, r, 0.5 - Math.cos(turn) / 2),
        h,
        up + Math.sin(turn) * 0.62
      );
    };

    for (const at of [arch(2.6), arch(2.85)])
      for (let i = 0; i < 8; i++) s.beam(at(i), at(i + 1), 0.05);

    for (let i = 1; i < 8; i++) s.beam(arch(2.6)(i), arch(2.85)(i), 0.04);
    leaf(s, l, [-114.9, 714], 1.5);

    // Round the paving, where a statue stands.
    kerb(
      s,
      Array.from({ length: 11 }, (_, i): Plan => {
        const angle = ((i * 300) / 10 - 30) * (Math.PI / 180);

        return [-111 + Math.cos(angle) * 2.1, 709.4 + Math.sin(angle) * 2.1];
      }),
      0.14,
      0.1,
      0x6a6a6a
    );
    bench(s, [-130.2, 700.9], [-0.57, 0.82], { long: 2 });
    bins(s, [-133.8, 698.5], [-0.57, 0.82], 1);

    for (const p of plans([-137.5, 686.7], [-138.6, 688], [-136.5, 685.4]))
      bollard(s, p, { tall: 1, tone: 0x4c4c4c });
    planted(s, BEDS.front, 313);
    planted(s, BEDS.corner, 314, 1.8, 1.7);

    return s.build();
  },
};

const frontEast: Monument = {
  id: "governmentFrontEast",
  name: "Old Government Buildings' main gate",
  site: Shore.site([-92, 725]),
  create() {
    const s = new Shore([-92, 725]);
    const way: Plan = [0.82, 0.57];
    fence(s, plans([-114, 715.8], [-79.9, 739.2]), 321);
    fence(s, plans([-75.2, 742.3], [-70, 745.8], [-61.9, 751.4]));
    gatePost(s, [-79.4, 739.5], way, true);
    gatePost(s, [-75.8, 742], way, true);
    gatePost(s, [-61.6, 751.7], way);
    // Open, each back against the drive's side.
    leaf(s, [-79.1, 739.2], [-78.2, 737.5]);
    leaf(s, [-75.4, 741.7], [-74.4, 740]);

    for (const p of plans([-78.9, 724.2], [-80, 725.8], [-81.1, 727.2]))
      bollard(s, p, { tall: 1, tone: 0x4c4c4c });
    bins(s, [-91.9, 727.2], [-0.57, 0.82], 1);
    planted(s, BEDS.north, 322);
    planted(s, BEDS.turn, 323, 1.6, 1.3);
    planted(
      s,
      plans(
        [-73, 742.6],
        [-69.4, 745.2],
        [-62.6, 749.8],
        [-63.6, 746.9],
        [-69, 743.9]
      ),
      324,
      1.9,
      1.6
    );

    return s.build();
  },
};

const bunnySide: Monument = {
  id: "governmentBunnySide",
  name: "Old Government Buildings' fence on Bunny Street",
  site: Shore.site([-42, 715]),
  create() {
    const s = new Shore([-42, 715]);
    const way: Plan = [0.56, -0.83];
    fence(s, plans([-61.2, 751.3], [-41.1, 721.3]), 331);
    fence(
      s,
      plans([-39.3, 718.8], [-24.6, 697.1], [-21.8, 691.9], [-20.4, 685]),
      332
    );

    for (const p of plans([-40.9, 721], [-39.5, 719.1], [-20.3, 684.5]))
      gatePost(s, p, way);
    leaf(s, [-41.2, 720.8], [-42.1, 720.2], 1.5);
    leaf(s, [-39.8, 718.9], [-40.7, 718.3], 1.5);

    for (const p of plans([-55, 736.5], [-40, 714.4], [-27, 694.9]))
      picnic(s, p, way);
    bins(s, [-44, 715.6], way, 1);
    planted(s, BEDS.east, 333, 1.5, 1.4);

    return s.build();
  },
};

const stoutEast: Monument = {
  id: "governmentStoutEast",
  name: "Old Government Buildings' Stout Street gateway, east",
  site: Shore.site([-38, 666]),
  create() {
    const s = new Shore([-38, 666]);
    fence(
      s,
      plans(
        [-20.5, 681.9],
        [-21.6, 671.7],
        [-26.5, 663.9],
        [-29.8, 659.1],
        [-37.3, 653.3],
        [-44.7, 648.3],
        [-47.6, 646.4]
      )
    );
    gatePost(s, [-20.4, 681.9], [0, 1]);
    planted(s, BEDS.woods, 341, 2.1, 1.6);

    // A white shed over the bicycles, its roof in two halves.
    const [a, b]: [Plan, Plan] = [
      [-48.8, 663.1],
      [-44.4, 665.9],
    ];

    const h = ground([-46.6, 664.5]);
    const line = spaced([a, b], 2.6);
    const [left, right] = [beside(line, -1.35), beside(line, 1.35)];
    s.use(0xa8a8a8).bar(line, [-1.5, 1.5], [h, h], [2.44, 2.56]);
    s.use(0x8a8a8a);

    for (const side of [left, right])
      for (const p of side) s.beam(s.at(p, h, -0.15), s.at(p, h, 2.45), 0.09);
    s.use(0x7a7a7a).bar(left, [-0.03, 0.03], [h, h], [0.25, 2.2]);
    s.use(0x525252);

    for (const p of spaced([a, b], 0.9).slice(1, -1)) {
      const [x, y] = [0.53 * 0.4, -0.85 * 0.4];

      const at = (k: number, up: number) =>
        s.at([p[0] + x * k, p[1] + y * k], h, up);

      s.beam(at(-1, -0.1), at(-1, 0.75), 0.05);
      s.beam(at(-1, 0.75), at(1, 0.75), 0.05);
      s.beam(at(1, 0.75), at(1, -0.1), 0.05);
    }

    return s.build();
  },
};

const stoutWest: Monument = {
  id: "governmentStoutWest",
  name: "Old Government Buildings' Stout Street gateway, west",
  site: Shore.site([-80, 626]),
  create() {
    const s = new Shore([-80, 626]);
    fence(s, plans([-51, 644.3], [-73.6, 628.8]));
    fence(s, plans([-78, 625.9], [-105.7, 606.6]));

    // Two planters with eight sides, of stacked timber.
    for (const [i, p] of plans([-92.1, 629.6], [-89.1, 632]).entries()) {
      const h = ground(p);
      const ring = (r: number, up: number) => round(s, p, h, r, up, 8);
      s.use(0x606060);
      s.b.loft([ring(1.25, -0.2), ring(1.25, 0.5)], { caps: false });
      s.b.loft([ring(1.25, 0.5), ring(0.98, 0.5), ring(0.98, 0.34)], {
        caps: false,
      });
      s.use(0x444444);
      s.b.polygon(s.at(p, h, 0), ring(1, 0.38));
      const any = chance(351 + i);

      for (let k = 0; k < 5; k++)
        shrub(
          s,
          [p[0] + Math.cos(k * 1.26) * 0.5, p[1] + Math.sin(k * 1.26) * 0.5],
          0.7,
          any,
          0x565656,
          h + 0.38
        );
    }

    // Under the trees by the fence, and against the lecture theatre's wall.
    planted(
      s,
      plans(
        [-103, 620],
        [-99.6, 614.4],
        [-104.6, 609.6],
        [-84, 622.8],
        [-80.5, 628.6],
        [-86.5, 628],
        [-95, 621]
      ),
      353,
      2.2,
      1.5
    );
    planted(
      s,
      plans([-79.6, 631.3], [-77.4, 628.6], [-71.3, 633.4], [-72.6, 634.4]),
      354,
      1.6,
      1.6
    );
    planted(
      s,
      plans([-69.5, 633.4], [-69, 632.6], [-53.6, 643.2], [-54.6, 643.8]),
      355,
      1.1,
      1
    );

    return s.build();
  },
};

const whitmore: Monument = {
  id: "governmentWhitmore",
  name: "Old Government Buildings' Whitmore Street gates",
  site: Shore.site([-133, 641]),
  create() {
    const s = new Shore([-133, 641]);
    const way: Plan = [-0.5, 0.86];
    fence(
      s,
      plans(
        [-108.4, 604.9],
        [-110.8, 603.7],
        [-113.4, 602.8],
        [-116.1, 603.4],
        [-118.1, 604.4],
        [-138, 635.5]
      ),
      361
    );
    fence(
      s,
      plans([-140.4, 640.1], [-147.3, 653.1], [-152.2, 663.8], [-158.6, 679.3]),
      362
    );
    gatePost(s, [-138.2, 635.9], way);
    gatePost(s, [-140.1, 639.6], way);
    leaf(s, [-137.9, 636.2], [-136.3, 637.2]);
    leaf(s, [-139.7, 639.6], [-138.1, 640.6]);
    leaf(s, [-108.3, 605.1], [-107.8, 606.5], 1.5);
    picnic(s, [-128, 625.4], [0.6, -0.8]);
    bins(s, [-125.4, 622.1], [0.84, 0.54], 1);
    planted(s, BEDS.west, 363, 1.5, 1.2);
    planted(s, BEDS.southwest, 364, 1.5, 1.2);

    for (const [i, ring] of COPSES.entries())
      planted(s, ring, 365 + i, 2.2, 1.7);

    return s.build();
  },
};

/** On their own, to keep clear of what the survey took for a tree on each. */
const gateways: Monument[] = (
  [
    [
      "stoutGatewayWest",
      [-76.4, 628.4],
      [
        [-77.6, 627.6],
        [-75.3, 629.2],
        [-71.8, 631.6],
      ],
    ],
    [
      "stoutGatewayEast",
      [-49.6, 646.7],
      [
        [-50.7, 645.9],
        [-48.5, 647.4],
        [-52.6, 644.7],
      ],
    ],
  ] as const
).map(([id, at, [one, other, wing]]) => ({
  id,
  name: "A gateway to the Old Government Buildings on Stout Street",
  site: Shore.site([...at]),
  clear: 2.2,
  create() {
    const s = new Shore([...at]);
    gateway(s, [...one], [...other], [...wing]);

    // The gate's leaf, back against the grounds' side.
    const [x, y] = unit([...one], [...other]);

    const hinge: Plan = [
      one[0] + x * 0.3 + y * 0.6,
      one[1] + y * 0.3 - x * 0.6,
    ];

    leaf(s, hinge, [hinge[0] - y * 1.5, hinge[1] + x * 1.5], 2);

    return s.build();
  },
}));

/** The yard's wall over the sunk way along the back of the building. */
const WALL: Plan[] = [
  [-107.4, 665.1],
  [-98, 670.9],
  [-89.5, 676.1],
];

const yard: Monument = {
  id: "governmentYard",
  name: "The yard behind the Old Government Buildings",
  site: Shore.site([-90, 666]),
  create() {
    const s = new Shore([-90, 666]);
    // The terrain falls into the sunk way, too wide of it. The yard's own
    // level over that, and a floor beside the building.
    const top = (p: Plan) => Math.max(ground(p), 1.84);
    const line = close(WALL, 2);

    for (const out of [0, 2.2, 4.4])
      apron(
        s,
        beside(line, out),
        beside(line, out + 2.2),
        top,
        0x606060,
        0.075
      );

    const end = plans([-89.5, 676.1], [-90.9, 678.2]);
    const past = beside(close(plans([-89.6, 676], [-84.4, 679.4]), 2), 2.6);
    const back = beside(past, -4.6);
    apron(s, back, past, top, 0x606060, 0.075);
    apron(s, beside(line, -3.2), line, () => 1, 0x4c4c4c);
    s.use(0x909090).bar(line, [-0.16, 0.16], [0.6, 1.84], [0, 0.95]);
    s.use(0x9c9c9c).bar(line, [-0.2, 0.2], [1.84, 1.84], [0.95, 1.03]);
    s.use(0x909090).bar(end, [-0.14, 0.14], [0.6, 1.84], [0, 0.95]);
    // The stair down.
    s.steps(
      [
        [-95, 674.6],
        [-94.3, 673.5],
      ],
      [
        [-91, 677],
        [-90.3, 675.9],
      ],
      [1, 1.9],
      7,
      { foot: 0.6 },
      0x707070
    );

    for (const p of plans([-88.8, 677.6], [-87.9, 676.6]))
      bins(s, p, [0.57, -0.82], 2);

    // A tree in a tub.
    const tub: Plan = [-87.9, 672.1];
    const h = ground(tub);
    const ring = (r: number, up: number) => round(s, tub, h, r, up, 8);
    s.use(0x6c6c6c);
    s.b.loft([ring(0.55, -0.1), ring(0.7, 0.55)]);
    s.use(0x505050);
    s.beam(s.at(tub, h, 0.5), s.at(tub, h, 3), 0.1);
    const any = chance(371);

    for (let i = 0; i < 9; i++)
      shrub(
        s,
        [tub[0] + (any() - 0.5) * 1.2, tub[1] + (any() - 0.5) * 1.2],
        1.5,
        any,
        0x4c4c4c,
        h + (2.2 + any() * 1.8) / 1.15
      );

    // The white frame over the lecture theatre's doors, glazed between.
    const frame = plans([-86.3, 660.9], [-75.4, 668.5]);
    const inner = beside(frame, 2);
    const [low, up] = [ground([-81, 664.6]), 4.5];
    s.use(GLASS).bar(frame, [0.1, 2], [low, low], [up - 0.1, up - 0.05]);
    s.use(0xa6a6a6).bar(
      frame,
      [-0.14, 0.14],
      [low, low],
      [up - 0.16, up + 0.12]
    );

    for (let i = 0; i <= 7; i++) {
      const [p, q] = [
        between(frame[0], frame[1], i / 7),
        between(inner[0], inner[1], i / 7),
      ];

      const wide = i % 7 ? 0.07 : 0.22;
      s.use(0xa6a6a6).beam(s.at(p, low, up), s.at(q, low, up), wide, 0.16);

      if (i % 7 === 0)
        s.beam(s.at(p, low, -0.15), s.at(p, low, up - 0.1), 0.24);
    }

    return s.build();
  },
};

export const governmentGrounds: Monument[] = [
  frontWest,
  frontEast,
  bunnySide,
  stoutEast,
  stoutWest,
  ...gateways,
  whitmore,
  yard,
];
