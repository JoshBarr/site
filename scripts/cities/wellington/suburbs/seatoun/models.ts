import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { between, Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// Two things in Churchill Park at Seatoun: the memorial to the Wahine, which
// went down off here in 1968, and the timber ship in the playground.
//
// Where they are and how big on the ground is off the council's aerial photo
// of 2025. The memorial's drum, chain, anchor and ventilators are after a photo
// of it on Wikimedia Commons ("Wahine Anchor Seatoun"), which has no scale in
// it, so their heights are by how wide they are. Which way most of the
// ventilators look, and how high the seat is, are guesses. There was no photo
// of the ship from the ground: its sides, decks and net are the plainest that
// fit what's seen from above. The plaque has no writing.

const SEAT = 0x868686;
const DRUM = 0x7a7a7a;
const PLAQUE = 0x5c5c5c;
const CHAIN = 0x424242;
const ANCHOR = 0x3c3c3c;
const COWL = 0xb4b4b4;
const LIP = 0x707070;
const MESH = 0x2c2c2c;

const TIMBER = 0x707070;
const BOARDS = 0x7e7e7e;
const RAIL = 0x5c5c5c;
const ROPE = 0x4a4a4a;
const CHUTE = 0x9c9c9c;

/** Somewhere `along` a bearing from a place and `across` it, to its right. */
const from =
  ([e, n]: Plan, bearing: number) =>
  (along: number, across = 0): Plan => {
    const turn = (bearing * Math.PI) / 180;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];

    return [e + along * s + across * c, n + along * c - across * s];
  };

/** Places round a circle, by degrees anticlockwise from the east. */
const arc = (
  [e, n]: Plan,
  radius: number,
  [start, end]: [number, number],
  count: number
) =>
  Array.from({ length: count + 1 }, (_, i): Plan => {
    const angle = ((start + ((end - start) * i) / count) * Math.PI) / 180;

    return [e + Math.cos(angle) * radius, n + Math.sin(angle) * radius];
  });

/** A round upright thing: how wide it is at each height, going up. */
function round(
  s: Shore,
  at: Plan,
  ground: number,
  rings: readonly (readonly [radius: number, up: number])[],
  sides = 18
) {
  s.b.loft(
    rings.map(([radius, up]) =>
      arc(at, radius, [0, 360], sides)
        .slice(1)
        .map((p) => s.at(p, ground, up))
    )
  );
}

// ---- The Wahine memorial.

const MEMORIAL: Plan = [4540, -4136];
const SEAT_MIDDLE: Plan = [4533.6, -4134.6];
const DRUM_AT: Plan = [4534.4, -4133.6];
const DRUM_GROUND = 1.85;

const CHAIN_FROM: [e: number, n: number, ground: number] = [4535, -4133.8, 1.8];

const CHAIN_TO: [e: number, n: number, ground: number] = [
  4551.9, -4141.3, 1.48,
];

const ANCHOR_AT: Plan = [4553, -4141.5];
const ANCHOR_GROUND = 1.46;

/** The way the chain runs, out to the anchor. */
const OUT = 112;

const VENTILATORS: [at: Plan, ground: number, bearing: number][] = [
  [[4529.4, -4128.1], 2.04, 140],
  [[4531.3, -4128.5], 1.91, 165],
  [[4529.5, -4131.6], 2.35, 110],
  [[4538.2, -4137.9], 1.71, 252],
  [[4537.2, -4145], 1.86, 340],
];

