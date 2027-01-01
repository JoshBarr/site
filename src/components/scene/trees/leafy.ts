import { barkLayer, SPRAY_ASPECT, sprayLayer } from "./foliage";
import {
  DATE_PALM,
  type Detail,
  FERN,
  KANUKA,
  MAHOE,
  MACROCARPA,
  NIKAU,
  RADIATA,
  RIMU,
  POPLAR,
  NORFOLK,
  PINE,
  POHUTUKAWA,
  SPECIES,
  STEM_ROOT,
  type TreeModel,
} from "./species";

// The kinds of tree as branches and leaves, a unit tall:
// each at the origin, its trunk, limbs and branches as tubes
// wrapped in its bark, and its leaves as cards at the branches' ends, each
// showing a spray of the kind's leaves (foliage.ts), cut out. One model
// serves four ways: close up; with fewer, larger cards and its finer
// branches left off, twice over, further away; and drawn into the
// impostors' atlas (impostor.ts), for every tree past those.

const FOLIAGE = [
  0.085, 0.045, 0.06, 0.07, 0.075, 0.054, 0.047, 0.041, 0.057, 0.091, 0.068,
  0.066,
];

const BARK = [
  0.1, 0.045, 0.055, 0.085, 0.035, 0.06, 0.05, 0.049, 0.06, 0.09, 0.05, 0.085,
];

type Point = [number, number, number];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const smoothstep = (from: number, to: number, value: number) => {
  const u = Math.min(Math.max((value - from) / (to - from), 0), 1);

  return u * u * (3 - 2 * u);
};

const add = (a: Point, b: Point, by = 1): Point => [
  a[0] + b[0] * by,
  a[1] + b[1] * by,
  a[2] + b[2] * by,
];

const between = (a: Point, b: Point, t: number): Point => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function unit([x, y, z]: Point): Point {
  const length = Math.hypot(x, y, z) || 1;

  return [x / length, y / length, z / length];
}

const UP: Point = [0, 1, 0];

/** A trunk, limb or branch: a tube along `points`. */
interface Stem {
  points: Point[];
  radii: number[];
  /** 0 the trunk, 1 a limb off it, and so on down to the twigs. */
  order: number;
}

/**
 * A card of leaves: a strip along `spine`, `half` wide each side of it along
 * `right`, showing the kind's spray from its foot at the spine's start.
 */
interface Card {
  spine: Point[];
  right: Point;
  half: number;
  /** Which way its face is taken to look, for the light. */
  face: Point;
  /** Its own shade of the kind's grey. */
  tone: number;
  /** 0..1, at random: the plainer models keep the cards under a share. */
  rank: number;
  /** Only the half of it out along `right`, from its spine. */
  halved?: boolean;
}

interface Plan {
  stems: Stem[];
  cards: Card[];
  /** The crown as a whole, for its shading: its middle's height and its radii. */
  crown: { middle: number; across: number; deep: number };
  /**
   * Whether the plainer models make do with fewer, larger cards (a crown
   * of sprays), or keep them all (a few fronds or branches, each one seen).
   */
  thins: boolean;
  /**
   * For one that doesn't: the share of its cards a plainer model has all the
   * same, and how much wider they are for it.
   */
  few?: Partial<Record<Detail, [share: number, wider: number]>>;
}

