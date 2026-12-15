import { BufferAttribute } from "three/webgpu";
import { ModelBuilder, Vec } from "../models/builder";

/** Between decks, m. */
export const DECK = 2.8;

export const WHITE = 0xf2f2f2;
export const OFF_WHITE = 0xdcdcdc;
const ANTIFOUL = 0x353535;
export const DARK = 0x1f1f1f;
export const CHARCOAL = 0x383838;
const CABIN_GLOW = 0xcbcbcb;
export const GLASS = 0x202020;
export const STEEL = 0x6a6a6a;
export const DECK_GREY = 0x8a8a8a;

/** Containers and trailers, light to dark. */
export const BOXES = [
  0x9a9a9a, 0x7a7a7a, 0x5c5c5c, 0x8a8a8a, 0xb4b4b4, 0x4a4a4a,
];

export const clamp = (x: number, low: number, high: number) =>
  Math.min(Math.max(x, low), high);

/** 0 at u = 0 rising to 1 at u = 1: how a waterline or deck fills out. */
const ease = (u: number, power: number) =>
  u >= 1 ? 1 : u <= 0 ? 0 : Math.sin((u * Math.PI) / 2) ** power;

// --- Hulls. ---

interface HullSpec {
  length: number;
  beam: number;
  freeboard: number;
  draft: number;
  /** Of the length, over which the bow narrows to its stem. */
  entry: number;
  /** Of the length, over which the stern narrows to its transom. */
  run: number;
  /** The transom's width, of the beam. */
  transom: number;
  /** How far the stem leans forward of where it meets the water, m. */
  rake: number;
  /** How much higher the deck is at the bow, m. */
  sheer: number;
  /** Centre across, m: a catamaran's hulls are off it. */
  x?: number;
  sides: number;
  deck: number;
  /** Topsides above this height, m, are `topsides`. */
  band?: [number, number];
}

/** Stations along the hull, 0 at the bow: closer where its lines curve. */
const LOW_STATIONS = [0, 0.045, 0.1, 0.19, 0.32, 0.6, 0.85, 0.94, 1];

const STATIONS = [
  0, 0.01, 0.025, 0.045, 0.07, 0.1, 0.14, 0.19, 0.25, 0.32, 0.4, 0.5, 0.6, 0.7,
  0.78, 0.85, 0.9, 0.94, 0.97, 0.99, 1,
];

/**
 * A hull: raked stem, fine entry, flat run aft to a transom, the deck rising
 * to the bow; painted below the waterline, up the sides, and on deck.
 * Returns its starboard deck edge, bow to stern.
 */