/** Links one through the next, leaning one way and then the other. */
function chain(s: Shore) {
  const pitch = 0.3;
  const way = from([CHAIN_FROM[0], CHAIN_FROM[1]], OUT);

  const long = Math.hypot(
    CHAIN_TO[0] - CHAIN_FROM[0],
    CHAIN_TO[1] - CHAIN_FROM[1]
  );

  const count = Math.floor(long / pitch);
  s.use(CHAIN);

  for (let i = 0; i <= count; i++) {
    const lean = i % 2 ? 1 : -1;

    const at = (angle: number): Vec => {
      const along = (i * long) / count + Math.cos(angle) * 0.19;
      const side = Math.sin(angle) * 0.1;
      const t = along / long;
      // The last of it climbs to the shackle.
      const climb = Math.max(0, along - long + 1.3) * 0.68;

      return s.at(
        way(along, side * lean * 0.7),
        CHAIN_FROM[2] + (CHAIN_TO[2] - CHAIN_FROM[2]) * t,
        0.09 + climb + side * 0.7
      );
    };

    const corners = [0, 60, 120, 180, 240, 300].map((d) =>
      at((d * Math.PI) / 180)
    );

    corners.forEach((p, k) => s.beam(p, corners[(k + 1) % 6], 0.055));
  }
}

/** Sat on its crown with its shank up and its flukes either side. */
function anchor(s: Shore) {
  const at = from(ANCHOR_AT, OUT);

  const up = (along: number, across: number, h: number) =>
    s.at(at(along, across), ANCHOR_GROUND, h);

  s.use(ANCHOR);
  // The crown, and the big round boss at each end of it.
  s.beam(up(0, -0.7, 0.5), up(0, 0.7, 0.5), 0.34, 0.42);

  for (const side of [-1, 1]) {
    const boss = (along: number) =>
      Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;

        return up(
          along,
          side * 0.78 + Math.cos(angle) * 0.34,
          0.5 + Math.sin(angle) * 0.34
        );
      });

    s.b.loft([boss(-0.22), boss(0.3)]);

    // A fluke: wide where it leaves the crown, and out and down to its toe.
    const slice = (
      along: number,
      across: number,
      h: number,
      [wide, thick]: [number, number]
    ): Vec[] => [
      up(along - thick, side * (across - wide), h),
      up(along + thick, side * (across - wide), h),
      up(along + thick, side * (across + wide), h),
      up(along - thick, side * (across + wide), h),
    ];

    s.b.loft([
      slice(-0.05, 0.24, 0.78, [0.1, 0.1]),
      slice(-0.16, 0.3, 0.46, [0.15, 0.13]),
      slice(-0.34, 0.44, 0.18, [0.17, 0.1]),
      slice(-0.52, 0.6, -0.04, [0.12, 0.05]),
    ]);
  }

  // The shank, and the shackle the chain comes to.
  s.beam(up(0, 0, 0.4), up(-0.22, 0, 1.12), 0.2, 0.24);
  s.beam(up(-0.24, -0.17, 1.14), up(-0.24, 0.17, 1.14), 0.08);

  for (const side of [-0.14, 0.14])
    s.beam(up(-0.22, side, 1.2), up(-0.52, side * 0.6, 0.98), 0.07);
}

/** A ship's ventilator, stood on the grass: a pipe that bends to a mouth. */
function ventilator(s: Shore, at: Plan, ground: number, bearing: number) {
  const to = from(at, bearing);
  const sides = 14;

  // Each section leans further over, from level to upright.
  const ring = (along: number, up: number, lean: number, radius: number) =>
    Array.from({ length: sides }, (_, i): Vec => {
      const angle = (i / sides) * Math.PI * 2;
      const [x, y] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      const turn = (lean * Math.PI) / 180;

      return s.at(
        to(along + y * Math.cos(turn), x),
        ground,
        up - y * Math.sin(turn)
      );
    });

  s.use(COWL);
  s.b.loft(
    [
      ring(0, -0.15, 0, 0.3),
      ring(0, 0.34, 0, 0.3),
      ring(0.05, 0.54, 30, 0.33),
      ring(0.17, 0.69, 62, 0.37),
      ring(0.36, 0.74, 88, 0.4),
      ring(0.48, 0.74, 90, 0.43),
    ],
    { caps: false }
  );
  s.use(LIP);
  s.b.loft([ring(0.48, 0.74, 90, 0.45), ring(0.53, 0.74, 90, 0.45)], {
    caps: true,
  });
  s.use(MESH);
  s.b.polygon(s.at(to(0), ground, 0.74), ring(0.545, 0.74, 90, 0.38));
}

