import type { Elevation, Span } from "./elevation";

// The name on the front of the Dowse (dowse.ts): white letters on a black
// square, in a plain grotesque with round bowls and level ends, too big for the
// straight strokes of letters.ts. Each one's place, width and weight are
// measured off a photo of the sign, squared up.

/** How high the capitals are, and how thick the strokes, of their height. */
const CAPITAL = 0.735;
const STEM = 0.165;
const THIN = 0.145;
const HALF = STEM / 2;

/** How high the small letters' stems are, and their round tops. */
const SMALL = 0.74;
const ROUND = 0.765;

type Line = Span[];

interface Pen {
  /** A line of the same width all along, joined at its bends. */
  stroke(line: Line, wide?: number): void;
  /** A straight one from one height to another, its ends level. */
  leg(from: Span, to: Span): void;
}

/** Part of an oval, from one angle to another in degrees. */
function arc(
  [x, y]: Span,
  [rx, ry]: Span,
  from: number,
  to: number,
  step = 12
): Line {
  const n = Math.ceil(Math.abs(to - from) / step);

  return Array.from({ length: n + 1 }, (_, i): Span => {
    const angle = ((from + ((to - from) * i) / n) * Math.PI) / 180;

    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });
}

/** A stem with an arch out of it, `wide` between their middles. */
function arch(pen: Pen, x: number, wide: number) {
  const r = wide / 2;
  const top = ROUND - THIN / 2;

  pen.stroke([
    ...arc([x + r, top - r * 0.95], [r, r * 0.95], 172, 0),
    [x + wide, 0],
  ]);
}

type Letter =
  | "T"
  | "h"
  | "e"
  | "D"
  | "o"
  | "w"
  | "s"
  | "A"
  | "r"
  | "t"
  | "M"
  | "u"
  | "m";

/** Each letter `wide` across, from its own left edge. */
const LETTERS: Readonly<Record<Letter, (pen: Pen, wide: number) => void>> = {
  T(pen, wide) {
    pen.stroke(
      [
        [0, 1 - THIN / 2],
        [wide, 1 - THIN / 2],
      ],
      THIN
    );
    pen.leg([wide / 2, 0], [wide / 2, 1]);
  },
  h(pen, wide) {
    pen.leg([HALF, 0], [HALF, 1]);
    arch(pen, HALF, wide - STEM);
  },
  e(pen, wide) {
    const middle: Span = [wide / 2, (ROUND - 0.02) / 2];

    pen.stroke(
      [
        [HALF, middle[1] - 0.01],
        [wide - HALF * 0.6, middle[1] - 0.01],
      ],
      0.12
    );
    pen.stroke(
      arc(middle, [wide / 2 - HALF, (ROUND + 0.02 - THIN) / 2], -4, 322)
    );
  },
  D(pen, wide) {
    const [x, r] = [wide * 0.48, wide * 0.52 - HALF];
    const [low, high] = [THIN / 2, 1 - THIN / 2];

    pen.leg([HALF, 0], [HALF, 1]);
    pen.stroke([
      [HALF, high],
      ...arc([x, 0.5], [r, 0.5 - THIN / 2], 90, -90),
      [HALF, low],
    ]);
  },
  o(pen, wide) {
    pen.stroke(
      arc(
        [wide / 2, (ROUND - 0.02) / 2],
        [wide / 2 - HALF, (ROUND + 0.02 - THIN) / 2],
        0,
        360
      )
    );
  },
  w(pen, wide) {
    const [l, r] = [HALF, wide - HALF];
    const [p, q] = [wide * 0.29, wide * 0.71];

    pen.leg([p, 0], [l, SMALL]);
    pen.leg([p, 0], [wide / 2, SMALL]);
    pen.leg([q, 0], [wide / 2, SMALL]);
    pen.leg([q, 0], [r, SMALL]);
  },
  s(pen, wide) {
    const middle = wide / 2;
    const rx = middle - HALF;
    const ry = (ROUND + 0.02 - THIN) / 4;
    const [low, high] = [-0.02 + THIN / 2 + ry, ROUND - THIN / 2 - ry];

    pen.stroke([
      ...arc([middle, high], [rx * 0.94, ry], 14, 238),
      ...arc([middle, low], [rx, ry], 58, -166),
    ]);
  },
  A(pen, wide) {
    const [l, r] = [HALF * 1.05, wide - HALF * 1.05];

    pen.leg([l, 0], [wide / 2 - 0.02, 1]);
    pen.leg([r, 0], [wide / 2 + 0.02, 1]);
    pen.stroke(
      [
        [wide * 0.26, 0.29],
        [wide * 0.74, 0.29],
      ],
      0.135
    );
  },
  r(pen, wide) {
    const r = wide - HALF;

    pen.leg([HALF, 0], [HALF, SMALL]);
    pen.stroke(
      arc([wide, ROUND - THIN / 2 - r * 0.86], [r, r * 0.86], 172, 90)
    );
  },
  t(pen, wide) {
    const x = wide * 0.46;

    pen.stroke([
      [x, 0.95],
      ...arc([x + 0.14, 0.2], [0.14, 0.13], 180, 270),
      [wide, 0.068],
    ]);
    pen.stroke(
      [
        [0, SMALL - 0.065],
        [wide * 0.97, SMALL - 0.065],
      ],
      0.13
    );
  },
  M(pen, wide) {
    pen.leg([HALF, 0], [HALF, 1]);
    pen.leg([wide - HALF, 0], [wide - HALF, 1]);
    pen.leg([wide / 2, 0], [HALF * 1.3, 1]);
    pen.leg([wide / 2, 0], [wide - HALF * 1.3, 1]);
  },
  u(pen, wide) {
    const r = (wide - STEM) / 2;

    pen.stroke([
      [HALF, SMALL],
      ...arc([HALF + r, THIN / 2 + r * 0.95 - 0.02], [r, r * 0.95], 180, 352),
    ]);
    pen.leg([wide - HALF, 0], [wide - HALF, SMALL]);
  },
  m(pen, wide) {
    const step = (wide - STEM) / 2;

    pen.leg([HALF, 0], [HALF, SMALL]);
    arch(pen, HALF, step);
    arch(pen, HALF + step, step);
  },
};

