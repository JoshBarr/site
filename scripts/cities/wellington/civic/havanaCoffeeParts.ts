import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation, Span } from "./elevation";
import type { RoundedWall } from "./roundedWall";
import { roll } from "./weathered";

// What's inside Havana Coffee Works that shows through its glass, and what's
// painted and hung on it. The café's tables and shelves are where a photo of
// 2026 has them, and the floors over it are made up.

const LIGHT = 0xffffff;

const grey = (k: number) => Math.round(k) * 0x010101;

/** One floor right along the front: its back wall in panels, and its lamps. */
function floor(
  b: ModelBuilder,
  w: RoundedWall,
  [l, r]: Span,
  [low, high]: Span,
  { deep, glow, seed }: { deep: number; glow: number; seed: number }
) {
  b.use(0x585858, grey(glow * 0.35));
  w.strip(
    [l, r],
    [
      [-deep, low],
      [-0.2, low],
    ],
    [0, 1]
  );
  b.use(0xb0b0b0, grey(glow * 0.8));
  w.strip(
    [l, r],
    [
      [-deep, high],
      [-0.2, high],
    ],
    [0, -1]
  );

  const n = Math.round((r - l) / 2.2);

  for (let i = 0; i < n; i++) {
    const span: Span = [l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n];
    const chance = roll(seed + i * 131);
    b.use(grey(0x70 + 0x38 * chance), grey(glow * (0.75 + 0.5 * chance)));
    w.face(span, [low, high], -deep);

    // Racks and shelves stand in front of some of it.
    if (chance > 0.35) {
      const tone = 0x40 + 0x50 * roll(seed + i * 77);
      b.use(grey(tone), grey(tone * 0.5));
      w.block(
        [span[0] + 0.3, span[1] - 0.3],
        [low, low + 0.9 + 1.1 * roll(seed + i * 53)],
        -deep + 0.6,
        -deep
      );
    }

    const middle = (span[0] + span[1]) / 2;
    b.use(0x808080, LIGHT);
    w.block(
      [middle - 0.5, middle + 0.5],
      [high - 0.1, high - 0.05],
      -deep * 0.45,
      -deep * 0.45 - 0.12
    );
  }

  // Its two ends.
  b.use(0x8a8a8a, grey(glow * 0.7));

  for (const [s, side] of [
    [l, 1],
    [r, -1],
  ])
    b.quad(
      w.at([s - side, (low + high) / 2, -deep / 2]),
      w.at([s, low, -deep]),
      w.at([s, low, -0.2]),
      w.at([s, high, -0.2]),
      w.at([s, high, -deep])
    );
}

/** The rooms along the front of all three floors. */
export function rooms(b: ModelBuilder, w: RoundedWall, end: number) {
  floor(b, w, [0.3, 8.8], [-1.1, 3.6], { deep: 3.4, glow: 0x80, seed: 5 });
  floor(b, w, [9.3, end - 0.25], [2.0, 3.75], {
    deep: 3.2,
    glow: 0x8c,
    seed: 23,
  });
  floor(b, w, [0.3, end - 0.25], [5.0, 6.95], {
    deep: 3.2,
    glow: 0x94,
    seed: 61,
  });
  floor(b, w, [17.6, end - 0.25], [-1.15, 1.5], {
    deep: 3.6,
    glow: 0x64,
    seed: 97,
  });
}