const memorial: Monument = {
  id: "seatounWahineMemorial",
  name: "Wahine Memorial",
  site: Shore.site(MEMORIAL),
  create() {
    const s = new Shore(MEMORIAL);

    // The curved seat round its west side.
    s.use(SEAT).bar(
      arc(SEAT_MIDDLE, 3.85, [90, 317], 26),
      [-0.55, 0.55],
      [1.5, 1.95],
      [0, 0.5]
    );

    s.use(DRUM);
    round(s, DRUM_AT, DRUM_GROUND, [
      [0.5, -0.3],
      [0.5, 0.74],
      [0.46, 0.78],
    ]);

    const on = from(DRUM_AT, OUT);
    s.use(PLAQUE);
    s.b.loft(
      [0.77, 0.8].map((up) =>
        (
          [
            [-0.2, -0.28],
            [0.2, -0.28],
            [0.2, 0.28],
            [-0.2, 0.28],
          ] as const
        ).map(([x, y]) => s.at(on(x, y), DRUM_GROUND, up))
      )
    );

    chain(s);
    anchor(s);

    for (const [at, ground, bearing] of VENTILATORS)
      ventilator(s, at, ground, bearing);

    return s.build();
  },
};

// ---- The ship in the playground.

const SHIP: Plan = [4551.5, -4169];
const SHIP_GROUND = 2.18;

/** From its bow to its stern. */
const AFT = 123;

/** Half its width at places back from its middle. */
const BEAM: [along: number, half: number][] = [
  [-3.3, 0.06],
  [-2.7, 0.62],
  [-1.8, 1.14],
  [-0.6, 1.45],
  [0.9, 1.5],
  [2.2, 1.32],
  [3, 1.02],
  [3.3, 0.7],
];