export function hull(b: ShipBuilder, h: HullSpec): Vec[] {
  const { length: L, freeboard, draft, x = 0 } = h;
  const half = h.beam / 2;
  const least = Math.min(0.02 * half, 0.05);
  const entry = h.entry * L;

  const stations = (b.low ? LOW_STATIONS : STATIONS).map((u) => {
    const t = u * L;
    const aft = h.transom + (1 - h.transom) * ease((L - t) / (h.run * L), 0.6);

    return {
      z: -L / 2 + t,
      rake: h.rake * Math.max(0, 1 - t / entry),
      deck: Math.max(half * ease(t / entry, 0.6) * aft, least),
      water: Math.max(half * 0.96 * ease(t / entry, 0.75) * aft, least),
      y: freeboard + h.sheer * Math.max(0, 1 - t / (0.35 * L)) ** 2,
      depth: draft * (0.5 + 0.5 * ease(t / entry, 1)),
    };
  });

  type Station = (typeof stations)[number];

  const across = (s: Station, y: number) =>
    s.water + (s.deck - s.water) * Math.min(y / s.y, 1);

  // Move the foot of each section aft, keeping the stem a single edge
  // all the way down instead of pinching several stations to zero width.
  const along = (s: Station, y: number) => s.z + s.rake * (1 - y / s.y);

  const side = (y0: number, y1: (s: Station) => number) =>
    stations.map((s): Vec[] => [
      [x + across(s, y1(s)), y1(s), along(s, y1(s))],
      [x + across(s, y0), y0, along(s, y0)],
      [x - across(s, y0), y0, along(s, y0)],
      [x - across(s, y1(s)), y1(s), along(s, y1(s))],
    ]);

  const open = { ring: false };

  const first = b.size;

  if (h.band) {
    const [from, color] = h.band;
    b.use(h.sides).loft(
      side(0, () => from),
      open
    );
    b.use(color).loft(
      side(from, (s) => s.y),
      open
    );
  } else {
    b.use(h.sides).loft(
      side(0, (s) => s.y),
      open
    );
  }

  b.topsides.push([first, b.size]);

  // Keep a shallow skirt below the waterline as the boat rolls.
  if (b.low) {
    b.use(ANTIFOUL).loft(
      side(-draft * 0.45, () => 0),
      open
    );
  } else {
    b.use(ANTIFOUL).loft(
      stations.map((s): Vec[] => [
        [x + s.water, 0, s.z + s.rake],
        [x + s.water * 0.85, -0.6 * s.depth, s.z + s.rake],
        [x, -s.depth, s.z + s.rake],
        [x - s.water * 0.85, -0.6 * s.depth, s.z + s.rake],
        [x - s.water, 0, s.z + s.rake],
      ])
    );
  }

  b.use(h.deck);

  for (let i = 0; i < stations.length - 1; i++) {
    const [s, t] = [stations[i], stations[i + 1]];
    b.quad(
      [x, Math.min(s.y, t.y) - 1, (s.z + t.z) / 2],
      [x - s.deck, s.y, s.z],
      [x + s.deck, s.y, s.z],
      [x + t.deck, t.y, t.z],
      [x - t.deck, t.y, t.z]
    );
  }

  return stations.map((s): Vec => [x + s.deck, s.y, s.z]);
}

// --- Superstructure. ---

interface Windows {
  /** Bottom and top, m above the house's floor. */
  from: number;
  to: number;
  pitch: number;
  width: number;
  /** Lit at night: cabins, not bridges. */
  lit?: boolean;
  front?: boolean;
  sides?: boolean;
  back?: boolean;
}

interface House {
  /** Front, toward the bow, and back, m along. */
  z0: number;
  z1: number;
  y0: number;
  y1: number;
  half: number;
  /** The front's top is set back this far, m. */
  rake?: number;
  /** The top's this much wider each side, m: a tug's wheelhouse. */
  flare?: number;
  x?: number;
  color: number;
  windows?: Windows[];
}

/** A deckhouse with rows of windows round it. */
export function house(b: ShipBuilder, h: House) {
  const { z0, z1, y0, y1, half, rake = 0, flare = 0, x = 0 } = h;

  const rect = (y: number, w: number, front: number): Vec[] => [
    [x + w, y, front],
    [x + w, y, z1],
    [x - w, y, z1],
    [x - w, y, front],
  ];

  b.use(h.color).loft([rect(y0, half, z0), rect(y1, half + flare, z0 + rake)]);

  const up = (y: number) => (y - y0) / (y1 - y0);
  const width = (y: number) => half + flare * up(y);
  const front = (y: number) => z0 + rake * up(y);
  const inside: Vec = [x, (y0 + y1) / 2, (z0 + z1) / 2];
  const proud = 0.03;

  /** Evenly spaced panes across a span, centred in it. */
  const panes = (from: number, to: number, pitch: number, size: number) => {
    const span = to - from;
    const n = Math.floor((span + pitch - size) / pitch);
    const start = from + (span - (n - 1) * pitch - size) / 2;

    return Array.from({ length: Math.max(n, 0) }, (_, i) => start + i * pitch);
  };

  for (const w of h.windows ?? []) {
    const [a, c] = [y0 + w.from, y0 + w.to];
    // A continuous strip preserves the light/dark balance of a run
    // of windows once the pillars between them are subpixel.
    const strip = b.low && w.pitch < (z1 - z0) / 4;
    const fill = w.width / w.pitch;
    b.use(
      strip ? (fill > 0.65 ? 0x656565 : 0xbcbcbc) : GLASS,
      w.lit ? (strip ? 0x979797 : CABIN_GLOW) : 0
    );

    if (w.sides !== false) {
      const from = Math.max(front(a), front(c)) + 0.3;

      const widthZ = strip ? z1 - 0.3 - from : w.width;

      for (const z of strip
        ? [from]
        : panes(from, z1 - 0.3, w.pitch, w.width)) {
        for (const sign of [-1, 1]) {
          const at = (y: number) => x + sign * (width(y) + proud);
          b.quad(
            inside,
            [at(a), a, z],
            [at(a), a, z + widthZ],
            [at(c), c, z + widthZ],
            [at(c), c, z]
          );
        }
      }
    }

    const ends: [boolean | undefined, (y: number) => number][] = [
      [w.front, (y) => front(y) - proud],
      [w.back, () => z1 + proud],
    ];

    for (const [shown, at] of ends) {
      if (!shown) continue;
      const room = Math.min(width(a), width(c)) - 0.3;

      const widthX = strip ? 2 * room : w.width;

      for (const u of strip ? [-room] : panes(-room, room, w.pitch, w.width)) {
        b.quad(
          inside,
          [x + u, a, at(a)],
          [x + u + widthX, a, at(a)],
          [x + u + widthX, c, at(c)],
          [x + u, c, at(c)]
        );
      }
    }
  }
}

