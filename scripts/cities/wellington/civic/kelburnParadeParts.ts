import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { bar, boards, ruled, strip, verge } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { roof } from "./sextonsCottage";
import { lines } from "./suburbParts";
import { brace } from "./thorndonParts";

// What the old wooden houses along Kelburn Parade share: weatherboards with a
// board up each corner, windows of several lights in white frames, hipped and
// gabled roofs with gutters, bays, steps and handrails.
//
// Each is set out along its own lines: `east` is towards the street, `south`
// uphill along it. Along a wall, `u` is less south for one that faces the
// street, less east for one that faces north, east for south, and south for
// the back.

interface Paints {
  wall: number;
  /** The shadow under each board. */
  joint: number;
  trim: number;
  roof: number;
  /** Lines on the roof, and what covers its ridges. */
  rib: number;
  cap: number;
  /** From one rib of iron to the next, or one course of tiles. */
  ribs?: number;
  courses?: number;
  /** From one board to the next. */
  every?: number;
}

interface WallLook {
  holes?: readonly Opening[];
  every?: number;
  /** How wide the boards up its corners are: none if they're 0. */
  corner?: number;
  /** Where its boards start, over the ground. */
  ground?: number;
}

interface Sash {
  /** Lights side by side. */
  lights?: number;
  /** How high its rails are, m. */
  rails?: readonly number[];
  /** How wide its frame is. */
  wide?: number;
  /** How far out the wall is. */
  v?: number;
  sill?: boolean;
  /** How far a small roof over it stands out. */
  hood?: number;
  paint?: number;
  /** Only its glass on a white board, for a side that's seen from far off. */
  slim?: boolean;
}

interface Hip {
  east: Span;
  south: Span;
  eave: number;
  /** Its two ends: twice the same for a roof that comes to a point. */
  ridge: readonly [Place, Place];
  top: number;
  /** Which of its slopes there are, of n, e, s and w. */
  sides?: string;
}

interface Gable {
  /** Where its ridge is along the wall, and how high. */
  middle: number;
  top: number;
  /** The feet of its slopes, left and right: along, and up. */
  eaves: readonly [Span, Span];
  /** How far the roof stands out from the wall. */
  out?: number;
  /** How far back its ridge goes, and the feet of its slopes: none for no roof. */
  back?: readonly [ridge: number, left: number, right: number];
  /** The wall under it, from side to side, and from how high. */
  wall?: readonly [left: number, right: number, foot: number];
  holes?: readonly Opening[];
  /** The top part stands out a little, from this height. */
  jetty?: number;
  barge?: number;
}

interface Oriel {
  foot: number;
  sill: number;
  head: number;
  eave: number;
  /** Its ridge, and how far back that goes. */
  top: number;
  back: number;
  lights?: number;
  rails?: readonly number[];
}

interface Door {
  paint?: number;
  v?: number;
  /** How far down from its head it's glazed, m. */
  light?: number;
}

interface Bay {
  foot: number;
  sill: number;
  head: number;
  /** How high the walls over its windows go. */
  top: number;
  /** How high its rails are. */
  rails?: readonly number[];
  /** Lights in each face, from the left: none for a blank one. */
  lights?: readonly number[];
  /** Its foot comes in under it, instead of going down to the ground. */
  sweep?: number;
  /** A low roof over it: how high, and how far out. */
  roof?: readonly [high: number, out: number];
  /** From the edges of each face to its windows. */
  inset?: number;
  slim?: boolean;
}