/** A seeded random number generator: 0..1. */
function seeded(seed: number) {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** What a plan's drawn with: the random numbers, and its parts so far. */
class Grower {
  readonly stems: Stem[] = [];
  readonly cards: Card[] = [];
  readonly random: () => number;
  private kind: number;

  constructor(kind: number, random: () => number) {
    this.kind = kind;
    this.random = random;
  }

  between(a: number, b: number) {
    return mix(a, b, this.random());
  }

  /** A direction, any at all. */
  anyway(): Point {
    const y = this.random() * 2 - 1;
    const angle = this.random() * Math.PI * 2;
    const level = Math.sqrt(1 - y * y);

    return [Math.cos(angle) * level, y, Math.sin(angle) * level];
  }

  /**
   * A stem from `from` to `to` that sets out along `heading` and bends
   * round, `r0` thick at its start and `r1` at its end.
   */
  stem(
    from: Point,
    to: Point,
    heading: Point,
    r0: number,
    r1: number,
    order: number,
    pieces = 3
  ) {
    const span = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const control = add(from, unit(heading), span * 0.45);
    const points: Point[] = [];
    const radii: number[] = [];

    for (let i = 0; i <= pieces; i++) {
      const t = i / pieces;

      points.push(
        between(between(from, control, t), between(control, to, t), t)
      );
      radii.push(mix(r0, r1, t ** 0.8));
    }

    this.stems.push({ points, radii, order });

    return {
      /** Where it is `t` of the way along, and which way it's going there. */
      at: (t: number) =>
        between(between(from, control, t), between(control, to, t), t),
      heading: (t: number) =>
        unit(add(between(control, to, t), between(from, control, t), -1)),
    };
  }

  /** One spray of leaves from `foot` toward `toward`, `length` long. */
  spray(foot: Point, toward: Point, outward: Point, length: number) {
    const along = unit(toward);

    // Its face looks out of the crown and up, as leaves turn to the light,
    // near enough: square to the way it points.
    const loose = unit(add(add(outward, UP, 0.6), this.anyway(), 0.7));
    let face = add(loose, along, -dot(loose, along));

    if (Math.hypot(...face) < 1e-3) face = cross(along, [1, 0, 0]);
    face = unit(face);

    this.cards.push({
      spine: [foot, add(foot, along, length)],
      right: cross(along, face),
      half: length / SPRAY_ASPECT[this.kind] / 2,
      face,
      tone: this.between(0.8, 1.2),
      rank: this.random(),
    });
  }

  /**
   * A branch's end, thick with sprays: `count` of them from about `at`,
   * `length` long, heading `outward` and up by `lift`, and every way by
   * `loose`.
   */
  tuft(
    at: Point,
    outward: Point,
    count: number,
    length: number,
    { lift = 0.3, loose = 1, bias = 0.7 } = {}
  ) {
    for (let i = 0; i < count; i++) {
      const toward = add(
        add(this.anyway(), outward, bias / loose),
        UP,
        lift / loose
      );

      const foot = add(at, this.anyway(), length * 0.22 * this.random());

      this.spray(foot, toward, outward, length * this.between(0.8, 1.15));
    }
  }
}

/** A frond off the top of a trunk. */
interface Frond {
  from: Point;
  /** Its bearing, and how far up from level it sets out, radians. */
  angle: number;
  up: number;
  /** How far it's turned down by its tip. */
  over: number;
  length: number;
  tone: number;
  pieces?: number;
  /** How far it's rolled over onto one edge. */
  roll?: number;
}

/** Arches a frond up, out and over. */
function arch(
  grower: Grower,
  kind: number,
  { from, angle, up, over, length, tone, pieces = 6, roll = 0 }: Frond
) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const spine: Point[] = [from];
  let at = from;

  for (let i = 0; i < pieces; i++) {
    const tilt = up - over * ((i + 0.5) / pieces) ** 1.4;
    const step = length / pieces;

    at = [
      at[0] + c * Math.cos(tilt) * step,
      at[1] + Math.sin(tilt) * step,
      at[2] + s * Math.cos(tilt) * step,
    ];
    spine.push(at);
  }

  grower.cards.push({
    spine,
    right: [-s * Math.cos(roll), Math.sin(roll), c * Math.cos(roll)],
    half: length / SPRAY_ASPECT[kind] / 2,
    face: UP,
    tone,
    rank: grower.random(),
  });
}

/**
 * Directions spread evenly over a sphere (a Fibonacci spiral), turned by
 * `phase` about the axis.
 */
function spread(count: number, phase: number): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) / count) * 2;
    const level = Math.sqrt(1 - y * y);
    const angle = i * 2.399_963 + phase;

    return [Math.cos(angle) * level, y, Math.sin(angle) * level];
  });
}

/** A crown's radius a way out from its middle, as a multiple: lumpy. */
function lump([x, y, z]: Point, seed: number) {
  const broad =
    Math.sin(x * 3.1 + seed) *
    Math.sin(y * 3.7 + seed * 1.7) *
    Math.sin(z * 3.3 + seed * 2.3);

  const fine = Math.sin((x + y) * 6.1 + seed * 3.1) * Math.sin((z - y) * 5.3);

  return broad + fine * 0.5;
}

interface Crown {
  /** The crown's middle, up the tree, and its radii across and up. */
  middle: number;
  across: number;
  deep: number;
  /** Nothing of it lower than this, of its depth from the middle: -1..1. */
  low: number;
  /** Branch ends in it, each a tuft; the share of them inside its shell. */
  ends: number;
  inner: number;
  /** How far its outline wanders, as a share. */
  lumps: number;
  /**
   * Where the trunk parts into limbs, up the tree; or 0 for a tree that's
   * several stems from the ground, `apart` from each other at their feet.
   */
  fork: number;
  apart: number;
  limbs: number;
  /** The trunk's radius. */
  trunk: number;
  /** A tuft's sprays: how many, how long, turned up by how much. */
  sprays: number;
  length: number;
  lift: number;
  /** Ends to a bough. */
  group: number;
}

/**
 * A tree whose trunk parts into limbs, they into boughs, and they into the
 * branchlets that carry its leaves: the leaves' places are picked first,
 * through the crown's shell, and the limbs are what reaches them.
 */
