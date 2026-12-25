import { BufferGeometry, Color, Float32BufferAttribute } from "three/webgpu";
import type { Vec } from "../models/builder";
import { random } from "../random";
import { SPRAY_ASPECT, sprayLayer, STRAPS } from "../trees/foliage";

// What low plants are built of: leaves, and shrubs and tufts of them. Each
// leaf's a card that shows a picture of a spray (trees/foliage.ts).

/** Close up, or with a third of the leaves, each larger, a little way off. */
export type Detail = "close" | "mid";

const unit = ([x, y, z]: Vec): Vec => {
  const l = Math.hypot(x, y, z) || 1;

  return [x / l, y / l, z / l];
};

const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const plus = (a: Vec, b: Vec, k = 1): Vec => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];

const paint = new Color();

/** One edge of a leaf card, across it: its middle, its light and its grey. */
export interface Rung {
  at: Vec;
  across: Vec;
  lit: Vec;
  tone: number;
  v: number;
}

/** Fewer leaves show more of their dark feet. Measured on a bank, this gives
 * the plainer model the whole one's average tone, as `cardTone` does the card. */
const THINNED = 1.13;

export class Clump {
  private readonly position: number[] = [];
  private readonly colour: number[] = [];
  private readonly normal: number[] = [];
  private readonly skin: number[] = [];

  /** Its leaves stay `reach` from its middle and `buried` under the ground at
   * most, as they're given here. It's built `scale` as big. `inset` keeps a
   * leaf off its picture's ends, which wrap: the foot would show at the tip. */
  constructor(
    readonly detail: Detail,
    private readonly reach: number,
    private readonly buried: number,
    private readonly scale = 1,
    private readonly inset = 0
  ) {}

  private corner(
    { at, across, lit, tone, v }: Rung,
    side: number,
    layer: number
  ) {
    const p = plus(at, across, side);
    // Bring a stray in, or every view has to be wide enough for it.
    const inward = Math.min(this.reach / (Math.hypot(p[0], p[2]) || 1), 1);
    const { scale } = this;
    this.position.push(
      p[0] * inward * scale,
      Math.max(p[1], -this.buried) * scale,
      p[2] * inward * scale
    );
    this.normal.push(...lit);
    const { r } = paint.setHex(Math.round(Math.max(tone, 6)) * 0x010101);
    const grey = this.detail === "mid" ? r * THINNED : r;
    this.colour.push(grey, grey, grey);
    const along = this.inset + v * (1 - 2 * this.inset);
    this.skin.push(side / 2 + 0.5, along, layer);
  }

  /** Leaf from rung to rung. */
  leaf(rungs: Rung[], layer: number) {
    for (let i = 1; i < rungs.length; i++) {
      const [a, b] = [rungs[i - 1], rungs[i]];
      this.corner(a, -1, layer);
      this.corner(a, 1, layer);
      this.corner(b, 1, layer);
      this.corner(a, -1, layer);
      this.corner(b, 1, layer);
      this.corner(b, -1, layer);
    }
  }

  build() {
    const geometry = new BufferGeometry();

    const set = (name: string, values: number[]) =>
      geometry.setAttribute(name, new Float32BufferAttribute(values, 3));

    set("position", this.position);
    set("color", this.colour);
    set("normal", this.normal);
    set("skin", this.skin);

    return geometry;
  }
}

/** A leaf or frond that rises from its foot and arches over. */
export function arch(
  into: Clump,
  foot: Vec,
  turn: number,
  {
    up,
    over,
    length,
    width,
    pieces,
    layer,
    tones: [dark, light],
    roll = 0,
  }: {
    /** Its slope at the foot, and how far that's turned over by the tip. */
    up: number;
    over: number;
    length: number;
    width: number;
    pieces: number;
    layer: number;
    tones: [foot: number, tip: number];
    roll?: number;
  }
) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const rungs: Rung[] = [];
  let at = foot;

  for (let i = 0; i <= pieces; i++) {
    const v = i / pieces;
    const tilt = up - over * v ** 1.3;
    const along: Vec = [c * Math.cos(tilt), Math.sin(tilt), s * Math.cos(tilt)];

    const face: Vec = [
      -c * Math.sin(tilt),
      Math.cos(tilt),
      -s * Math.sin(tilt),
    ];

    const side = unit(
      plus([-s * Math.cos(roll), 0, c * Math.cos(roll)], face, Math.sin(roll))
    );

    rungs.push({
      at,
      across: [
        side[0] * (width / 2),
        side[1] * (width / 2),
        side[2] * (width / 2),
      ],
      // Its own light, and some of the whole tuft's.
      lit: unit(
        plus(
          plus(cross(side, along), [0, 0, 0]),
          [c * 0.45, 0.8, s * 0.45],
          0.55
        )
      ),
      tone: dark + (light - dark) * Math.min(v * 1.5, 1),
      v,
    });
    at = plus(at, along, length / pieces);
  }

  // The rungs' own faces can come out under.
  for (const rung of rungs)
    if (rung.lit[1] < 0) rung.lit = [-rung.lit[0], -rung.lit[1], -rung.lit[2]];
  into.leaf(rungs, layer);
}