const ship: Monument = {
  id: "seatounPlayShip",
  name: "Churchill Park's play ship",
  site: Shore.site(SHIP),
  create() {
    const s = new Shore(SHIP);
    const on = from(SHIP, AFT);
    const at = (p: Plan, h: number) => s.at(p, SHIP_GROUND, h);

    const up = (along: number, across: number, h: number) =>
      at(on(along, across), h);

    /** Its outline from the stern round the bow and back, `k` as wide. */
    const hull = (k: number, rake = 0): [number, number][] => {
      const side = BEAM.map(([along, half]): [number, number] => [
        along + rake * Math.max(0, -along / 3.3),
        half * k,
      ]);

      return [
        ...side
          .toReversed()
          .map(([along, half]): [number, number] => [along, -half]),
        ...side,
      ];
    };

    const section = (k: number, h: number, rake = 0) =>
      hull(k, rake).map(([along, across]) => up(along, across, h));

    s.use(TIMBER);
    s.b.loft([
      section(0.8, -0.2, 0.5),
      section(0.92, 0.35, 0.3),
      section(0.97, 0.6, 0.1),
    ]);

    // Planks round it above its floor, open at the stern for the slide.
    const line = hull(1).map(([along, across]) => on(along, across));
    const ground: [number, number] = [SHIP_GROUND, SHIP_GROUND];
    s.use(TIMBER).bar(line, [-0.03, 0.03], ground, [0.55, 1.34]);
    s.use(RAIL).bar(line, [-0.07, 0.07], ground, [1.34, 1.42]);

    // The bow's frame, and the two decks.
    s.beam(up(-2.9, 0, 1.36), up(-0.9, 0, 1.36), 0.1);
    s.beam(up(-1.7, -1.15, 1.36), up(-1.7, 1.15, 1.36), 0.1);

    const deck = (ring: [number, number][], [low, high]: [number, number]) =>
      s.b.loft(
        [low, high].map((h) => ring.map(([a, across]) => up(a, across, h)))
      );

    s.use(BOARDS);
    deck(
      [
        [-0.9, -1.35],
        [1, -1.44],
        [1, 1.44],
        [-0.9, 1.35],
      ],
      [0.5, 1.44]
    );
    deck(
      [
        [1.1, -1.42],
        [2.2, -1.26],
        [3.25, -0.68],
        [3.25, 0.68],
        [2.2, 1.26],
        [1.1, 1.42],
      ],
      [0.5, 1.28]
    );

    // Posts up its north-east side and a rail round the stern.
    s.use(RAIL);

    const posts: [number, number][] = [
      [0.2, -1.42],
      [1.05, -1.46],
      [2.2, -1.3],
      [3.1, -0.8],
    ];

    for (const [a, across] of posts)
      s.beam(up(a, across, 1.2), up(a, across, 2.3), 0.09);

    for (const h of [1.8, 2.25])
      posts
        .slice(2)
        .forEach((p, i) => s.beam(up(...posts[i + 1], h), up(...p, h), 0.06));

    // A spar out over its other side.
    s.beam(at([4549.9, -4169.4], 1.5), at([4548.4, -4169.2], 1.8), 0.1);

    // A slide off the stern.
    const [head, foot]: Plan[] = [
      [4553.8, -4170.5],
      [4555.7, -4171.8],
    ];

    const slide = from(head, AFT);
    const run = Math.hypot(foot[0] - head[0], foot[1] - head[1]);
    s.use(CHUTE);
    s.beam(at(slide(0.45), 1.3), at(slide(run), 0.25), 0.5, 0.05);

    for (const side of [-0.26, 0.26])
      s.beam(
        at(slide(0.45, side), 1.38),
        at(slide(run, side), 0.33),
        0.05,
        0.16
      );

    // A rope net up to its rail, between two timbers that lean on it.
    const feet: [Plan, Plan] = [
      [4548.2, -4165.6],
      [4551.1, -4166],
    ];

    const heads: [Plan, Plan] = [
      [4548.5, -4167.2],
      [4550.6, -4167.3],
    ];

    const net = (t: number, h: number): Vec =>
      at(
        between(between(...feet, t), between(...heads, t), h),
        0.05 + h * 1.33
      );

    s.use(BOARDS);

    for (const t of [0, 1]) s.beam(net(t, 0), net(t, 1), 0.12);
    s.use(ROPE);

    for (let i = 1; i < 8; i++) s.cable(net(i / 8, 0), net(i / 8, 1), 0.02);

    for (let i = 1; i < 6; i++) s.cable(net(0, i / 6), net(1, i / 6), 0.02);

    // And a ladder laid up to the deck, with a rail either side.
    const bottom: Plan = [4549.7, -4172.7];
    const top: Plan = [4550.9, -4170.3];
    const long = Math.hypot(top[0] - bottom[0], top[1] - bottom[1]);

    const climb = from(
      bottom,
      (Math.atan2(top[0] - bottom[0], top[1] - bottom[1]) * 180) / Math.PI
    );

    s.use(RAIL);

    for (const side of [-0.42, 0.42]) {
      s.beam(at(climb(0, side), 0.05), at(climb(long, side), 1.4), 0.07, 0.12);
      s.beam(at(climb(0.2, side), 0.9), at(climb(long, side), 2.1), 0.05);
      s.beam(at(climb(0.2, side), 0), at(climb(0.2, side), 0.92), 0.06);
      s.beam(at(climb(long, side), 1.3), at(climb(long, side), 2.12), 0.06);
    }

    s.use(BOARDS);

    for (let i = 1; i < 10; i++) {
      const along = (long * i) / 10;
      const h = 0.08 + (1.35 * i) / 10;
      s.beam(at(climb(along, -0.4), h), at(climb(along, 0.4), h), 0.13, 0.05);
    }

    return s.build();
  },
};

export const seatounModels: Monument[] = [memorial, ship];