function broadleaf(grower: Grower, crown: Crown, seed: number): Plan {
  const { random } = grower;
  const phase = random() * Math.PI * 2;
  const { middle, across, deep, trunk } = crown;

  const ends = spread(Math.round((crown.ends * 2) / (1 - crown.low)), phase)
    .filter((way) => way[1] >= crown.low)
    .map((way) => {
      const reach =
        (random() < crown.inner
          ? grower.between(0.4, 0.68)
          : grower.between(0.76, 0.9)) *
        (1 + crown.lumps * lump(way, seed));

      const at: Point = [
        way[0] * across * reach,
        middle + way[1] * deep * reach,
        way[2] * across * reach,
      ];

      return {
        at,
        outward: unit([way[0] / across, way[1] / deep, way[2] / across]),
      };
    });

  type End = (typeof ends)[number];

  const centre = (group: End[]): Point => {
    const sum: Point = [0, 0, 0];

    for (const { at } of group) {
      sum[0] += at[0] / group.length;
      sum[1] += at[1] / group.length;
      sum[2] += at[2] / group.length;
    }

    return sum;
  };

  const lean: Point = [
    grower.between(-0.03, 0.03),
    0,
    grower.between(-0.03, 0.03),
  ];

  const top: Point = [lean[0], crown.fork, lean[2]];

  if (crown.fork > 0) {
    grower.stems.push({
      points: [
        [0, -STEM_ROOT, 0],
        [lean[0] * 0.1, 0.02, lean[2] * 0.1],
        [lean[0] * 0.6, crown.fork * 0.6, lean[2] * 0.6],
        top,
      ],
      radii: [trunk * 1.7, trunk * 1.15, trunk, trunk * 0.9],
      order: 0,
    });
  }

  // The limbs: one to each slice of the crown round the axis.
  const slices: End[][] = Array.from({ length: crown.limbs }, () => []);

  for (const end of ends) {
    const angle = Math.atan2(end.at[2], end.at[0]) + phase + Math.PI * 4;

    slices[
      Math.floor((angle / (Math.PI * 2)) * crown.limbs) % crown.limbs
    ].push(end);
  }

  for (const slice of slices) {
    if (slice.length === 0) continue;

    const middleOf = centre(slice);
    const angle = Math.atan2(middleOf[2], middleOf[0]);

    const foot: Point =
      crown.fork > 0
        ? top
        : [
            Math.cos(angle) * crown.apart,
            -STEM_ROOT,
            Math.sin(angle) * crown.apart,
          ];

    const elbow = between(foot, middleOf, 0.52);
    elbow[1] = mix(foot[1], middleOf[1], crown.fork > 0 ? 0.42 : 0.56);

    const limb = grower.stem(
      foot,
      elbow,
      crown.fork > 0
        ? [Math.cos(angle) * 0.5, 1, Math.sin(angle) * 0.5]
        : [Math.cos(angle) * 0.25, 1, Math.sin(angle) * 0.25],
      crown.fork > 0 ? trunk * 0.66 : trunk,
      trunk * 0.4,
      1,
      4
    );

    // Its boughs: the slice's ends gathered about a few of their number.
    const boughs = Math.max(Math.round(slice.length / crown.group), 1);

    let hearts = Array.from(
      { length: boughs },
      (_, i) => slice[Math.floor(((i + 0.5) / boughs) * slice.length)].at
    );

    let groups: End[][] = [];

    for (let pass = 0; pass < 2; pass++) {
      groups = hearts.map(() => []);

      for (const end of slice) {
        let nearest = 0;
        let best = Infinity;

        hearts.forEach((heart, i) => {
          const away = Math.hypot(
            end.at[0] - heart[0],
            end.at[1] - heart[1],
            end.at[2] - heart[2]
          );

          if (away < best) [best, nearest] = [away, i];
        });

        groups[nearest].push(end);
      }

      hearts = groups.map((group, i) =>
        group.length ? centre(group) : hearts[i]
      );
    }

    groups.forEach((group, i) => {
      if (group.length === 0) return;

      const from = i % 2 ? 1 : grower.between(0.62, 0.85);
      const start = limb.at(from);
      const knee = between(start, hearts[i], 0.55);

      const bough = grower.stem(
        start,
        knee,
        limb.heading(from),
        trunk * 0.3,
        trunk * 0.2,
        2,
        3
      );

      for (const end of group) {
        grower.stem(
          knee,
          end.at,
          bough.heading(1),
          Math.max(trunk * 0.13, 0.0035),
          Math.max(trunk * 0.05, 0.002),
          3,
          2
        );

        grower.tuft(end.at, end.outward, crown.sprays, crown.length, {
          lift: crown.lift,
        });

        // And a few back along the branchlet, so the crown's not a shell.
        const back = between(knee, end.at, grower.between(0.45, 0.8));

        grower.tuft(back, end.outward, 3, crown.length, {
          lift: crown.lift,
          loose: 1.6,
        });
      }
    });
  }

  return {
    stems: grower.stems,
    cards: grower.cards,
    crown: { middle, across, deep },
    thins: true,
  };
}

/**
 * Māhoe: a pale trunk that soon forks, and a rounded, uneven crown of thin
 * leaves that hang a little.
 */
