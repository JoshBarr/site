import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, level, Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// What's left of the Evans Bay Patent Slip, by the road at Greta Point, and the
// big netted frame Wellington College's cricketers practise in, beside State
// Highway 1 at the Basin Reserve.
//
// Where they are and how big across is off the council's aerial photo of 2025,
// and how high is by their shadows in it. The slip's shapes are off two open
// photos on Wikimedia Commons. How deep its rails and kerbs are, and the
// winch's works behind its wheel, are guesses.

const CONCRETE = 0x7c7c7c;
const RUST = 0x4a4a4a;
const DARK = 0x343434;
const PALE = 0xb0b0b0;
const GALVANISED = 0xa0a0a0;

/** The ground down the slip, m over the sea, by how far north it is. */
const SLIP: [north: number, h: number][] = [
  [-2106, 1.75],
  [-2100, 1.95],
  [-2090, 2.44],
  [-2075, 3.3],
  [-2062, 3.95],
  [-2054, 3.97],
];

/** And down the track by the posts. */
const TRACK: [north: number, h: number][] = [
  [-2100, 1.5],
  [-2090, 2.15],
  [-2081.5, 2.59],
  [-2074.3, 2.98],
  [-2067, 3.31],
  [-2054, 3.94],
];

const SLIP_MIDDLE: Plan = [1842, -2080];

/** A spoked wheel standing on its edge, its flat side along the plan's `way`. */
function wheel(s: Shore, hub: Vec, [e, n]: Plan, radius: number) {
  const rim = (i: number, r: number): Vec => {
    const turn = (i / 16) * Math.PI * 2;
    const out = Math.cos(turn) * r;

    return [hub[0] + e * out, hub[1] + Math.sin(turn) * r, hub[2] - n * out];
  };

  for (let i = 0; i < 16; i++)
    s.beam(rim(i, radius), rim(i + 1, radius), 0.24, 0.2);

  for (let i = 0; i < 16; i += 2) s.beam(hub, rim(i, radius), 0.1, 0.14);
}

/** A ship's screw lying on its back. */
function screw(s: Shore, at: Plan, h: number) {
  const ring = (r: number, up: number) =>
    Array.from({ length: 10 }, (_, i): Vec => {
      const turn = (-i / 10) * Math.PI * 2;

      return s.at(
        [at[0] + Math.cos(turn) * r, at[1] - Math.sin(turn) * r],
        h,
        up
      );
    });

  s.b.loft([ring(0.34, -0.1), ring(0.3, 0.6), ring(0.16, 0.8)]);

  for (let blade = 0; blade < 5; blade++) {
    const turn = (blade / 5) * Math.PI * 2 + 0.3;
    const [c, n] = [Math.cos(turn), Math.sin(turn)];

    // Its root is set steeper than its tip.
    s.b.loft(
      [
        [0.25, 0.22, 0.3],
        [0.75, 0.46, 0.24],
        [1.2, 0.44, 0.16],
        [1.55, 0.16, 0.08],
      ].map(([r, half, rise]) =>
        [
          [-half, -rise],
          [half, rise],
          [half, rise + 0.07],
          [-half, -rise + 0.07],
        ].map(([across, up]) =>
          s.at(
            [at[0] + c * r - n * across, at[1] + n * r + c * across],
            h,
            0.36 + up
          )
        )
      )
    );
  }
}