/** A funnel, rounded in plan, raked aft, with a dark top. */
export function funnel(
  b: ModelBuilder,
  [x, y0, z]: Vec,
  height: number,
  long: number,
  wide: number,
  color: number,
  taper = 1
) {
  const rake = height * 0.2;

  const section = (y: number): Vec[] => {
    const shift = (rake * (y - y0)) / height;
    const span = long * (1 - ((1 - taper) * (y - y0)) / height);
    const c = Math.min(span, wide) * 0.45;

    return [
      [x + wide, y, z + shift - span + c],
      [x + wide, y, z + shift + span - c],
      [x + wide - c, y, z + shift + span],
      [x - wide + c, y, z + shift + span],
      [x - wide, y, z + shift + span - c],
      [x - wide, y, z + shift - span + c],
      [x - wide + c, y, z + shift - span],
      [x + wide - c, y, z + shift - span],
    ];
  };

  const top = y0 + height;
  const band = Math.min(1.5, height * 0.15);
  b.use(color).loft([section(y0), section(top - band)]);
  b.use(DARK).loft([section(top - band), section(top)]);
}

/** A mast from `foot`, with a yard for its radar. Returns its top. */
export function mast(
  b: ModelBuilder,
  foot: Vec,
  height: number,
  yard: number
): Vec {
  const [x, y, z] = foot;
  const top: Vec = [x, y + height, z];
  const r = clamp(height * 0.02, 0.04, 0.3);
  b.use(OFF_WHITE).cylinder(foot, top, r);

  if (yard > 0) {
    const at = y + height * 0.75;
    b.box([x - yard, at - r, z - r], [x + yard, at + r, z + r]);
  }

  return top;
}

/** A row of boats or rafts in davits, along the side at `y`. */
export function lifeboats(
  b: ModelBuilder,
  x: number,
  y: number,
  from: number,
  to: number,
  count: number
) {
  const length = clamp((to - from) / count - 2, 4, 9);
  const r = length * 0.17;
  b.use(OFF_WHITE);

  for (let i = 0; i < count; i++) {
    const z = from + ((i + 0.5) * (to - from)) / count;

    for (const sign of [-1, 1]) {
      b.tube(
        [
          [z - length / 2, r * 0.3, y + r, r * 0.3],
          [z - length * 0.35, r, y + r, r],
          [z + length * 0.4, r, y + r, r],
          [z + length / 2, r * 0.6, y + r, r * 0.6],
        ],
        sign * x
      );
    }
  }
}

/** Rubber fendering along the deck edge, both sides. */
export function fender(b: ModelBuilder, edge: Vec[], radius: number) {
  b.use(DARK);

  for (const sign of [-1, 1]) {
    for (let i = 1; i < edge.length - 1; i++) {
      const [ax, ay, az] = edge[i];
      const [bx, by, bz] = edge[i + 1];
      b.cylinder(
        [sign * ax, ay - radius, az],
        [sign * bx, by - radius, bz],
        radius
      );
    }
  }
}