/** Each line's foot, and each letter's left edge and width, in metres. */
const NAME: [foot: number, letters: [Letter, number, number][]][] = [
  [
    7.07,
    [
      ["T", 0.84, 0.6],
      ["h", 1.48, 0.48],
      ["e", 2.04, 0.53],
    ],
  ],
  [
    6.27,
    [
      ["D", 0.82, 0.62],
      ["o", 1.5, 0.55],
      ["w", 2.06, 0.77],
      ["s", 2.85, 0.47],
      ["e", 3.36, 0.53],
    ],
  ],
  [
    5.47,
    [
      ["A", 0.84, 0.67],
      ["r", 1.56, 0.33],
      ["t", 1.92, 0.36],
    ],
  ],
  [
    4.65,
    [
      ["M", 0.82, 0.76],
      ["u", 1.67, 0.49],
      ["s", 2.22, 0.47],
      ["e", 2.74, 0.53],
      ["u", 3.35, 0.49],
      ["m", 3.92, 0.8],
    ],
  ],
];

/** The name, its letters' faces `v` m out from the wall. */
export function name(wall: Elevation, v: number) {
  for (const [foot, letters] of NAME)
    for (const [letter, left, wide] of letters) {
      const quad = (corners: Span[]) =>
        wall.face(
          corners.map(([x, y]) => [left + x * CAPITAL, foot + y * CAPITAL, v]),
          [0, 0, 1]
        );

      LETTERS[letter](
        {
          stroke(line, width = STEM) {
            const edge = line.map((p, i): [Span, Span] => {
              const [a, c] = [line[i - 1] ?? p, line[i + 1] ?? p];

              const [before, after] = [
                Math.atan2(p[1] - a[1], p[0] - a[0]),
                Math.atan2(c[1] - p[1], c[0] - p[0]),
              ];

              const [s, e] = [
                a === p ? after : before,
                c === p ? before : after,
              ];

              const turn = Math.atan2(Math.sin(e - s), Math.cos(e - s));
              const way = s + turn / 2 + Math.PI / 2;
              const reach = width / 2 / Math.cos(turn / 2);
              const [dx, dy] = [Math.cos(way) * reach, Math.sin(way) * reach];

              return [
                [p[0] - dx, p[1] - dy],
                [p[0] + dx, p[1] + dy],
              ];
            });

            for (let i = 1; i < edge.length; i++)
              quad([edge[i - 1][0], edge[i][0], edge[i][1], edge[i - 1][1]]);
          },
          leg(from, to) {
            const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
            const half = (HALF * Math.hypot(dx, dy)) / Math.abs(dy);

            quad([
              [from[0] - half, from[1]],
              [from[0] + half, from[1]],
              [to[0] + half, to[1]],
              [to[0] - half, to[1]],
            ]);
          },
        },
        wide / CAPITAL
      );
    }
}