/** A house on its own lines, and all there is to build it with. */
export function house(degrees: number, paints: Paints) {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { on, at } = lines(b, degrees);
  const { wall: boarding, joint, trim, every: gap = 0.26 } = paints;

  // Its roof's greys, which a lower one behind may have its own of.
  let { roof: sheet, rib, cap: ridge, ribs, courses } = paints;

  function reroof(next: Pick<Paints, "roof" | "rib" | "cap" | "ribs">) {
    ({ roof: sheet, rib, cap: ridge, ribs } = next);
    courses = 0;
  }

  const over = (corners: Vec[]) =>
    roof(b, corners, {
      paint: sheet,
      line: rib,
      ribs,
      courses,
      under: trim,
      thick: 0.08,
    });

  /** A piece of roof, from [east, south, up]s. */
  const slope = (...corners: readonly Vec[]) =>
    over(corners.map(([e, s, y]) => at(e, s, y)));

  /** What covers a ridge, a hip or a gable's edge. */
  function cap(p: Vec, q: Vec, half = 0.05) {
    b.use(ridge);
    bar(b, at(...p), at(...q), half, [1, 0]);
  }

  /** From its left end to its right, as it's seen from outside. */
  const between = (left: Place, right: Place) =>
    new Elevation(b, on(...left), on(...right));

  function gutter(left: Place, right: Place, y: number) {
    const e = between(left, right);
    b.use(trim);
    e.block([-0.04, e.length + 0.04], [y - 0.14, y + 0.02], 0.05, -0.07);
  }

  function wall(
    e: Elevation,
    [l, r]: Span,
    [foot, top]: Span,
    { holes = [], every = gap, corner = 0.13, ground = 0 }: WallLook = {}
  ) {
    b.use(boarding);
    strip(e, [l, r], [foot, top], 0);

    if (every)
      boards(e, [Math.max(foot, ground), top], () => [l, r], {
        paint: joint,
        every,
        skip: holes,
      });

    if (!corner) return;

    b.use(trim);

    for (const u of [l, r - corner])
      e.block([u, u + corner], [foot, top], 0.035, 0, "upright");
  }

  function window(
    e: Elevation,
    hole: Opening,
    {
      lights = 1,
      rails = [],
      wide = 0.1,
      v = 0,
      sill = true,
      hood = 0,
      paint = trim,
      slim = false,
    }: Sash = {}
  ) {
    const [l, r] = hole.u;
    const [low, high] = hole.y;
    const out = v + (slim ? 0.05 : 0.09);

    e.glaze(glass, hole, {
      v: v + 0.07,
      across: 1,
      lit: 0.42,
      glow: 0xc4,
      behind: 0x3a,
    });

    b.use(paint);

    if (slim)
      for (const [us, ys] of [
        [
          [l - wide, l],
          [low, high],
        ],
        [
          [r, r + wide],
          [low, high],
        ],
        [
          [l - wide, r + wide],
          [high, high + wide],
        ],
      ] as const)
        strip(e, us, ys, out);
    else {
      for (const u of [l - wide, r])
        e.block([u, u + wide], [low, high], out, v, "upright");

      e.block([l - wide, r + wide], [high, high + wide], out, v);
    }

    if (sill)
      e.block(
        [l - wide - 0.05, r + wide + 0.05],
        [low - 0.09, low],
        v + 0.15,
        v
      );
    else strip(e, [l - wide, r + wide], [low - wide, low], out);

    for (let i = 1; i < lights; i++) {
      const u = l + ((r - l) * i) / lights;

      if (slim) strip(e, [u - 0.045, u + 0.045], [low, high], v + 0.078);
      else
        e.block(
          [u - 0.05, u + 0.05],
          [low, high],
          v + 0.088,
          v + 0.02,
          "upright"
        );
    }

    for (const y of rails)
      strip(e, [l, r], [y - 0.035, y + 0.035], v + (slim ? 0.08 : 0.076));

    if (!hood) return;

    const y = high + wide + 0.02;

    e.moulding(
      [l - wide - 0.12, r + wide + 0.12],
      [
        [v, y],
        [v + hood, y],
        [v + hood, y + 0.06],
        [v, y + 0.2],
      ]
    );
  }

  /** Slopes on all sides up to a ridge, or to a point, over their gutters. */
  function hip({
    east: [w, e],
    south: [n, s],
    eave,
    ridge: [p, q],
    top,
    sides = "nesw",
  }: Hip) {
    const [nw, ne, se, sw]: Vec[] = [
      [w, n, eave],
      [e, n, eave],
      [e, s, eave],
      [w, s, eave],
    ];

    const [first, last]: Vec[] = [
      [p[0], p[1], top],
      [q[0], q[1], top],
    ];

    const point = p[0] === q[0] && p[1] === q[1];
    // Its ridge goes north and south, or out to the street and back.
    const long = point || p[1] !== q[1];
    const both = point ? [first] : [first, last];
    const turned = both.toReversed();

    for (const [side, corners, left, right] of [
      ["n", long ? [nw, ne, first] : [nw, ne, ...turned], ne, nw],
      ["e", long ? [ne, se, ...turned] : [ne, se, last], se, ne],
      ["s", long ? [se, sw, last] : [se, sw, ...both], sw, se],
      ["w", long ? [sw, nw, ...both] : [sw, nw, first], nw, sw],
    ] as const) {
      if (!sides.includes(side)) continue;

      slope(...corners);
      gutter([left[0], left[1]], [right[0], right[1]], eave);
    }

    if (!point) cap(first, last);

    for (const [corner, end, pair] of [
      [nw, first, "nw"],
      [ne, long ? first : last, "ne"],
      [se, last, "se"],
      [sw, long ? last : first, "sw"],
    ] as const)
      if ([...pair].every((side) => sides.includes(side))) cap(corner, end);
  }

  /** The end of a house under its gable, and the two slopes behind it. */
  function gable(
    e: Elevation,
    {
      middle,
      top,
      eaves,
      out = 0.35,
      back,
      wall: under,
      holes = [],
      jetty,
      barge = 0.2,
    }: Gable
  ) {
    const [[l, lowLeft], [r, lowRight]] = eaves;

    const falls = [
      (top - lowLeft) / (middle - l),
      (top - lowRight) / (r - middle),
    ];

    const heightAt = (u: number) =>
      top - Math.abs(u - middle) * falls[u < middle ? 0 : 1];

    const edges = (y: number, [from, to]: Span): Span => [
      Math.max(from, middle - (top - 0.1 - y) / falls[0]),
      Math.min(to, middle + (top - 0.1 - y) / falls[1]),
    ];

    if (back)
      eaves.forEach(([u, y], i) => {
        const foot = back[i + 1];

        const corners = [
          e.at([middle, top, out]),
          e.at([middle, top, -back[0]]),
          ...(foot > -out ? [e.at([u, y, -foot])] : []),
          e.at([u, y, out]),
        ];

        over(corners);
      });

    const face = ([from, to]: Span, foot: number, v: number) => {
      b.use(boarding);
      e.face(
        [
          [from, foot, v],
          [to, foot, v],
          [to, Math.max(heightAt(to) - 0.07, foot), v],
          [middle, top - 0.07, v],
          [from, Math.max(heightAt(from) - 0.07, foot), v],
        ],
        [0, 0, 1]
      );
      boards(e, [foot, top - 0.3], (y) => edges(y, [from, to]), {
        paint: joint,
        every: gap,
        v: v + 0.008,
        skip: holes,
      });
    };

    if (under) face([under[0], under[1]], under[2], 0);

    if (under && jetty !== undefined) {
      const [from, to] = edges(jetty + 0.08, [under[0], under[1]]);
      face([from, to], jetty, 0.14);
      b.use(trim);
      e.block([from, to], [jetty - 0.1, jetty + 0.06], 0.19, 0);
    }

    b.use(trim);
    verge(
      e,
      [
        [l, lowLeft - 0.03],
        [middle, top - 0.03],
        [r, lowRight - 0.03],
      ],
      barge,
      out + 0.03,
      out - 0.05
    );
  }

  /** Faces round a bay whose corners are [along, out]s from the left. */
  function bay(
    e: Elevation,
    round: readonly Span[],
    {
      foot,
      sill,
      head,
      top,
      rails,
      lights = [],
      sweep,
      roof: lid,
      inset = 0.12,
      slim = false,
    }: Bay
  ) {
    const bottom = sweep === undefined ? foot : sill - 0.35;

    for (let i = 1; i < round.length; i++) {
      const face = new Elevation(
        b,
        e.place(...round[i - 1]),
        e.place(...round[i])
      );

      const count = lights[i - 1] ?? 1;

      const hole: Opening = {
        u: [inset, face.length - inset],
        y: [sill, head],
      };

      wall(face, [0, face.length], [bottom, top], {
        corner: 0,
        // What's left beside a window is too narrow to show its boards.
        holes: count ? [{ u: [-1, face.length + 1], y: hole.y }] : [],
        ground: Math.max(bottom, 0),
      });

      if (count)
        window(face, hole, { lights: count, rails, slim, sill: !slim });
    }

    const ring = (more: number, y: number) => {
      const middle = (round[0][0] + round[round.length - 1][0]) / 2;

      return round.map(([u, v], i): Vec => {
        const end = i === 0 || i === round.length - 1;
        const size = Math.hypot(u - middle, v) || 1;

        return e.at([
          u + ((u - middle) / size) * more,
          y,
          end ? v : v + (v / size) * more + more * 0.4,
        ]);
      });
    };

    if (sweep !== undefined) {
      // In to the wall, a step at a time.
      const middle = (round[0][0] + round[round.length - 1][0]) / 2;

      const at = (k: number, y: number) =>
        round.map(([u, v]): Vec =>
          e.at([middle + (u - middle) * (0.45 + 0.55 * k), y, v * k])
        );

      b.use(boarding);
      b.loft([at(1, bottom), at(0.6, (bottom + sweep) / 2), at(0.05, sweep)], {
        caps: false,
      });
    }

    if (!lid) return;

    const [high, out] = lid;
    b.use(trim);
    b.loft([ring(out, top - 0.06), ring(out, top + 0.1)]);
    b.use(sheet);
    b.loft([
      ring(out - 0.05, top + 0.1),
      round.map(([u], i): Vec => {
        const inner = Math.min(Math.max(i / (round.length - 1), 0.12), 0.88);
        const [l, r] = [round[0][0], round[round.length - 1][0]];

        return e.at([u * 0.3 + (l + (r - l) * inner) * 0.7, high, 0.02]);
      }),
    ]);
  }

  /**
   * A room upstairs on the splay of a corner, under a gable of its own. Its
   * corners go from left to right as they're seen, and it's open under it.
   */
  function oriel(
    round: readonly [Place, Place, Place, Place],
    { foot, sill, head, eave, top, back, lights = 2, rails }: Oriel
  ) {
    const face = between(round[1], round[2]);
    const middle = face.length / 2;

    const hole: Opening = {
      u: [middle - 0.85, middle + 0.85],
      y: [sill, head],
    };

    for (const i of [0, 2]) {
      const e = between(round[i], round[i + 1]);
      wall(e, [0, e.length], [foot, eave], { corner: 0 });
    }

    wall(face, [0, face.length], [foot, eave], { holes: [hole] });
    window(face, hole, { lights, rails });

    gable(face, {
      middle,
      top,
      eaves: [
        [-0.3, eave - 0.1],
        [face.length + 0.3, eave - 0.1],
      ],
      out: 0.3,
      back: [back, back * 0.75, back * 0.75],
      wall: [0, face.length, eave - 0.05],
      barge: 0.14,
    });

    b.use(trim);
    b.polygon(
      at(round[0][0], round[0][1], foot + 5),
      round.map(([e, s]) => at(e, s, foot))
    );
  }

  /** A door, with a pane in the top of it if it has a light. */
  function door(
    e: Elevation,
    [l, r]: Span,
    [foot, top]: Span,
    { paint = 0x5a5a5a, v = 0, light = 0 }: Door = {}
  ) {
    b.use(paint);
    strip(e, [l, r], [foot, top], v + 0.03);

    if (light)
      window(
        e,
        { u: [l + 0.16, r - 0.16], y: [top - light, top - 0.16] },
        { slim: true, sill: false, wide: 0.04, v }
      );

    b.use(trim);

    for (const u of [l - 0.11, r])
      e.block([u, u + 0.11], [foot, top], v + 0.09, v, "upright");

    e.block([l - 0.11, r + 0.11], [top, top + 0.12], v + 0.1, v);
  }

  /** Steps down from a door, away from the wall. */
  function steps(
    e: Elevation,
    [l, r]: Span,
    [low, high]: Span,
    [near, far]: Span,
    count: number,
    paint: number
  ) {
    b.use(paint);

    for (let i = 0; i < count; i++)
      e.block(
        [l, r],
        [low, high - ((high - low) * i) / count],
        near + ((far - near) * (i + 1)) / count,
        near + ((far - near) * i) / count
      );
  }

  /** A flat strip that's seen from both sides. */
  function slat(e: Elevation, u: Span, y: Span, v: number) {
    strip(e, u, y, v);
    e.face(
      [
        [u[0], y[0], v - 0.02],
        [u[1], y[0], v - 0.02],
        [u[1], y[1], v - 0.02],
        [u[0], y[1], v - 0.02],
      ],
      [0, 0, -1]
    );
  }

  /** A handrail on balusters, level or down a stair, from one end's foot to the other's. */
  function railing(
    e: Elevation,
    p: Span,
    q: Span,
    v: number,
    { high = 0.95, every = 0.24, paint = trim } = {}
  ) {
    b.use(paint);

    for (const up of [0.12, high])
      brace(e, [p[0], p[1] + up], [q[0], q[1] + up], 0.08, [
        v - 0.04,
        v + 0.04,
      ]);

    const count = Math.max(1, Math.round(Math.abs(q[0] - p[0]) / every));

    for (let i = 0; i <= count; i++) {
      const u = p[0] + ((q[0] - p[0]) * i) / count;
      const y = p[1] + ((q[1] - p[1]) * i) / count;
      const half = i % count ? 0.022 : 0.05;
      slat(e, [u - half, u + half], [y, y + high + (i % count ? 0 : 0.1)], v);
    }
  }

  /** A stair along a wall, from its foot to its head, with a rail on its open side. */
  function stair(
    e: Elevation,
    p: Span,
    q: Span,
    [near, far]: Span,
    { paint = trim, tread = 0x8a8a8a, count = 9 } = {}
  ) {
    b.use(paint);

    for (const v of [near, far])
      brace(e, [p[0], p[1] - 0.12], [q[0], q[1] - 0.12], 0.26, [v - 0.05, v]);

    b.use(tread);

    for (let i = 0; i < count; i++) {
      const at = (k: number) => p[0] + ((q[0] - p[0]) * k) / count;
      const [u, w] = [at(i), at(i + 1)];
      const y = p[1] + ((q[1] - p[1]) * (i + 1)) / count;
      e.block([Math.min(u, w), Math.max(u, w)], [y - 0.05, y], far, near);
    }

    railing(e, p, q, far, { paint, every: 0.36 });
  }

  /** A pane set in a roof, from [east, south, up]s on it. */
  function skylight(...corners: readonly Vec[]) {
    roof(
      b,
      corners.map(([e, s, y]) => at(e, s, y + 0.12)),
      { paint: 0x484848, line: trim, under: trim, thick: 0.16 }
    );
  }

  return {
    b,
    reroof,
    at,
    between,
    slope,
    cap,
    gutter,
    wall,
    window,
    hip,
    gable,
    bay,
    oriel,
    door,
    steps,
    railing,
    stair,
    skylight,

    /** Walls that face the street, the back, north and south. */
    front: (east: number) => ruled(b, on(east, 1), on(east, 0)),
    back: (east: number) => ruled(b, on(east, 0), on(east, 1)),
    north: (south: number) => ruled(b, on(1, south), on(0, south)),
    south: (south: number) => ruled(b, on(0, south), on(1, south)),

    finish: () => ({ solid: b.build(), glass: glass.build() }),
  };
}

export type House = ReturnType<typeof house>;
