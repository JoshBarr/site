import {
  type Plan,
  QUAYS,
} from "../../../../src/components/scene/port/wharfPlan";
import { beside, clip, DARK, Shore, STEEL, TIMBER, UNDER, WALL } from "./shore";
import type { Monument } from "./types";

// The sea wall along the promenade at Frank Kitts Park: a low concrete seat,
// with timber in place of it here and there, and rocks tipped against the
// outside. In two lengths, either side of where the Water Whirler's walkway
// goes out through it and as far again.
//
// Its line and the rocks' reach are from the council's aerial photo of 2025 and
// its levels from its lidar. The seat's size is from a photo, by eye. The rocks
// are as many and as big as the photo has, but each is made up.

const LINE = QUAYS.queens.find(({ shore }) => shore)!.path;

/** The promenade's level at the wall, by how far north it is: m. */
const LEVELS = [
  [-48, 1.9],
  [-75, 2],
  [-100, 2.1],
  [-130, 2.28],
  [-165, 2.45],
  [-210, 2.6],
  [-240, 2.7],
];

const levelAt = ([, n]: Plan) => {
  const i = Math.min(
    Math.max(
      LEVELS.findIndex(([north]) => north <= n),
      1
    ),
    LEVELS.length - 1
  );

  const [[a, low], [b, high]] = [LEVELS[i - 1], LEVELS[i]];

  return low + ((high - low) * (n - a)) / (b - a);
};

/** The gap for the Water Whirler's walkway, north to south. */
const GAP = [-73.4, -77.9];

/** Where the seat's timber, from its north end, and how long, m. */
const SEATS = [
  [-88, 3.6],
  [-116.8, 3.4],
  [-142, 3.6],
  [-171, 3.6],
  [-199, 3.6],
];

/** The lamp posts stand just inside it, north of here. */
const LAMPS = [-60.6, -89.5, -118.5, -147, -163, -182.5, -208, -233.6];

/** The seat's height over the promenade and its width, m. */
const HIGH = 0.46;
const WIDE = 0.55;

/** The line between two places on it, by how far north they are. */
function stretch(from: number, to: number): Plan[] {
  const open = clip([...LINE, [90, -234.6], [90, -48.5]], ([, n]) => from - n);

  return clip(open, ([, n]) => n - to)
    .filter(([e]) => e < 20)
    .toSorted(([, a], [, b]) => b - a)
    .filter(([, n], i, all) => !i || all[i - 1][1] - n > 0.05);
}

/** One of the globe lamps, four to a post. */
function lamp(s: Shore, p: Plan) {
  const h = levelAt(p);
  const height = 6.4;
  s.b.sides = 6;
  s.use(STEEL);
  s.b.cylinder(s.at(p, h), s.at(p, h, height), 0.075);
  s.b.cylinder(s.at(p, h), s.at(p, h, 0.9), 0.13);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + 0.4;

    const [e, n] = [
      p[0] + Math.cos(angle) * 0.42,
      p[1] + Math.sin(angle) * 0.42,
    ];

    s.use(STEEL).beam(s.at(p, h, height - 0.2), s.at([e, n], h, height), 0.05);
    s.globe(s.at([e, n], h, height + 0.16), 0.19);
  }

  s.b.sides = 8;
}

function length(
  id: string,
  name: string,
  middle: Plan,
  [from, to]: [number, number],
  seed: number
): Monument {
  return {
    id,
    name,
    site: Shore.site(middle),
    create() {
      const s = new Shore(middle);
      const whole = stretch(from, to);

      // The edge of the promenade, over where the ground drops away.
      s.use(0x7d7d7d).sweep(
        whole,
        [
          [0, (i) => levelAt(whole[i]) + 0.05],
          [4.6, (i) => levelAt(whole[i]) + 0.05],
          // And down into the ground, which dips here and there.
          [8, (i) => levelAt(whole[i]) - 0.42],
        ],
        { open: true }
      );

      const walls =
        from > GAP[0] && to < GAP[1]
          ? [stretch(from, GAP[0]), stretch(GAP[1], to)]
          : [whole];

      for (const wall of walls) {
        const top = (i: number) => levelAt(wall[i]);
        s.use(WALL).bar(wall, [-0.2, WIDE], [UNDER, top], [0, HIGH]);
        // The shadow under its lip.
        s.use(DARK).bar(wall, [WIDE, WIDE + 0.02], [top, top], [0, 0.09]);
      }

      for (const [n, long] of SEATS) {
        if (n > from || n - long < to) continue;
        const seat = stretch(n, n - long);
        const top = (i: number) => levelAt(seat[i]);
        s.use(TIMBER).bar(
          seat,
          [-0.28, WIDE + 0.08],
          [top, top],
          [0.1, HIGH + 0.05]
        );
      }

      for (const n of LAMPS)
        if (n <= from && n > to) lamp(s, beside(stretch(n, n - 1), 1)[0]);

      // None through the steps and the walkway that go out over them.
      s.rocks(whole, {
        wide: 6.2,
        top: 1.75,
        size: 1.3,
        seed,
        clear: ([e, n]) => {
          const across = (e + 13.85) * 0.397 + (n + 75.6) * 0.918;

          return Math.abs(across) < 2.5;
        },
      });

      return s.build();
    },
  };
}

export const frankKittsWall = [
  length(
    "frankKittsWallNorth",
    "Frank Kitts Park's sea wall, north",
    [-10, -96],
    [-48.6, -141.5],
    11
  ),
  length(
    "frankKittsWallSouth",
    "Frank Kitts Park's sea wall, south",
    [1, -188],
    [-141.5, -234.5],
    12
  ),
] as const;