// Append small fittings last so the same vertex buffer serves both ranges.
export class ShipBuilder extends ModelBuilder {
  constructor(readonly low = false) {
    super();
  }

  override cylinder(a: Vec, b: Vec, radius: number) {
    if (this.low) this.sides = 3;
    super.cylinder(a, b, radius);
  }

  override tube(rings: number[][], x = 0) {
    if (this.low) this.sides = 4;
    super.tube(rings, x);
  }

  // Project only onto side faces, leaving the decks and transom bare.
  readonly livery: {
    sides: [number, number][];
    project: (z: number, y: number, starboard: boolean) => [number, number];
  }[] = [];

  readonly topsides: [number, number][] = [];
  private readonly finishes: [number, number, number][] = [];

  override use(hex: number, glow = 0) {
    if (this.low) return super.use(hex, glow);

    // A clear coat, exposed hardware, window glass and rubber catch quite
    // different highlights, even when their paint has much the same grey.
    const roughness =
      hex === GLASS ? 0.22 : hex === STEEL ? 0.36 : hex === DARK ? 0.76 : 0.54;

    this.finishes.push([this.size, roughness, hex === STEEL ? 0.45 : 0]);

    return super.use(hex, glow);
  }

  override build(skin: "smooth" | "welded" | "riveted" = "smooth") {
    const geometry = super.build();

    if (this.livery.length) {
      const { position, normal } = geometry.attributes;
      const uv = new BufferAttribute(new Float32Array(this.size * 2), 2);

      for (const { sides, project } of this.livery) {
        for (const [first, end] of sides) {
          for (let i = first; i < end; i++) {
            const nx = normal.getX(i);

            if (Math.abs(nx) < 0.75) continue;
            uv.setXY(i, ...project(position.getZ(i), position.getY(i), nx > 0));
          }
        }
      }

      geometry.setAttribute("uv", uv);
    }

    if (this.low) return geometry;
    const data = new Float32Array(this.size * 3);

    for (let i = 0; i < this.finishes.length; i++) {
      const [start, roughness, metalness] = this.finishes[i];
      const end = this.finishes[i + 1]?.[0] ?? this.size;

      for (let j = start; j < end; j++) {
        data[j * 3] = roughness;
        data[j * 3 + 1] = metalness;
      }
    }

    for (const [start, end] of this.topsides) {
      for (let j = start; j < end; j++) {
        data[j * 3] = skin === "smooth" ? 0.34 : 0.42;
        data[j * 3 + 1] = 0;
        data[j * 3 + 2] = skin === "smooth" ? 1 : skin === "welded" ? 2 : 3;
      }
    }

    geometry.setAttribute("finish", new BufferAttribute(data, 3));

    return geometry;
  }

  readonly fittings: (() => void)[] = [];

  rail(x: number, y: number, start: number, end: number, height = 1) {
    this.use(OFF_WHITE);

    for (const h of [height * 0.5, height]) {
      this.box(
        [x - 0.035, y + h - 0.035, start],
        [x + 0.035, y + h + 0.035, end]
      );
    }

    const n = Math.max(1, Math.ceil((end - start) / 2.5));

    for (let i = 0; i <= n; i++) {
      const z = start + ((end - start) * i) / n;
      this.box([x - 0.04, y, z - 0.04], [x + 0.04, y + height, z + 0.04]);
    }
  }

  radar(top: Vec, scale: number) {
    const [, y, z] = top;
    this.use(OFF_WHITE);

    for (const sign of [-1, 1]) {
      this.cylinder(
        [sign * scale, y - 6 * scale, z],
        [0, y - 2 * scale, z],
        0.11 * scale
      );
      this.cylinder(
        [sign * 2 * scale, y - 1.5 * scale, z],
        [sign * 2 * scale, y + 0.4 * scale, z],
        0.05 * scale
      );
    }

    this.box(
      [-2.3 * scale, y - 1.6 * scale, z - 0.14 * scale],
      [2.3 * scale, y - 1.4 * scale, z + 0.14 * scale]
    );
    this.use(STEEL).cylinder(top, [0, y + 1.6 * scale, z], 0.055 * scale);
  }
}