const patentSlip: Monument = {
  id: "hataitaiPatentSlip",
  name: "the Evans Bay Patent Slip",
  site: Shore.site(SLIP_MIDDLE),
  create() {
    const s = new Shore(SLIP_MIDDLE);

    /** A low wall down the slip, with rails so far across it. */
    const run = (
      from: Plan,
      to: Plan,
      [half, high]: readonly [number, number],
      rails: number[]
    ) => {
      const path = [0, 0.25, 0.5, 0.75, 1].map((t) => between(from, to, t));
      const h = path.map(([, n]) => level(SLIP, n));
      const own = (i: number) => h[i];
      s.use(CONCRETE).bar(path, [-half, half], [own, own], [-0.4, high]);
      s.use(RUST);

      for (const at of rails)
        s.bar(
          path,
          [at - 0.05, at + 0.05],
          [own, own],
          [high - 0.02, high + 0.1]
        );
    };

    run([1822.7, -2062.5], [1839.7, -2106.6], [0.85, 0.34], [-0.42, 0.42]);
    run([1821.4, -2071], [1836.4, -2106.6], [0.26, 0.26], [0]);
    run([1826.8, -2064.2], [1843.3, -2105.8], [0.26, 0.26], [0]);

    // The two blocks at its foot.
    s.use(0x666666);

    for (const at of [
      [1837.5, -2106],
      [1841.3, -2105],
    ] satisfies Plan[])
      s.post(at, 1.5, 1.2, 1.15, [0.25, 0.97]);

    // The winch's wheel, its shaft, and what's left that it turned in.
    const way: Plan = [0.42, -0.91];
    const ground = level(TRACK, -2054.5);
    const hub = s.at([1847.6, -2054.6], ground, 1.45);
    s.use(RUST);
    wheel(s, hub, way, 1.4);
    s.beam(hub, s.at([1850.6, -2053.3], ground, 1.45), 0.22);
    wheel(s, s.at([1849.9, -2053.6], ground, 1.45), way, 0.62);
    s.use(CONCRETE);
    s.post([1848.6, -2054.2], ground - 0.2, 1.6, 0.5, way);
    s.post([1850.7, -2053.3], ground - 0.2, 1.6, 0.5, way);

    // Posts along the track, all but the last with a panel near its foot.
    for (const at of [
      [1851, -2059.7],
      [1853, -2063.5],
      [1854.7, -2067],
      [1856.3, -2070.5],
      [1858, -2074.3],
    ] satisfies Plan[]) {
      const h = level(TRACK, at[1]);
      s.use(DARK).post(at, h - 0.2, 4.9, 0.18, way);
      s.use(PALE).post(at, h + 0.35, 1.0, 0.24, way);
    }

    s.use(0x5a5a5a).post([1861, -2081.5], 2.4, 5.6, 0.34, way);
    s.use(0x565656);
    screw(s, [1859.5, -2096.2], 1.96);

    return { solid: s.b.build() };
  },
};

const NETS_MIDDLE: Plan = [250.5, -1777.4];

/** Round the frame from its corner by the tunnel's road. */
const NETS: Plan[] = [
  [249.7, -1750.7],
  [272.4, -1761.8],
  [251.3, -1804.1],
  [228.6, -1793],
];

const NETS_GROUND = 15.72;
const NETS_HIGH = 4.4;
const LANES = 8;
const BAYS = 13;

const collegeNets: Monument = {
  id: "hataitaiCollegeNets",
  name: "Wellington College's cricket nets",
  site: Shore.site(NETS_MIDDLE),
  create() {
    const s = new Shore(NETS_MIDDLE);
    const [a, b, c, d] = NETS;
    const at = (p: Plan, up: number) => s.at(p, NETS_GROUND, up);
    s.use(GALVANISED);

    for (let i = 0; i <= BAYS; i++) {
      const [west, east] = [between(a, d, i / BAYS), between(b, c, i / BAYS)];
      s.beam(at(west, NETS_HIGH), at(east, NETS_HIGH), 0.14, 0.34);

      for (const p of [west, east]) s.beam(at(p, -0.2), at(p, NETS_HIGH), 0.14);
    }

    for (let i = 0; i <= LANES; i++) {
      const edge = i % LANES === 0;

      const [north, south] = [
        between(a, b, i / LANES),
        between(d, c, i / LANES),
      ];

      const wide = edge ? 0.12 : 0.06;
      s.use(edge ? GALVANISED : 0x868686);
      s.beam(at(north, NETS_HIGH - 0.2), at(south, NETS_HIGH - 0.2), wide);
    }

    // A few cords of the netting down its sides and its ends.
    s.use(0x6a6a6a);

    for (const [from, to] of [
      [a, d],
      [b, c],
      [a, b],
      [d, c],
    ])
      for (const up of [0.1, 1.1, 2.1, 3.1])
        s.beam(at(from, up), at(to, up), 0.025);

    return { solid: s.b.build() };
  },
};

export const hataitaiModels: Monument[] = [patentSlip, collegeNets];