function mahoe(grower: Grower, seed: number): Plan {
  const R = SPECIES[MAHOE].aspect;

  return broadleaf(
    grower,
    {
      middle: 0.62,
      across: R,
      deep: 0.37,
      low: -0.72,
      ends: 44,
      inner: 0.25,
      lumps: 0.22,
      fork: grower.between(0.18, 0.28),
      apart: 0,
      limbs: 4,
      trunk: 0.02,
      sprays: 12,
      length: 0.1,
      lift: 0.05,
      group: 4,
    },
    seed
  );
}

/**
 * Pōhutukawa: wider than it's tall, on thick stems that part at the ground
 * and sprawl, its leaves a dense dome over a bare inside.
 */
function pohutukawa(grower: Grower, seed: number): Plan {
  const R = SPECIES[POHUTUKAWA].aspect;

  return broadleaf(
    grower,
    {
      middle: 0.42,
      across: R,
      deep: 0.56,
      low: -0.12,
      ends: 64,
      inner: 0.12,
      lumps: 0.16,
      fork: 0,
      apart: 0.035,
      limbs: 4 + Math.floor(grower.random() * 2),
      trunk: 0.036,
      sprays: 11,
      length: 0.115,
      lift: 0.5,
      group: 4,
    },
    seed
  );
}

/**
 * Kānuka: a few thin, leaning stems, bare most of the way, under a light,
 * uneven head of fine sprays.
 */
function kanuka(grower: Grower, seed: number): Plan {
  const R = SPECIES[KANUKA].aspect;

  return broadleaf(
    grower,
    {
      middle: 0.72,
      across: R,
      deep: 0.27,
      low: -0.55,
      ends: 40,
      inner: 0.3,
      lumps: 0.3,
      fork: 0,
      apart: 0.02,
      limbs: 3,
      trunk: 0.015,
      sprays: 11,
      length: 0.1,
      lift: 0.7,
      group: 4,
    },
    seed
  );
}

/**
 * A pine: a tall trunk bare to half its height, and heavy limbs that leave
 * it level and turn up at their ends, needles in tufts on the shoots.
 */
function pine(grower: Grower): Plan {
  const R = SPECIES[PINE].aspect;
  const { random } = grower;
  const phase = random() * Math.PI * 2;
  const wander: Point = [grower.between(-0.012, 0.012), 0.5, 0];
  const tip: Point = [0, 0.9, 0];
  const length = 0.075;

  const trunk = grower.stem(
    [0, 0.02, 0],
    tip,
    add(wander, [0, 0.5, 0]),
    0.019,
    0.004,
    0,
    5
  );

  grower.stems.push({
    points: [
      [0, -STEM_ROOT, 0],
      [0, 0.02, 0],
    ],
    radii: [0.03, 0.019],
    order: 0,
  });

  const limbs = 13;

  for (let i = 0; i < limbs; i++) {
    // Old pines lose limbs: the odd one's a stub.
    if (random() < 0.12) continue;

    const t = i / (limbs - 1);
    const up = mix(0.4, 0.92, t ** 0.9);
    const angle = i * 2.4 + phase + grower.between(-0.4, 0.4);
    const reach = R * mix(1, 0.34, t ** 1.4) * grower.between(0.72, 1);
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const from = trunk.at(up);
    const rise = reach * mix(0.25, 0.75, t) * grower.between(0.7, 1.2);

    const to: Point = [
      from[0] + c * reach,
      from[1] + rise,
      from[2] + s * reach,
    ];

    const out: Point = [c, 0.15, s];

    const limb = grower.stem(from, to, out, mix(0.009, 0.004, t), 0.0025, 1, 4);

    grower.tuft(to, unit([c, 0.8, s]), 14, length, { lift: 0.5, loose: 1.3 });

    // Shoots off its outer half, to either side.
    const shoots = Math.round(mix(6, 3, t));

    for (let k = 0; k < shoots; k++) {
      const along = mix(0.4, 0.92, (k + random()) / shoots);
      const side = k % 2 ? 1 : -1;
      const turn = side * grower.between(0.6, 1.2);
      const [sc, ss] = [Math.cos(angle + turn), Math.sin(angle + turn)];
      const far = reach * grower.between(0.22, 0.4) * (1.2 - along * 0.5);
      const start = limb.at(along);

      const end: Point = [
        start[0] + sc * far,
        start[1] + far * grower.between(0.25, 0.7),
        start[2] + ss * far,
      ];

      grower.stem(start, end, [sc, 0.2, ss], 0.003, 0.0018, 2, 2);
      grower.tuft(end, unit([sc, 0.8, ss]), 11, length, {
        lift: 0.5,
        loose: 1.3,
      });
    }
  }

  grower.tuft(tip, UP, 14, length, { lift: 0.8 });

  return {
    stems: grower.stems,
    cards: grower.cards,
    crown: { middle: 0.7, across: R, deep: 0.3 },
    thins: true,
  };
}

/**
 * A tree fern, ponga or mamaku: a dark trunk rough with old stalks, and a
 * rosette of long fronds arching up, out and over from its top; under them,
 * a few dead ones hanging down it.
 */
