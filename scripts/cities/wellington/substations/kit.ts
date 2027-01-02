import {
  BufferGeometry,
  Float32BufferAttribute,
  ShapeUtils,
  Vector2,
  Vector3,
} from "three/webgpu";
import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";

// What a switchyard's made of: lattice gantries, tubes on posts, and the plant
// between them. A yard has a grid of its own, `u` along its busbars and `v` to
// the left of that, in metres from its middle; heights are over its gravel.
//
// Where things are and how tall comes from the lidar and the aerial photo. What
// each looks like is generic, off photos of yards of the same voltages.

/** Everything there is, what's left of it further off, and its outline. */
export type Lod = 0 | 1 | 2;

export type Spot = [u: number, v: number];

const CONCRETE = 0x8e8e8e;
const PORCELAIN = 0xb4b4b4;
const PALE = 0xc6c6c6;
const TANK = 0xaeaeae;
const DARK = 0x3c3c3c;
const FAN = 0x262626;

/** Gravel, seal, and the pads plant stands on. */
export const GRAVEL = 0x6a6a6a;
export const SEAL = 0x525252;
export const PAD = 0x8c8c8c;

const DOWN: Vec = [0, -1e4, 0];

/** Where what's being built stands: how high, how the platform falls along `u`,
 * and the spot it's turned about, if it is. */
interface Datum {
  base: number;
  fall: number;
  about?: { at: Spot; cos: number; sin: number };
}

const placed = ({ about }: Datum, [u, v]: Spot): Spot =>
  about
    ? [
        about.at[0] + u * about.cos - v * about.sin,
        about.at[1] + u * about.sin + v * about.cos,
      ]
    : [u, v];

/** A builder that stands what it's given on the platform. */
class Solid extends ModelBuilder {
  constructor(private readonly datum: Datum) {
    super();
  }

  private put = ([x, y, z]: Vec): Vec => {
    const [u, v] = placed(this.datum, [x, -z]);

    return [u, y + this.datum.base + u * this.datum.fall, -v];
  };

  override triangle(inside: Vec, a: Vec, b: Vec, c: Vec) {
    super.triangle(this.put(inside), this.put(a), this.put(b), this.put(c));
  }
}

/**
 * Square bars with the attributes the steel finish fattens them by (see
 * port/craneGeometry.ts), and no ends, which never show.
 */
class Bars {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly spread: number[] = [];
  private readonly thickness: number[] = [];
  private readonly index: number[] = [];

  add(a: Vector3, b: Vector3, width: number, deep = width) {
    const way = new Vector3().subVectors(b, a).normalize();

    const side = new Vector3()
      .crossVectors(
        way,
        Math.abs(way.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
      )
      .normalize();

    const up = new Vector3().crossVectors(side, way);

    const faces = [
      [side, up, width, deep],
      [up, side.clone().negate(), deep, width],
      [side.clone().negate(), up.clone().negate(), width, deep],
      [up.clone().negate(), side, deep, width],
    ] as const;

    for (const [out, along, far, wide] of faces) {
      const at = this.position.length / 3;

      for (const end of [a, b])
        for (const turn of [-1, 1]) {
          const off = new Vector3()
            .addScaledVector(out, far / 2)
            .addScaledVector(along, (turn * wide) / 2);

          this.position.push(...off.clone().add(end).toArray());
          this.spread.push(...off.toArray());
          this.normal.push(...out.toArray());
          this.thickness.push(Math.min(width, deep));
        }

      this.index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
  }

  get count() {
    return this.index.length / 3;
  }

  build() {
    const shape = new BufferGeometry();

    for (const name of ["position", "normal", "spread"] as const)
      shape.setAttribute(name, new Float32BufferAttribute(this[name], 3));
    shape.setAttribute(
      "thickness",
      new Float32BufferAttribute(this.thickness, 1)
    );
    shape.setIndex(this.index);

    return shape;
  }
}

/** One platform of a substation, as much of it as `lod` has. */
export class Yard {
  readonly steel = new Bars();
  readonly solid: ModelBuilder;
  private readonly datum: Datum;

  constructor(
    readonly lod: Lod,
    fall = 0
  ) {
    this.datum = { base: 0, fall };
    this.solid = new Solid(this.datum);
  }

  private at(p: Spot, y: number) {
    const [u, v] = placed(this.datum, p);

    return new Vector3(u, y + this.datum.base + u * this.datum.fall, -v);
  }

  /** Whatever `build` builds, on a floor `high` over the gravel. */
  raised(high: number, build: () => void) {
    this.datum.base += high;
    build();
    this.datum.base -= high;
  }

  /** Whatever `build` builds about its own middle, put at `at` and turned. */
  turned(at: Spot, degrees: number, build: () => void) {
    const angle = (degrees * Math.PI) / 180;
    const before = this.datum.about;
    this.datum.about = { at, cos: Math.cos(angle), sin: Math.sin(angle) };
    build();
    this.datum.about = before;
  }

  bar(a: Spot, ya: number, b: Spot, yb: number, width: number, deep = width) {
    this.steel.add(this.at(a, ya), this.at(b, yb), width, deep);
  }

  /** A box by its middle and its size, turned `turn` degrees if it is. */
  box(
    [u, v]: Spot,
    [long, wide]: Spot,
    [low, high]: [number, number],
    tone: number,
    turn = 0
  ) {
    const a = (turn * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];

    const ring = (y: number) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]): Vec => {
        const [x, z] = [(i * long) / 2, (j * wide) / 2];

        return [u + x * c - z * s, y, -(v + x * s + z * c)];
      });