/** The café on the corner: shelves of coffee, round tables and globe lamps. */
export function cafe(b: ModelBuilder, w: RoundedWall) {
  // Stock on shelves against the first window.
  for (const [i, y] of [-0.62, -0.22, 0.18, 0.58].entries()) {
    b.use(0x4c4c4c, 0x282828);
    w.block([19.9, 21.55], [y - 0.03, y], -0.35, -0.7);

    for (let k = 0; k < 9; k++) {
      const chance = roll(i * 37 + k * 11 + 3);

      if (chance < 0.18) continue;
      const s = 19.98 + k * 0.175;
      const tone = 0x58 + 0x70 * chance;
      b.use(grey(tone), grey(tone * 0.7));
      w.block([s, s + 0.13], [y, y + 0.16 + 0.12 * chance], -0.42, -0.62);
    }
  }

  // Round tables by the glass, with somebody's chair at each.
  b.sides = 10;

  for (const [i, s] of [22.95, 23.8, 24.9, 25.6, 27, 27.8, 29].entries()) {
    const out = -0.95 - (i % 2) * 0.45;
    const at = (y: number): Vec => w.at([s, y, out]);
    b.use(0xb4b4b4, 0x8c8c8c);
    b.cylinder(at(-0.42), at(-0.38), 0.32);
    b.use(0x3c3c3c, 0x181818);
    b.sides = 5;
    b.cylinder(at(-1.12), at(-0.42), 0.03);
    b.sides = 10;
    b.use(0x3c3c3c, 0x202020);
    w.block([s + 0.36, s + 0.72], [-0.72, -0.68], out + 0.15, out - 0.2);
    w.block([s + 0.68, s + 0.72], [-1.12, -0.3], out + 0.15, out - 0.2);
  }

  // The counter, and the roaster behind it.
  b.use(0x606060, 0x343434);
  w.block([26.3, 29.4], [-1.15, -0.1], -2.3, -2.9);
  b.use(0x3a3a3a, 0x1c1c1c);
  b.cylinder(w.at([23.1, -0.1, -2.6]), w.at([24.2, -0.1, -2.6]), 0.5);
  b.sides = 6;

  for (let i = 0; i < 9; i++) {
    const s = 22.7 + i * 0.86;
    const [y, out] = [0.72 + 0.2 * roll(i * 7 + 1), -0.8 - 1.2 * roll(i * 5)];
    b.use(0x808080, LIGHT);
    b.cylinder(w.at([s, y - 0.09, out]), w.at([s, y + 0.09, out]), 0.1);
    b.use(0x3a3a3a);
    w.block([s - 0.008, s + 0.008], [y + 0.09, 1.5], out + 0.008, out - 0.008);
  }

  b.sides = 8;
}

/**
 * The man in the sombrero who looks out of a window over the door, about the
 * middle of its pane. `v` is how far out the picture is.
 */
export function figure(e: Elevation, v: number) {
  const { b } = e;
  const foot = 2.26;

  const patch = (tone: number, points: readonly Span[], more: number) => {
    b.use(grey(tone), grey(tone * 0.6));
    e.face(
      points.map(([u, y]): Vec => [u, foot + y, v + more]),
      [0, 0, 1]
    );
  };

  const oval = (tone: number, [u, y]: Span, [wide, high]: Span, more: number) =>
    patch(
      tone,
      Array.from({ length: 12 }, (_, i): Span => {
        const angle = (i / 12) * Math.PI * 2;

        return [u + Math.cos(angle) * wide, y + Math.sin(angle) * high];
      }),
      more
    );

  patch(
    0xa8,
    [
      [-0.37, 0],
      [0.37, 0],
      [0.37, 1.08],
      [-0.37, 1.08],
    ],
    0
  );

  // His coat, and the shirt in it.
  patch(
    0x48,
    [
      [-0.33, 0],
      [0.33, 0],
      [0.28, 0.42],
      [0.1, 0.56],
      [-0.1, 0.56],
      [-0.28, 0.42],
    ],
    0.004
  );
  patch(
    0x98,
    [
      [-0.03, 0.02],
      [0.03, 0.02],
      [0.08, 0.52],
      [-0.08, 0.52],
    ],
    0.008
  );

  // Two belts of cartridges across it.
  for (const side of [-1, 1])
    patch(
      0x78,
      [
        [side * 0.24, 0.4],
        [side * 0.18, 0.45],
        [side * -0.24, 0.06],
        [side * -0.18, 0.02],
      ],
      0.012
    );

  // His hat, his face, and a moustache.
  oval(0x44, [0, 0.8], [0.36, 0.12], 0.014);
  oval(0x8c, [0, 0.67], [0.105, 0.15], 0.018);
  oval(0x54, [0, 0.8], [0.3, 0.06], 0.022);
  patch(
    0x44,
    [
      [-0.12, 0.82],
      [0.12, 0.82],
      [0.07, 1.02],
      [-0.07, 1.02],
    ],
    0.026
  );

  for (const side of [-1, 1])
    patch(
      0x3a,
      [
        [0, 0.64],
        [side * 0.12, 0.58],
        [side * 0.1, 0.62],
        [side * 0.03, 0.665],
      ],
      0.022
    );
}