function fern(grower: Grower): Plan {
  const R = SPECIES[FERN].aspect;
  const { random } = grower;
  const phase = random() * Math.PI * 2;
  const top = grower.between(0.74, 0.8);
  const head: Point = [0, top, 0];

  grower.stem(
    [0, -STEM_ROOT, 0],
    head,
    [grower.between(-0.1, 0.1), 1, grower.between(-0.1, 0.1)],
    0.032,
    0.024,
    0,
    3
  );

  const fronds = 17;

  for (let i = 0; i < fronds; i++) {
    // Round and round, the youngest steepest, in the middle.
    const young = i / (fronds - 1);

    arch(grower, FERN, {
      from: head,
      angle: i * 2.4 + phase + grower.between(-0.2, 0.2),
      up: mix(0.35, 1.2, young ** 1.5) + grower.between(-0.08, 0.08),
      over: mix(1.25, 0.9, young) + grower.between(-0.1, 0.15),
      length: R * mix(1.25, 0.8, young ** 2) * grower.between(0.9, 1.05),
      tone: grower.between(0.9, 1.2),
    });
  }

  for (let i = 0; i < 6; i++) {
    arch(grower, FERN, {
      from: head,
      angle: i * 1.05 + phase + grower.between(-0.3, 0.3),
      up: grower.between(-0.5, -0.2),
      over: grower.between(0.8, 1),
      length: R * grower.between(0.7, 0.95),
      tone: 0.45,
    });
  }

  return {
    stems: grower.stems,
    cards: grower.cards,
    crown: { middle: top, across: R, deep: 0.3 },
    thins: false,
    few: { far: [0.55, 1.45] },
  };
}

/**
 * A Norfolk Island pine: a straight trunk to the top, and whorls of branches
 * in tiers with sky between them. Each is a plume of rope-like branchlets
 * swept up off it, that goes out level and turns up at its tip. Drawn from
 * photographs of Oriental Parade's, which come in two forms. The young ones
 * are open cones, every tier a star. The old ones have a longer bare trunk,
 * boughs that hang more and are bare near it, and a blunter head.
 */
function norfolk(grower: Grower, _seed: number, variant: number): Plan {
  const R = SPECIES[NORFOLK].aspect;
  const old = variant === NORFOLK_OLD;
  const { random } = grower;
  const phase = random() * Math.PI * 2;
  const tiers = old ? 15 : 14;
  const low = old ? 0.2 : 0.13;

  grower.stem([0, -STEM_ROOT, 0], [0, 0.97, 0], UP, 0.018, 0.0025, 0, 5);

  for (let tier = 0; tier < tiers; tier++) {
    const t = tier / (tiers - 1);
    const up = mix(low, 0.955, t ** 0.95);

    // Widest a few tiers up: the lowest are in the others' shade.
    const spread =
      (old ? (1 - t ** 1.9) ** 0.8 : 1 - t ** 1.12) *
      mix(old ? 0.72 : 0.86, 1, smoothstep(0, 0.2, t));

    const reach = R * mix(0.1, 1, spread);
    const branches = tier > tiers - 4 ? 5 : 6;

    for (let b = 0; b < branches; b++) {
      // Old ones have lost a few.
      if (old && t < 0.8 && random() < 0.1) continue;

      const angle =
        ((b + grower.between(-0.16, 0.16)) / branches) * Math.PI * 2 +
        phase +
        tier * 0.63;

      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const far = reach * grower.between(old ? 0.74 : 0.84, 1.04);
      const sag = (old ? 0.12 : 0.05) * grower.between(0.6, 1.4);
      const turn = (old ? 0.13 : 0.2) * grower.between(0.7, 1.3);
      // Out level, or up toward the top, sagging, and its tip turned up.
      const rise = mix(0.02, 0.5, t ** 1.6);

      const along = (out: number): Point => [
        c * far * out,
        up +
          far * (rise * out - sag * Math.sin(Math.PI * out) + turn * out ** 4),
        s * far * out,
      ];

      grower.stems.push({
        points: [along(0), along(0.55), along(0.92)],
        radii: [mix(0.0055, 0.0025, t), mix(0.0035, 0.002, t), 0.001],
        // An old one's bare boughs are seen, so the plainest model has them.
        order: old ? 1 : 2,
      });

      const foot = old ? mix(0.3, 0.05, t) : 0.06;

      const spine = [foot, mix(foot, 1, 0.45), mix(foot, 1, 0.77), 1].map(
        along
      );

      const half =
        ((far * (1 - foot)) / SPRAY_ASPECT[NORFOLK] / 2) *
        mix(1, 1.9, t) *
        grower.between(0.9, 1.15);

      const tone = grower.between(0.85, 1.15);

      // Four combs of branchlets along it: a trough, and two steeper.
      for (const [lean, rank] of PLUME) {
        const level = Math.cos(lean) * (b % 2 ? 1 : -1);

        grower.cards.push({
          spine,
          right: [-s * level, Math.sin(lean), c * level],
          half,
          face: UP,
          tone: tone * (rank < 0.5 ? 1.1 : 0.95),
          rank,
          halved: true,
        });
      }
    }
  }

  // The leader: a few short branchlets straight up round it.
  for (let i = 0; i < 3; i++) {
    const angle = phase + i * 2.1;

    grower.cards.push({
      spine: [
        [0, 0.93, 0],
        [0, 1, 0],
      ],
      right: [Math.cos(angle), 0, Math.sin(angle)],
      half: 0.011,
      face: [-Math.sin(angle), 0.3, Math.cos(angle)],
      tone: 1,
      rank: 0,
    });
  }

  return {
    stems: grower.stems,
    cards: grower.cards,
    crown: { middle: 0.5, across: R, deep: 0.5 },
    thins: false,
    few: { mid: [0.8, 1.08], far: [0.5, 1.35] },
  };
}