    this.solid.use(tone).loft([ring(low), ring(high)]);
  }

  round(
    [u, v]: Spot,
    radius: number,
    [low, high]: [number, number],
    tone: number,
    sides = 12
  ) {
    this.solid.sides = this.lod ? Math.min(sides, 8) : sides;
    this.solid.use(tone).cylinder([u, low, -v], [u, high, -v], radius);
  }

  /** A tank on its side, `y` up. */
  drum(
    [u0, v0]: Spot,
    [u1, v1]: Spot,
    y: number,
    radius: number,
    tone: number
  ) {
    this.solid.sides = this.lod ? 8 : 16;
    this.solid.use(tone).cylinder([u0, y, -v0], [u1, y, -v1], radius);
  }

  /** A hall between two `u`s and two `v`s, its eaves as high as `tops` there. */
  block(
    [u0, u1]: [number, number],
    [v0, v1]: [number, number],
    [near, far]: [number, number],
    wall: number,
    roof: number
  ) {
    const outline = (u: number, over: number, low?: number): Vec[] => [
      [u, low ?? near - 0.3, -(v0 - over)],
      [u, near + (low === undefined ? 0.1 : -0.2), -(v0 - over)],
      [u, far + (low === undefined ? 0.1 : -0.2), -(v1 + over)],
      [u, low ?? far - 0.3, -(v1 + over)],
    ];

    this.solid.use(wall).loft([outline(u0, 0, -0.5), outline(u1, 0, -0.5)]);
    this.solid
      .use(roof)
      .loft([outline(u0 - 0.25, 0.25), outline(u1 + 0.25, 0.25)]);
  }

  /** The platform: its top, and its sides down `drop` to hide what's behind. */
  ground(ring: Spot[], tone: number, drop: number, wall = CONCRETE) {
    const b = this.solid.use(tone);

    for (const corners of ShapeUtils.triangulateShape(
      ring.map(([u, v]) => new Vector2(u, v)),
      []
    )) {
      const [p, q, r] = corners.map((i): Vec => [ring[i][0], 0, -ring[i][1]]);
      b.triangle(DOWN, p, q, r);
    }

    if (!drop) return;
    b.use(wall);
    const turn = Math.sign(ShapeUtils.area(ring.map((p) => new Vector2(...p))));

    for (const [i, a] of ring.entries()) {
      const c = ring[(i + 1) % ring.length];
      const out = [(c[1] - a[1]) * turn, (a[0] - c[0]) * turn];

      const inside: Vec = [
        (a[0] + c[0]) / 2 - out[0],
        -drop / 2,
        -((a[1] + c[1]) / 2 - out[1]),
      ];

      b.quad(
        inside,
        [a[0], 0, -a[1]],
        [c[0], 0, -c[1]],
        [c[0], -drop, -c[1]],
        [a[0], -drop, -a[1]]
      );
    }
  }

  /** Something flat on it: a pad, or its seal. */
  pad(ring: Spot[] | [Spot, Spot], tone = PAD, high = 0.05) {
    const [[u0, v0], [u1, v1]] = ring;

    const corners: Spot[] =
      ring.length > 2
        ? ring
        : [
            [u0, v0],
            [u1, v0],
            [u1, v1],
            [u0, v1],
          ];

    const b = this.solid.use(tone);

    for (const tri of ShapeUtils.triangulateShape(
      corners.map((p) => new Vector2(...p)),
      []
    )) {
      const [p, q, r] = tri.map((i): Vec => [
        corners[i][0],
        high,
        -corners[i][1],
      ]);

      b.triangle(DOWN, p, q, r);
    }
  }

  wall(
    path: Spot[],
    high: number,
    { thick = 0.35, low = -0.3, tone = CONCRETE } = {}
  ) {
    for (let i = 1; i < path.length; i++) {
      const [[u0, v0], [u1, v1]] = [path[i - 1], path[i]];
      this.box(
        [(u0 + u1) / 2, (v0 + v1) / 2],
        [Math.hypot(u1 - u0, v1 - v0) + thick, thick],
        [low, high],
        tone,
        (Math.atan2(v1 - v0, u1 - u0) * 180) / Math.PI
      );
    }
  }

  /** A chain link fence, as its posts, its rail and the strands over that. */
  fence(path: Spot[], high = 2.4) {
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]];

      if (this.lod === 2) {
        this.bar(a, high, b, high, 0.06);
        continue;
      }

      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const posts = Math.max(1, Math.round(long / (this.lod ? 6 : 3)));

      const at = (t: number): Spot => [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
      ];

      for (let k = 0; k < posts; k++)
        this.bar(at(k / posts), 0, at(k / posts), high, 0.07);

      for (const y of this.lod ? [1] : [0.02, 0.5, 0.84, 0.92, 1])
        this.bar(a, high * y, b, high * y, y === 0.84 ? 0.05 : 0.025);
    }
  }

  /** Four chords and the bracing between, from one end to the other. */
  lattice(
    a: Spot,
    ya: number,
    b: Spot,
    yb: number,
    wa: number,
    wb = wa,
    panel = 1.3
  ) {
    const [from, to] = [this.at(a, ya), this.at(b, yb)];
    const way = new Vector3().subVectors(to, from);
    const long = way.length();
    way.normalize();

    if (this.lod === 2) {
      this.steel.add(from, to, Math.max(wa, wb) * 0.34);

      return;
    }

    const side = new Vector3()
      .crossVectors(
        way,
        Math.abs(way.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
      )
      .normalize();

    const up = new Vector3().crossVectors(side, way);

    const corner = (i: number, t: number) => {
      const half = (wa + (wb - wa) * t) / 2;

      return from
        .clone()
        .addScaledVector(way, long * t)
        .addScaledVector(side, i === 0 || i === 3 ? -half : half)
        .addScaledVector(up, i < 2 ? -half : half);
    };

    const chord = this.lod ? 0.12 : 0.09;

    for (let i = 0; i < 4; i++)
      this.steel.add(corner(i, 0), corner(i, 1), chord);

    const panels = Math.max(
      1,
      Math.round(long / (this.lod ? panel * 2 : panel))
    );

    for (let k = 0; k < panels; k++)
      for (let i = 0; i < 4; i += this.lod ? 2 : 1) {
        const [p, q] = (k + i) % 2 ? [i, (i + 1) % 4] : [(i + 1) % 4, i];
        this.steel.add(
          corner(p, k / panels),
          corner(q, (k + 1) / panels),
          this.lod ? 0.08 : 0.055
        );
      }
  }

  /** Columns with a beam between, and a peak on each if `peak`. */
  gantry(
    places: Spot[],
    high: number,
    { beam = 0.9, foot = 1.6, peak = 0, wide = 0.9 } = {}
  ) {
    for (const p of places) {
      this.lattice(p, 0, p, high, foot, wide, 1.6);

      if (peak) this.lattice(p, high, p, high + peak, wide, 0.15, 1.2);
    }

    for (let i = 1; i < places.length; i++)
      this.lattice(
        places[i - 1],
        high - beam / 2,
        places[i],
        high - beam / 2,
        beam
      );
  }

  /**
   * A tower that a line ends on, its arms along `turn` degrees from `u`. Each
   * of `arms` is how high a pair of them is and how far they reach.
   */
  tower([u, v]: Spot, high: number, turn: number, arms: [number, number][]) {
    const waist = high * 0.58;
    this.lattice([u, v], 0, [u, v], waist, high * 0.2, high * 0.07, 2.6);
    this.lattice([u, v], waist, [u, v], high, high * 0.07, 0.5, 1.8);
    const a = (turn * Math.PI) / 180;

    for (const [y, reach] of arms)
      for (const side of [-1, 1]) {
        const end: Spot = [
          u + side * reach * Math.cos(a),
          v + side * reach * Math.sin(a),
        ];

        this.lattice([u, v], y, end, y + 0.3, 1.5, 0.25);
      }
  }

  /** A conductor strung between two places, `sag` lower in the middle. */
  wire(a: Spot, ya: number, b: Spot, yb: number, sag: number, width = 0.06) {
    if (this.lod === 2) return;
    const count = this.lod ? 4 : 10;

    const at = (i: number): [Spot, number] => {
      const t = i / count;

      return [
        [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
        ya + (yb - ya) * t - sag * 4 * t * (1 - t),
      ];
    };

    for (let i = 0; i < count; i++) this.bar(...at(i), ...at(i + 1), width);
  }

  /** A stack of sheds, which are what you see of an insulator. */
  insulator([u, v]: Spot, low: number, high: number, radius = 0.13) {
    if (this.lod === 2) return;
    const b = this.solid;

    if (this.lod) {
      b.sides = 4;
      b.use(PORCELAIN).cylinder([u, low, -v], [u, high, -v], radius);

      return;
    }

    const rings = Math.max(4, Math.round((high - low) / 0.28)) * 2;

    const sections = Array.from({ length: rings + 1 }, (_, i): Vec[] => {
      const r = i % 2 ? radius * 1.45 : radius * 0.8;
      const y = low + ((high - low) * i) / rings;

      return Array.from({ length: 6 }, (_, k): Vec => {
        const a = (k * Math.PI) / 3;

        return [u + r * Math.cos(a), y, -v + r * Math.sin(a)];
      });
    });

    b.use(PORCELAIN).loft(sections);
  }

  /** An insulator on a tubular stand, to hold something up at `high`. */
  post(
    p: Spot,
    high: number,
    { stack = Math.min(2.3, high * 0.36), leg = 0.3 } = {}
  ) {
    if (this.lod === 2) {
      this.bar(p, 0, p, high, leg * 0.7);

      return;
    }

    this.bar(p, 0, p, high - stack, leg);
    this.insulator(p, high - stack, high);
  }

  /** Busbars at `vs`, in lengths with a post at each end of each. */
  buses(vs: number[], spans: [number, number][], high: number, width = 0.15) {
    for (const v of vs)
      for (const [from, to] of spans) {
        this.bar([from, v], high + 0.1, [to, v], high + 0.1, width);

        for (const u of [from + 0.3, to - 0.3]) this.post([u, v], high);
      }
  }

  /** The same across the yard. */
  crossBuses(
    us: number[],
    spans: [number, number][],
    high: number,
    width = 0.12
  ) {
    for (const u of us)
      for (const [from, to] of spans) {
        this.bar([u, from], high + 0.1, [u, to], high + 0.1, width);

        for (const v of [from + 0.2, to - 0.2])
          this.post([u, v], high, { leg: 0.24 });
      }
  }

  /** A switch: two posts on a frame, and the arm between, along `v` or `u`. */
  isolator([u, v]: Spot, high = 5, reach = 2.8, along: "u" | "v" = "v") {
    const ends = [-1, 1].map((i): Spot =>
      along === "v" ? [u, v + (i * reach) / 2] : [u + (i * reach) / 2, v]
    );

    const frame = high - 1.9;

    for (const end of ends) {
      if (this.lod < 2) this.bar(end, 0, end, frame, 0.2);
      this.insulator(end, frame, high, 0.12);
    }

    if (this.lod === 2) {
      this.bar([u, v], 0, [u, v], high, 0.3);

      return;
    }

    this.bar(ends[0], frame, ends[1], frame, 0.18);
    this.bar(ends[0], high + 0.06, ends[1], high + 0.06, 0.1);
  }

  /** A breaker: a T on a stack on a stand. */
  breaker([u, v]: Spot, high = 5.2, along: "u" | "v" = "v") {
    const reach = 0.95;
    const [du, dv] = along === "v" ? [0, reach] : [reach, 0];
    this.bar([u, v], 0, [u, v], high - 2.3, 0.34);

    if (this.lod === 2) return;
    this.insulator([u, v], high - 2.3, high, 0.18);
    this.solid.sides = this.lod ? 4 : 7;
    this.solid
      .use(PORCELAIN)
      .cylinder([u - du, high, -(v - dv)], [u + du, high, -(v + dv)], 0.2);

    if (this.lod) return;
    this.box([u + 0.45, v], [0.5, 0.7], [0.8, 1.9], TANK);
  }

  /** A measuring transformer: a fat stack with a drum on top. */
  meter([u, v]: Spot, high = 5) {
    this.bar([u, v], 0, [u, v], high - 2.6, 0.34);

    if (this.lod === 2) return;
    this.insulator([u, v], high - 2.6, high - 0.7, 0.19);
    this.round([u, v], 0.36, [high - 0.75, high], PALE, 8);
  }

  /** The same kind of thing three times over, `gap` apart across a bay. */
  phases(u: number, gap: number, each: (u: number) => void) {
    for (const i of [-1, 0, 1]) each(u + i * gap);
  }

  /**
   * A power transformer, its length along `u`: the tank, the conservator over
   * it, fins at its ends and bushings out of the top.
   */
  transformer(
    [u, v]: Spot,
    [long, wide]: Spot,
    high: number,
    { fins = 1, tone = TANK, tall = 1.7 } = {}
  ) {
    const tank = long * (fins ? 0.56 : 0.86);
    const middle = u + (fins === 1 ? -long * 0.16 : 0);
    const top = high * 0.66;
    this.box([u, v], [long + 0.6, wide + 0.6], [0, 0.25], CONCRETE);
    this.box([middle, v], [tank, wide * 0.52], [0.25, top], tone);

    if (this.lod === 2) return;

    // Its stiffeners.
    if (!this.lod)
      for (let i = 0; i < 7; i++)
        this.box(
          [middle - tank / 2 + (tank * (i + 0.5)) / 7, v],
          [0.14, wide * 0.52 + 0.3],
          [0.5, top - 0.25],
          tone
        );
    const b = this.solid;
    b.sides = this.lod ? 6 : 10;
    b.use(PALE).cylinder(
      [middle - tank * 0.42, high - 0.35, -(v + wide * 0.3)],
      [middle + tank * 0.42, high - 0.35, -(v + wide * 0.3)],
      0.42
    );

    for (const i of [-1, 1])
      this.bar(
        [middle + i * tank * 0.34, v + wide * 0.3],
        top,
        [middle + i * tank * 0.34, v + wide * 0.3],
        high - 0.6,
        0.14
      );

    for (const i of [-1, 0, 1]) {
      this.insulator(
        [middle + i * tank * 0.3, v - wide * 0.1],
        top,
        top + tall,
        0.16
      );

      if (!this.lod)
        this.insulator(
          [middle + i * tank * 0.16, v + wide * 0.12],
          top,
          top + tall * 0.5,
          0.1
        );
    }

    for (const end of fins === 2 ? [-1, 1] : fins ? [1] : []) {
      const foot = middle + (end * tank) / 2;
      const reach = (long - tank) * (fins === 2 ? 0.45 : 0.9);
      const count = this.lod ? 4 : 11;

      for (let i = 0; i < count; i++)
        this.box(
          [
            foot + end * (0.35 + reach / 2),
            v + wide * 0.44 * ((2 * i) / (count - 1) - 1),
          ],
          [reach - 0.3, this.lod ? 0.3 : 0.09],
          [0.9, top + 0.2],
          PALE
        );
      this.box(
        [foot + end * 0.6, v],
        [0.3, wide * 0.9],
        [top + 0.1, top + 0.4],
        PALE
      );
    }
  }

  /** Radiators in a bank of their own. */
  radiators([u, v]: Spot, [long, wide]: Spot, high: number, turn = 0) {
    if (this.lod === 2) {
      this.box([u, v], [long, wide], [0.5, high], TANK, turn);

      return;
    }

    const count = this.lod ? 5 : 14;
    const a = (turn * Math.PI) / 180;

    for (let i = 0; i < count; i++) {
      const t = (wide - 0.3) * ((i + 0.5) / count - 0.5);
      this.box(
        [u - t * Math.sin(a), v + t * Math.cos(a)],
        [long, this.lod ? 0.34 : 0.13],
        [0.8, high],
        PALE,
        turn
      );
    }

    for (const i of [-1, 1])
      this.bar(
        [
          u + (i * long * Math.cos(a)) / 2.4,
          v + (i * long * Math.sin(a)) / 2.4,
        ],
        0,
        [
          u + (i * long * Math.cos(a)) / 2.4,
          v + (i * long * Math.sin(a)) / 2.4,
        ],
        high + 0.3,
        0.25
      );
  }

  /** An air-cored coil in its white can, up on legs. */
  coil(
    [u, v]: Spot,
    radius: number,
    high: number,
    legs = high * 0.34,
    tone = 0xd2d2d2
  ) {
    this.round([u, v], radius, [legs, high - 0.15], tone, 14);

    if (this.lod === 2) return;
    this.round([u, v], radius * 1.12, [high - 0.15, high], tone, 14);

    if (!this.lod)
      this.round([u, v], radius * 0.34, [high, high + 0.12], DARK, 8);

    for (let i = 0; i < (this.lod ? 3 : 6); i++) {
      const a = (i * Math.PI * 2) / (this.lod ? 3 : 6);

      const p: Spot = [
        u + radius * 0.75 * Math.cos(a),
        v + radius * 0.75 * Math.sin(a),
      ];

      if (this.lod || legs < 1) this.bar(p, 0, p, legs, 0.16);
      else {
        this.bar(p, 0, p, legs * 0.35, 0.16);
        this.insulator(p, legs * 0.35, legs, 0.1);
      }
    }
  }

  /** Racks of capacitors, tier over tier on insulators. */
  rack(
    [u, v]: Spot,
    [long, wide]: Spot,
    high: number,
    turn = 0,
    tone = 0xa4a4a4
  ) {
    const legs = Math.min(1.4, high * 0.3);

    if (this.lod === 2) {
      this.box([u, v], [long * 0.9, wide * 0.9], [legs, high], tone, turn);

      return;
    }

    const a = (turn * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];

    const off = (x: number, y: number): Spot => [
      u + x * c - y * s,
      v + x * s + y * c,
    ];

    const tiers = Math.max(
      2,
      Math.round((high - legs) / (this.lod ? 1.3 : 0.75))
    );

    const step = (high - legs) / tiers;

    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const p = off((i * long) / 2, (j * wide) / 2);
        this.insulator(p, 0, legs, 0.11);
        this.bar(p, legs, p, high, 0.1);
      }

    for (let k = 0; k < tiers; k++) {
      const low = legs + k * step;

      if (this.lod) {
        this.box(
          [u, v],
          [long * 0.94, wide * 0.84],
          [low + 0.15, low + step * 0.72],
          tone,
          turn
        );
        continue;
      }

      for (const j of [-1, 1]) {
        const cans = Math.max(3, Math.round(long / 0.5));
        this.box(
          off(0, j * wide * 0.27),
          [long, 0.1],
          [low, low + 0.1],
          TANK,
          turn
        );

        for (let i = 0; i < cans; i++)
          this.box(
            off(long * ((i + 0.5) / cans - 0.5), j * wide * 0.27),
            [long / cans - 0.14, wide * 0.36],
            [low + 0.1, low + step * 0.7],
            tone,
            turn
          );
      }
    }
  }

  /** A dry cooler: a pale box with fans in the top. */
  cooler(
    [u, v]: Spot,
    [long, wide]: Spot,
    [low, high]: [number, number],
    [across, deep]: [number, number],
    tone = 0xd0d0d0
  ) {
    this.box([u, v], [long, wide], [low, high], tone);

    if (low > 0.6)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const p: Spot = [u + (i * long) / 2.1, v + (j * wide) / 2.1];
          this.bar(p, -1, p, low, 0.22);
        }

    if (this.lod === 2) return;
    const r = Math.min(long / across, wide / deep) * 0.38;

    for (let i = 0; i < across; i++)
      for (let j = 0; j < deep; j++)
        this.round(
          [
            u + long * ((i + 0.5) / across - 0.5),
            v + wide * ((j + 0.5) / deep - 0.5),
          ],
          r,
          [high, high + 0.16],
          FAN,
          10
        );
  }

  /** A shed: walls, a shallow gable along its length, and its eaves. */
  shed(
    [u, v]: Spot,
    [long, wide]: Spot,
    eaves: number,
    { ridge = 0.5, tone = TANK, roof = PALE, turn = 0, low = 0 } = {}
  ) {
    const a = (turn * Math.PI) / 180;
    const [c, s] = [Math.cos(a), Math.sin(a)];

    const at = (x: number, y: number, z: number): Vec => [
      u + x * c - z * s,
      y,
      -(v + x * s + z * c),
    ];

    this.box([u, v], [long, wide], [low - 0.4, eaves], tone, turn);
    const [l, w] = [long / 2 + 0.25, wide / 2 + 0.3];
    this.solid
      .use(roof)
      .loft(
        [-l, l].map((x): Vec[] => [
          at(x, eaves - 0.05, -w),
          at(x, eaves + 0.14, -w),
          at(x, eaves + ridge + 0.14, 0),
          at(x, eaves + 0.14, w),
          at(x, eaves - 0.05, w),
        ])
      );
  }
}