/** Astelia or flax: strap leaves up out of one foot and over, all round. */
export function tuft(
  into: Clump,
  x: number,
  z: number,
  size: number,
  seed: number
) {
  const next = (i: number) => random(seed + i);
  const close = into.detail === "close";
  const fans = close ? 20 : 10;

  for (let i = 0; i < fans; i++) {
    // The youngest stand up in the middle.
    const young = (i + 0.5) / fans;
    const length = size * (1.75 - 0.35 * young + 0.35 * next(i + 40));

    arch(
      into,
      [x + (next(i) - 0.5) * 0.2, -0.12, z + (next(i + 20) - 0.5) * 0.2],
      i * 2.39996 + next(i + 60) * 0.6,
      {
        up: 0.75 + 0.6 * young ** 0.7 + 0.1 * next(i + 80),
        over: 1.75 - 0.75 * young + 0.35 * next(i + 100),
        length,
        width: length * (close ? 0.5 : 0.62),
        pieces: close ? 4 : 2,
        layer: STRAPS,
        tones: [10, 62 + 40 * next(i + 120)],
        roll: (next(i + 140) - 0.5) * 0.9,
      }
    );
  }
}

/** A shrub: shoots set over a dome, with a dark heart under them. */
export function shrub(
  into: Clump,
  kind: number,
  x: number,
  z: number,
  [radius, height]: [radius: number, height: number],
  seed: number
) {
  let n = seed;
  const next = () => random(n++);
  const close = into.detail === "close";
  const shoots = Math.round(radius * height * (close ? 26 : 8));
  const length = close ? 0.86 : 1.35;
  const width = length / SPRAY_ASPECT[kind];

  // The heart: three upright cards, crossed, of the shrub's own leaf. It
  // stops the lit ground showing between the shoots.
  for (let i = 0; i < 3; i++) {
    const turn = (i / 3) * Math.PI + x;

    const across: Vec = [
      Math.cos(turn) * radius * 0.85,
      0,
      Math.sin(turn) * radius * 0.85,
    ];

    const lit: Vec = [0, 1, 0];
    into.leaf(
      [
        { at: [x, -0.4, z], across, lit, tone: 10, v: 0 },
        { at: [x, height * 0.82, z], across, lit, tone: 22, v: 0.9 },
      ],
      sprayLayer(kind)
    );
  }

  for (let i = 0; i < shoots; i++) {
    // Even over the dome, from a little under its widest to its crown.
    const y = 1 - ((i + 0.5) / shoots) * 1.12;
    const turn = i * 2.39996 + x * 3;
    const flat = Math.sqrt(Math.max(1 - y * y, 0));
    const out: Vec = [Math.cos(turn) * flat, y, Math.sin(turn) * flat];
    const swell = 0.72 + next() * 0.3;

    const at: Vec = [
      x + out[0] * radius * swell,
      height * (0.3 + 0.7 * Math.max(out[1], -0.2)) * swell,
      z + out[2] * radius * swell,
    ];

    // Shoots grow up and out, and show the sky their faces.
    const grow = unit([
      out[0] * 0.9 + (next() - 0.5) * 0.9,
      0.5 + y * 0.4 + (next() - 0.5) * 0.5,
      out[2] * 0.9 + (next() - 0.5) * 0.9,
    ]);

    const facing = unit([
      out[0] + (next() - 0.5) * 0.9,
      out[1] + 0.55 + (next() - 0.5) * 0.6,
      out[2] + (next() - 0.5) * 0.9,
    ]);

    const size = 0.8 + next() * 0.45;
    const across = unit(cross(grow, facing));
    const half = (width * size) / 2;
    const lit = unit(plus(plus([0, 0.7, 0], out, 0.8), facing, 0.9));
    // Shaded by the shoots over it, the lower the more.
    const open = Math.max(Math.min((at[1] / height) * 1.15, 1), 0);
    const light = 24 + 46 * open + (next() - 0.4) * 26;
    const wide: Vec = [across[0] * half, across[1] * half, across[2] * half];

    into.leaf(
      [
        {
          at: plus(at, grow, -0.42 * length * size),
          across: wide,
          lit,
          tone: light * 0.34,
          v: 0,
        },
        {
          at: plus(at, grow, 0.58 * length * size),
          across: wide,
          lit,
          tone: light,
          v: 1,
        },
      ],
      sprayLayer(kind)
    );
  }
}