/** Which of a Norfolk Island pine's shapes is the old one. */
const NORFOLK_OLD = 1;

/**
 * How steeply each comb of a branch's plume stands, radians, and its rank:
 * the steep pair, seen from the side, is the last to go.
 */
const PLUME = [
  [1.05, 0.2],
  [Math.PI - 1.05, 0.3],
  [0.25, 0.7],
  [Math.PI - 0.25, 0.9],
] as const;

/**
 * A Canary Island date palm: a trunk as thick as a barrel, rough with the
 * stubs of old fronds and swollen under the head, and a ball of long stiff
 * ones, from straight up to hanging, each bending over at its tip. The second
 * shape's a young one, all head on a short trunk.
 */
function datePalm(grower: Grower, _seed: number, variant: number): Plan {
  const R = SPECIES[DATE_PALM].aspect;
  const phase = grower.random() * Math.PI * 2;
  const top = variant === YOUNG ? 0.46 : 0.62;
  const thick = variant === YOUNG ? 0.055 : 0.042;

  grower.stems.push({
    points: [
      [0, -STEM_ROOT, 0],
      [0, 0.03, 0],
      [0, top - 0.17, 0],
      [0, top - 0.06, 0],
      [0, top + 0.02, 0],
    ],
    radii: [thick * 1.35, thick * 1.05, thick, thick * 1.45, thick * 0.6],
    order: 0,
  });

  const fronds = 74;

  for (let i = 0; i < fronds; i++) {
    const young = i / (fronds - 1);

    arch(grower, DATE_PALM, {
      from: [0, mix(top - 0.05, top + 0.02, young), 0],
      angle: i * 2.4 + phase + grower.between(-0.15, 0.15),
      up: mix(-0.6, 1.45, young ** 0.9) + grower.between(-0.08, 0.08),
      over: mix(0.75, 1.15, young) + grower.between(-0.1, 0.15),
      length: R * mix(1.02, 0.9, young) * grower.between(0.93, 1.05),
      tone: mix(0.7, 1.15, young ** 0.5) * grower.between(0.9, 1.1),
      pieces: 4,
      roll: grower.between(-0.6, 0.6),
    });
  }

  return {
    stems: grower.stems,
    cards: grower.cards,
    crown: { middle: top, across: R, deep: 0.4 },
    thins: false,
    few: { mid: [0.6, 1.4], far: [0.34, 2] },
  };
}

/** Which of a palm's shapes is the young one. */
const YOUNG = 1;

/**
 * A nīkau: a slim ringed trunk, the smooth bulb of its fronds' bases on top,
 * and a shuttlecock of them, steep and close, leaning out at their tips.
 * They fall when they die, so none hang. The second shape's a young one.
 */
function nikau(grower: Grower, _seed: number, variant: number): Plan {
  const R = SPECIES[NIKAU].aspect;
  const phase = grower.random() * Math.PI * 2;
  const top = variant === YOUNG ? 0.5 : 0.66;
  const thick = variant === YOUNG ? 0.017 : 0.0135;

  grower.stems.push({
    points: [
      [0, -STEM_ROOT, 0],
      [0, 0.02, 0],
      [0, top - 0.09, 0],
      [0, top - 0.055, 0],
      [0, top + 0.01, 0],
    ],
    radii: [thick * 1.5, thick * 1.1, thick, thick * 2.1, thick * 0.9],
    order: 0,
  });

  const fronds = 20;

  for (let i = 0; i < fronds; i++) {
    const young = i / (fronds - 1);

    arch(grower, NIKAU, {
      from: [0, top, 0],
      angle: i * 2.4 + phase + grower.between(-0.2, 0.2),
      up: mix(0.6, 1.45, young) + grower.between(-0.06, 0.06),
      over: mix(1.15, 0.5, young) + grower.between(-0.1, 0.1),
      length: (1 - top) * mix(1.12, 1, young) * grower.between(0.92, 1.05),
      tone: grower.between(0.85, 1.15),
      pieces: 5,
      roll: grower.between(-0.35, 0.35),
    });
  }

  return {
    stems: grower.stems,
    cards: grower.cards,
    crown: { middle: top + 0.1, across: R, deep: 0.3 },
    thins: false,
    few: { mid: [0.75, 1.25], far: [0.5, 1.7] },
  };
}