/** The five-pointed star's outline, as five kites about its middle. */
function points(e: Elevation, [u, y]: Span, size: number, v: number) {
  const at = (turn: number, radius: number): Vec => {
    const angle = Math.PI / 2 + (turn * Math.PI) / 5;

    return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius, v];
  };

  for (let i = 0; i < 10; i += 2)
    e.face(
      [[u, y, v], at(i - 1, size * 0.42), at(i, size), at(i + 1, size * 0.42)],
      [0, 0, 1]
    );
}

/** The company's badge: a star in a ring, with a ribbon across it. */
export function star(e: Elevation, [u, y]: Span, size: number, v: number) {
  const { b } = e;
  b.use(0x585858);
  e.disc(u, y, size, v, { sides: 22, back: 0 });
  b.use(0x747474);
  e.disc(u, y, size * 0.93, v + 0.003, { sides: 22 });
  b.use(0x484848);
  e.disc(u, y, size * 0.72, v + 0.006, { sides: 20 });
  b.use(0xb8b8b8);
  points(e, [u, y], size * 0.74, v + 0.009);
  b.use(0xa8a8a8);
  e.face(
    [
      [u - size * 0.98, y - size * 0.02, v + 0.012],
      [u, y - size * 0.16, v + 0.012],
      [u + size * 0.98, y - size * 0.02, v + 0.012],
      [u + size * 0.98, y + size * 0.22, v + 0.012],
      [u, y + size * 0.12, v + 0.012],
      [u - size * 0.98, y + size * 0.22, v + 0.012],
    ].map(([a, c, d]): Vec => [a, c, d]),
    [0, 0, 1]
  );
  b.use(0x484848);
  e.letters("HAVANA", [u, y - size * 0.08, v + 0.016], size * 0.2, {
    weight: 0.2,
    depth: 0,
    flat: true,
  });
}

/** The big painting on the tower's side: a badge over a street of roofs. */
export function painted(e: Elevation) {
  const { b } = e;
  const v = 0.012;

  const patch = (tone: number, points: readonly Span[], more = 0) => {
    b.use(grey(tone));
    e.face(
      points.map(([u, y]): Vec => [u, y, v + more]),
      [0, 0, 1]
    );
  };

  patch(0x5a, [
    [0.25, 1.1],
    [5.4, 1.1],
    [5.4, 7.6],
    [0.25, 7.6],
  ]);

  // Rays from behind the badge, and hills under it.
  for (let i = 0; i < 9; i++) {
    const [a, c] = [i, i + 0.45].map((k) => Math.PI * (0.04 + k * 0.105));

    patch(
      i % 2 ? 0x70 : 0x7c,
      [
        [2.8, 5.4],
        [2.8 + Math.cos(a) * 2.15, 5.4 + Math.sin(a) * 2.15],
        [2.8 + Math.cos(c) * 2.15, 5.4 + Math.sin(c) * 2.15],
      ],
      0.003
    );
  }

  patch(
    0x48,
    [
      [0.25, 1.1],
      [5.4, 1.1],
      [5.4, 3.1],
      [4.1, 3.9],
      [2.9, 3.3],
      [1.5, 4],
      [0.25, 3],
    ],
    0.006
  );

  for (const [u, wide, high, tone] of [
    [0.4, 0.8, 1.6, 0x88],
    [1.3, 0.7, 2.1, 0x6c],
    [2.1, 1, 1.4, 0x9c],
    [3.2, 0.7, 1.9, 0x78],
    [4, 1.1, 1.5, 0x90],
  ]) {
    patch(
      tone,
      [
        [u, 1.1],
        [u + wide, 1.1],
        [u + wide, 1.1 + high],
        [u, 1.1 + high],
      ],
      0.009
    );

    for (const [m, n] of [
      [0.25, 0.5],
      [0.65, 0.5],
      [0.25, 0.8],
      [0.65, 0.8],
    ])
      patch(
        0x4a,
        [
          [u + wide * m, 1.1 + high * n - 0.2],
          [u + wide * m + 0.12, 1.1 + high * n - 0.2],
          [u + wide * m + 0.12, 1.1 + high * n],
          [u + wide * m, 1.1 + high * n],
        ],
        0.012
      );
  }

  star(e, [2.8, 5.5], 1.12, 0.05);
}