const PLANS: ((grower: Grower, seed: number, variant: number) => Plan)[] = [
  mahoe,
  pine,
  pohutukawa,
  kanuka,
  fern,
  norfolk,
  // Radiata in a stand loses its lower whorls. Leave a long clear bole
  // and carry the needle clusters on a few heavy, irregular forks.
  (grower, seed) =>
    broadleaf(
      grower,
      {
        middle: 0.76,
        across: SPECIES[RADIATA].aspect,
        deep: 0.23,
        low: -0.85,
        ends: 52,
        inner: 0.16,
        lumps: 0.32,
        fork: grower.between(0.42, 0.54),
        apart: 0,
        limbs: 5,
        trunk: 0.016,
        sprays: 11,
        length: 0.087,
        lift: 0.55,
        group: 4,
      },
      seed
    ),
  // Macrocarpa: stout, low forks and a wide, almost level upper canopy.
  (grower, seed) =>
    broadleaf(
      grower,
      {
        middle: 0.64,
        across: SPECIES[MACROCARPA].aspect,
        deep: 0.32,
        low: -0.66,
        ends: 60,
        inner: 0.16,
        lumps: 0.21,
        fork: grower.between(0.1, 0.19),
        apart: 0,
        limbs: 5,
        trunk: 0.033,
        sprays: 12,
        length: 0.135,
        lift: 0.35,
        group: 4,
      },
      seed
    ),
  // An emergent podocarp, with hanging sprays under a high broken crown.
  (grower, seed) =>
    broadleaf(
      grower,
      {
        middle: 0.75,
        across: SPECIES[RIMU].aspect,
        deep: 0.24,
        low: -0.6,
        ends: 48,
        inner: 0.18,
        lumps: 0.34,
        fork: grower.between(0.46, 0.54),
        apart: 0,
        limbs: 4,
        trunk: 0.017,
        sprays: 13,
        length: 0.11,
        lift: -0.55,
        group: 4,
      },
      seed
    ),
  // Poplar: a long, narrow crown with strongly ascending shoots.
  (grower, seed) =>
    broadleaf(
      grower,
      {
        middle: 0.55,
        across: SPECIES[POPLAR].aspect,
        deep: 0.44,
        low: -0.94,
        ends: 56,
        inner: 0.12,
        lumps: 0.12,
        fork: 0.1,
        apart: 0,
        limbs: 5,
        trunk: 0.024,
        sprays: 10,
        length: 0.091,
        lift: 1.2,
        group: 4,
      },
      seed
    ),
  datePalm,
  nikau,
];

/**
 * What each detail keeps: the share of a crown's cards and how much larger
 * each is drawn for the ones left out; the finest stems; and a stem's sides,
 * by its order.
 */
const DETAILS: Record<
  Detail,
  { keep: number; grow: number; finest: number; sides: number[] }
> = {
  close: { keep: 1, grow: 1, finest: 3, sides: [7, 5, 4, 3] },
  mid: { keep: 0.36, grow: 1.55, finest: 2, sides: [5, 4, 3] },
  far: { keep: 0.13, grow: 2.5, finest: 1, sides: [4, 3] },
  bake: { keep: 1, grow: 1, finest: 3, sides: [7, 5, 4, 3] },
};

/** Bark's picture repeats this often up a tree, and round a stem. */
const BARK_UP = 7;
const BARK_ROUND = [2, 1, 1, 1];

/** The crown reaches this far past its kind's `aspect`, as a multiple. */
const FILL = 1.04;
const TOP = 0.985;

/** The tree of a kind and shape, at a detail. */
export function leafyTree(
  kind: number,
  variant: number,
  detail: Detail
): TreeModel {
  return leafyModels(kind, variant, [detail])[0];
}

/** Grow the branches once, then mesh the same plan at each requested detail. */
export function leafyModels(
  kind: number,
  variant: number,
  details: readonly Detail[]
): TreeModel[] {
  const seed = kind * 31 + variant * 57;
  const random = seeded(kind * 7919 + variant * 104_729 + 17);
  const plan = PLANS[kind](new Grower(kind, random), seed, variant);

  return details.map((detail) => meshTree(kind, plan, detail));
}

function meshTree(kind: number, plan: Plan, detail: Detail): TreeModel {
  const { keep, grow, finest, sides } = DETAILS[detail];
  const at: number[] = [];
  const facing: number[] = [];
  const paint: number[] = [];
  const skin: number[] = [];
  const index: number[] = [];
  const { crown } = plan;

  /** How far out of the crown's middle a point is, 1 at its shell, and the way. */
  const within = ([x, y, z]: Point) => {
    const scaled: Point = [
      x / crown.across,
      (y - crown.middle) / crown.deep,
      z / crown.across,
    ];

    return {
      out: Math.hypot(...scaled),
      whole: unit([
        scaled[0] / crown.across,
        scaled[1] / crown.deep,
        scaled[2] / crown.across,
      ]),
    };
  };

  for (const { points, radii, order } of plan.stems) {
    if (order > finest) continue;

    const round = sides[order];
    const first = at.length / 3;
    let run = 0;

    points.forEach((point, level) => {
      const before = points[Math.max(level - 1, 0)];
      const after = points[Math.min(level + 1, points.length - 1)];
      // Level where it leaves the ground, whichever way it leans.
      const along = point[1] <= -STEM_ROOT ? UP : unit(add(after, before, -1));

      if (level > 0) {
        run += Math.hypot(...add(point, points[level - 1], -1));
      }

      // Across the stem, two ways: from a line that's never along it.
      const from: Point = Math.abs(along[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0];
      const a = unit(cross(along, from));
      const b = cross(along, a);
      // In the crown's shade, where it's inside it.
      const { out } = within(point);
      const shade = mix(0.55, 1, smoothstep(0.5, 1.3, out));

      for (let s = 0; s <= round; s++) {
        const angle = (s / round) * Math.PI * 2;
        const [c, sn] = [Math.cos(angle), Math.sin(angle)];

        const normal: Point = [
          a[0] * c + b[0] * sn,
          a[1] * c + b[1] * sn,
          a[2] * c + b[2] * sn,
        ];

        at.push(...add(point, normal, radii[level]));
        facing.push(...normal);
        paint.push(BARK[kind] * shade, Math.max(point[1], 0) ** 2, 0);
        skin.push(
          (s / round) * BARK_ROUND[order],
          run * BARK_UP,
          barkLayer(kind)
        );
      }
    });

    for (let level = 0; level < points.length - 1; level++) {
      for (let s = 0; s < round; s++) {
        const low = first + level * (round + 1) + s;
        const high = low + round + 1;
        index.push(low, low + 1, high);
        index.push(low + 1, high + 1, high);
      }
    }
  }

  const solid = index.length;

  // Fronds and branches that are each seen aren't made longer, only fewer
  // and wider.
  const [share, wider] = plan.thins
    ? [keep, grow]
    : (plan.few?.[detail] ?? [1, 1]);

  const larger = plan.thins ? grow : 1;

  for (const card of plan.cards) {
    const { spine, right, half, face, tone, rank, halved } = card;

    if (rank > share) continue;

    const first = at.length / 3;
    const foot = spine[0];

    spine.forEach((point, level) => {
      // Larger from its foot, where it joins the branch.
      const placed = add(foot, add(point, foot, -1), larger);
      const before = spine[Math.max(level - 1, 0)];
      const after = spine[Math.min(level + 1, spine.length - 1)];
      const along = unit(add(after, before, -1));
      const { out, whole } = within(placed);

      // The card's own face, turned to look out of the crown, and leaned
      // toward the crown's so the crown still reads as one mass in the sun.
      let own = spine.length > 2 ? unit(cross(right, along)) : face;

      if (dot(own, spine.length > 2 ? UP : whole) < 0) {
        own = [-own[0], -own[1], -own[2]];
      }

      const normal = unit(between(own, whole, plan.thins ? 0.55 : 0.3));
      const up = (placed[1] - (crown.middle - crown.deep)) / (crown.deep * 2);

      // Darker inside the crown and under it.
      const shade = plan.thins
        ? mix(0.3, 1, smoothstep(0.35, 1, out)) *
          mix(0.6, 1, smoothstep(0, 0.9, up))
        : mix(0.55, 1, level / (spine.length - 1));

      const v = level / (spine.length - 1);

      for (const side of halved ? [0, 1] : [-1, 1]) {
        at.push(...add(placed, right, side * half * wider));
        facing.push(...normal);
        paint.push(
          FOLIAGE[kind] * shade * tone,
          Math.max(placed[1], 0) ** 2,
          v
        );
        skin.push(side * 0.5 + 0.5, v, sprayLayer(kind));
      }
    });

    for (let level = 0; level < spine.length - 1; level++) {
      const low = first + level * 2;
      index.push(low, low + 1, low + 2);
      index.push(low + 1, low + 3, low + 2);
    }
  }

  // To the size its kind's taken to be: its crown as wide as `aspect` says
  // (the lidar's radius is stretched to that), and the tree a unit tall.
  let widest = 0;
  let top = 0;

  for (let i = 0; i < at.length; i += 3) {
    widest = Math.max(widest, Math.hypot(at[i], at[i + 2]));
    top = Math.max(top, at[i + 1]);
  }

  const fit = (SPECIES[kind].aspect * FILL) / widest;

  for (let i = 0; i < at.length; i += 3) {
    at[i] *= fit;
    at[i + 2] *= fit;

    if (at[i + 1] > 0) at[i + 1] *= TOP / top;
  }

  return {
    at: new Float32Array(at),
    facing: new Float32Array(facing),
    paint: new Float32Array(paint),
    skin: new Float32Array(skin),
    index: new Uint32Array(index),
    solid,
  };
}
