import { SPECIES } from "./species";

// What the trees' models are covered in close up (species.ts): for each kind
// a spray of its leaves, drawn here in code, that the crown's cards show,
// and its bark, that wraps its stems. A layer a picture: the kinds' sprays
// first, in the kinds' order, then their barks.
//
// A spray is drawn standing up its picture: its twig from the middle of the
// bottom edge (u 0.5, v 0) to near the top. A picture holds a shade (what the
// kind's albedo is multiplied by, half for none) and a cover, 1 where there's
// leaf. Bark covers its whole picture and repeats both ways.

/** A picture's side, texels. */
export const FOLIAGE_SIZE = 256;

/** Kinds of tree (species.ts SPECIES). */
const KINDS = SPECIES.length;

/** After the trees', a fan of strap leaves. */
export const STRAPS = KINDS * 2;

/** Then flowers, for the gardens: a spray of small ones on their stalks, and
 * one round head of florets, filling its picture. */
export const BLOOMS = STRAPS + 1;
export const FLOWER_HEAD = STRAPS + 2;

export const FOLIAGE_LAYERS = STRAPS + 3;

/** The layer a kind's spray of leaves is in, and its bark. */
export const sprayLayer = (kind: number) => kind;
export const barkLayer = (kind: number) => KINDS + kind;

/** Shade is stored as a share of this. */
export const SHADE_SCALE = 2;

/** How long a spray's card is to how wide, by kind: its picture's stretched to it. */
export const SPRAY_ASPECT = [
  1.15, 1.1, 1.1, 1.2, 2.5, 3.1, 1.1, 1.2, 1.45, 1.1, 4.8, 3.1,
];

const SIZE = FOLIAGE_SIZE;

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

/** A picture being drawn: shade and cover a texel, both 0..1 and more. */
class Picture {
  readonly shade = new Float32Array(SIZE * SIZE);
  readonly cover = new Float32Array(SIZE * SIZE);

  /** Paints `shade` over what's there, `cover` of it, at a texel. */
  private put(x: number, y: number, shade: number, cover: number) {
    if (cover <= 0 || x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const at = y * SIZE + x;
    const over = Math.min(cover, 1);
    this.shade[at] += (shade - this.shade[at]) * over;
    this.cover[at] = Math.max(this.cover[at], over);
  }

  /**
   * A leaf from (x, y) `length` long toward `angle` (radians from up the
   * picture, clockwise), `width` across at its widest, all in picture
   * widths. `point` moves its widest part: under 1 toward the stalk, over
   * toward the tip. `teeth` saws its edge.
   */
  leaf(
    x: number,
    y: number,
    angle: number,
    length: number,
    width: number,
    tone: number,
    { point = 1, teeth = 0, fold = 0.16, rib = 0.3 } = {}
  ) {
    const [dx, dy] = [Math.sin(angle), Math.cos(angle)];
    const L = length * SIZE;
    const W = (width * SIZE) / 2;
    const [bx, by] = [x * SIZE, y * SIZE];
    const reach = Math.max(L, W) + 2;
    const [cx, cy] = [bx + (dx * L) / 2, by + (dy * L) / 2];

    for (let py = Math.floor(cy - reach); py <= cy + reach; py++) {
      for (let px = Math.floor(cx - reach); px <= cx + reach; px++) {
        const [rx, ry] = [px + 0.5 - bx, py + 0.5 - by];
        const along = (rx * dx + ry * dy) / L;

        if (along < 0 || along > 1) continue;
        const across = rx * dy - ry * dx;

        const half =
          W *
          Math.sin(Math.PI * along ** point) ** 0.8 *
          (1 - teeth * (0.5 + 0.5 * Math.sin(along * 50)));

        const inside = half - Math.abs(across);

        if (inside < -0.5) continue;

        // Darker along the midrib, and one half in the other's shade, as a
        // leaf folded along it is; paler toward its edge.
        const ribbed = 1 - rib * Math.exp(-((across / 1.1) ** 2));
        const side = across > 0 ? 1 - fold : 1 + fold * 0.5;
        const edge = 1 + 0.12 * (Math.abs(across) / Math.max(half, 1));

        this.put(px, py, tone * ribbed * side * edge, inside + 0.5);
      }
    }
  }

  /** A stroke from (x0, y0) to (x1, y1), `thick` texels across. */
  line(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    thick: number,
    tone: number
  ) {
    const [ax, ay, bx, by] = [x0 * SIZE, y0 * SIZE, x1 * SIZE, y1 * SIZE];
    const [dx, dy] = [bx - ax, by - ay];
    const span = dx * dx + dy * dy || 1;
    const reach = thick / 2 + 1;

    for (
      let py = Math.floor(Math.min(ay, by) - reach);
      py <= Math.max(ay, by) + reach;
      py++
    ) {
      for (
        let px = Math.floor(Math.min(ax, bx) - reach);
        px <= Math.max(ax, bx) + reach;
        px++
      ) {
        const [rx, ry] = [px + 0.5 - ax, py + 0.5 - ay];
        const t = Math.min(Math.max((rx * dx + ry * dy) / span, 0), 1);
        const off = Math.hypot(rx - dx * t, ry - dy * t);

        this.put(px, py, tone, thick / 2 - off + 0.5);
      }
    }
  }

  /** As bytes: shade (of SHADE_SCALE), cover. Bare texels take `tone`. */
  bytes(tone: number) {
    const out = new Uint8Array(SIZE * SIZE * 2);

    for (let i = 0; i < SIZE * SIZE; i++) {
      const shade = this.cover[i] > 0 ? this.shade[i] : tone;
      out[i * 2] = Math.min((shade / SHADE_SCALE) * 255 + 0.5, 255);
      out[i * 2 + 1] = Math.min(this.cover[i] * 255 + 0.5, 255);
    }

    return out;
  }
}

type Draw = (picture: Picture, random: () => number) => void;

const TWIG = 0.55;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * A branchlet of a broadleaved tree: a twig up the picture with side twigs
 * off it in turn, all of them in leaf, `each` to a twig and more at its tip.
 */
function branchlet(
  picture: Picture,
  random: () => number,
  {
    twigs,
    each,
    paired,
    long,
    wide,
    splay,
    leaf,
  }: {
    twigs: number;
    each: number;
    paired: boolean;
    long: number;
    wide: number;
    splay: [number, number];
    leaf: Parameters<Picture["leaf"]>[6];
  }
) {
  const twig = (x: number, y: number, angle: number, length: number) => {
    const [dx, dy] = [Math.sin(angle), Math.cos(angle)];
    const count = Math.max(Math.round(each * (length / 0.4)), 2);

    picture.line(x, y, x + dx * length, y + dy * length, 1.6, TWIG);

    const put = (t: number, turn: number, size: number) =>
      picture.leaf(
        x + dx * length * t,
        y + dy * length * t,
        angle + turn,
        long * size * (0.85 + random() * 0.3),
        wide * size * (0.85 + random() * 0.3),
        0.78 + random() * 0.5,
        leaf
      );

    for (let i = 0; i < count; i++) {
      const t = 0.12 + (i / count) * 0.85;
      const turn = splay[0] + random() * (splay[1] - splay[0]);

      if (paired) {
        put(t, turn, 1);
        put(t, -turn, 1);
      } else {
        put(t, i % 2 ? turn : -turn, 1);
      }
    }

    for (const turn of [-0.45, 0.4, 0]) put(1, turn, 0.8);
  };

  picture.line(0.5, 0, 0.5, 0.5, 2.4, TWIG);

  for (let i = 0; i < twigs; i++) {
    const up = 0.04 + (i / twigs) * 0.5;
    const side = i % 2 ? 1 : -1;
    const angle = side * (0.5 + random() * 0.45);

    // As long as keeps it inside the picture.
    const room = Math.min(
      (0.47 / Math.abs(Math.sin(angle))) * 0.8,
      (0.93 - up) / Math.cos(angle) - long * 0.8
    );

    twig(0.5, up, angle, Math.min(0.3 + random() * 0.2, room));
  }

  twig(0.5, 0.42, (random() - 0.5) * 0.2, 0.38);
}

/**
 * Māhoe: thin, pointed, toothed leaves, a finger long, alternate along the
 * twigs and hanging a little off them, pale-ribbed.
 */
const mahoe: Draw = (picture, random) =>
  branchlet(picture, random, {
    twigs: 6,
    each: 7,
    paired: false,
    long: 0.15,
    wide: 0.055,
    splay: [0.7, 1.25],
    leaf: { point: 0.8, teeth: 0.16 },
  });

/** A pine: shoots bristling with long needles, forward and out all round. */
const pine: Draw = (picture, random) => {
  const shoots: [number, number, number][] = [
    [0.5, 0.5, 0],
    [0.3, 0.42, -0.5],
    [0.7, 0.42, 0.5],
    [0.2, 0.18, -1],
    [0.8, 0.18, 1],
  ];

  picture.line(0.5, 0, 0.5, 0.7, 3, TWIG);

  for (const [x, y, lean] of shoots) {
    if (lean) picture.line(0.5, 0.04, x, y + 0.05, 2.4, TWIG);

    for (let i = 0; i < 110; i++) {
      const t = random();

      const [sx, sy] = [
        x + Math.sin(lean) * t * 0.26,
        y + Math.cos(lean) * t * 0.26,
      ];

      const angle = lean + (random() - 0.5) * 2.2 * (1.1 - t * 0.5);
      const length = 0.11 + random() * 0.08;

      picture.line(
        sx,
        sy,
        sx + Math.sin(angle) * length,
        sy + Math.cos(angle) * length,
        1.9,
        0.7 + random() * 0.7
      );
    }
  }
};

/**
 * Pōhutukawa: thick oval leaves in pairs close along the twigs, crowding
 * to a rosette at each one's end.
 */
const pohutukawa: Draw = (picture, random) =>
  branchlet(picture, random, {
    twigs: 6,
    each: 6,
    paired: true,
    long: 0.125,
    wide: 0.06,
    splay: [0.6, 1.05],
    leaf: { point: 1.1, fold: 0.1, rib: 0.4 },
  });

/** Kānuka: a spray of fine twigs, each thick with leaves no longer than a grain of rice. */
const kanuka: Draw = (picture, random) => {
  picture.line(0.5, 0, 0.5, 0.75, 2, TWIG);

  const twig = (x: number, y: number, angle: number, length: number) => {
    const [dx, dy] = [Math.sin(angle), Math.cos(angle)];

    picture.line(x, y, x + dx * length, y + dy * length, 1.3, TWIG);

    for (let i = 0; i < length * 170; i++) {
      const t = random();

      picture.leaf(
        x + dx * length * t,
        y + dy * length * t,
        angle + (i % 2 ? 1 : -1) * (0.5 + random() * 0.6),
        0.04 + random() * 0.022,
        0.014,
        0.75 + random() * 0.6,
        { rib: 0, fold: 0.3 }
      );
    }
  };

  twig(0.5, 0.3, 0, 0.62);

  for (let i = 0; i < 9; i++) {
    const up = 0.05 + (i / 9) * 0.62;
    const side = i % 2 ? 1 : -1;

    twig(0.5, up, side * (0.45 + random() * 0.4), 0.26 + random() * 0.16);
  }
};

/**
 * A tree fern's frond: a long stalk with leaflets each side, longest a third
 * of the way up and shorter to the tip, each cut into a comb of its own.
 */
const fern: Draw = (picture, random) => {
  picture.line(0.5, 0, 0.5, 0.99, 3, 0.6);

  const pairs = 26;

  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.5) / pairs;
    const up = 0.07 + t * 0.92;
    // The frond's outline: leaflets grow fast from the stalk's bare foot,
    // then taper to the tip.
    const reach = 0.47 * Math.min(t / 0.25, 1) ** 0.7 * (1 - t ** 2.2) + 0.02;

    for (const side of [-1, 1]) {
      // A leaflet, saw-edged for its own comb of lobes, swept a little
      // toward the tip. The card's longer than it's wide (SPRAY_ASPECT),
      // so it's drawn that much narrower here.
      picture.leaf(
        0.5,
        up,
        side * (1.42 + random() * 0.06),
        reach,
        0.03,
        0.8 + random() * 0.4,
        { point: 0.6, teeth: 0.45, rib: 0.35, fold: 0.1 }
      );
    }
  }
};

/**
 * A Norfolk Island pine's branch: the branch itself, and close-set
 * branchlets like lengths of rope swept forward off both its sides, longest
 * a third of the way along and shorter to the tip.
 */
const norfolk: Draw = (picture, random) => {
  picture.line(0.5, 0, 0.5, 0.97, 3, TWIG);

  const pairs = 25;

  for (let i = 0; i < pairs; i++) {
    const t = (i + 0.5) / pairs;
    const up = t * 0.93;

    const reach =
      (0.37 + random() * 0.09) *
      mix(0.55, 1, Math.min(t / 0.25, 1)) *
      (1 - 0.8 * t ** 2.6);

    for (const side of [-1, 1]) {
      const tone = 0.78 + random() * 0.45;
      // Curving forward: the card's longer than it's wide (SPRAY_ASPECT),
      // so that's less up the picture than it is along the branch.
      const [x1, y1] = [0.5 + side * reach * 0.6, up + reach * 0.1];

      const [x2, y2] = [0.5 + side * reach, Math.min(up + reach * 0.27, 0.995)];

      // The scales' shade along its lower edge goes down first.
      picture.line(0.5, up - 0.007, x1, y1 - 0.007, 4.5, tone * 0.55);
      picture.line(x1, y1 - 0.007, x2, y2 - 0.007, 3.5, tone * 0.55);
      picture.line(0.5, up, x1, y1, 4.5, tone);
      picture.line(x1, y1, x2, y2, 3.5, tone * 1.15);
    }
  }
};

/**
 * A palm's frond: a stout pale midrib, and narrow leaflets off both sides of
 * it, pointing on toward the tip. It's `bare` up to the first of them, and
 * they're shortest at each end.
 */
const frond =
  (pairs: number, bare: number, turn: number): Draw =>
  (picture, random) => {
    picture.line(0.5, 0, 0.5, 0.97, 5, 1.25);

    for (let i = 0; i < pairs; i++) {
      const t = (i + 0.5) / pairs;
      const up = bare + t * (0.97 - bare);

      const reach =
        0.46 * Math.min(0.35 + t / 0.3, 1) * (1 - 0.72 * t ** 3.2) +
        random() * 0.02;

      // The card's longer than it's wide (SPRAY_ASPECT), so a leaflet half way
      // to the tip's way is drawn nearly level, and thin.
      for (const side of [-1, 1])
        picture.leaf(
          0.5,
          up,
          side * (turn + random() * 0.07),
          reach,
          0.62 / pairs,
          0.75 + random() * 0.5,
          { point: 0.55, rib: -0.2, fold: 0.18 }
        );
    }
  };

/**
 * Astelia, flax and the bush sedges: long blades fanning from one foot, each
 * folded along a pale rib. The ones behind go down first, darker.
 */
const straps: Draw = (picture, random) => {
  const blades = 12;

  for (let i = 0; i < blades; i++) {
    const front = i / (blades - 1);
    const lean = (((i * 0.618) % 1) - 0.5) * 1.04;

    picture.leaf(
      0.5 + lean * 0.16,
      0,
      lean * 0.92,
      (0.78 + random() * 0.2) * (1 - Math.abs(lean) * 0.25),
      0.042 + random() * 0.018,
      0.5 + front * 0.6 + random() * 0.3,
      { point: 0.55, fold: 0.3, rib: -0.35 }
    );
  }
};

/** Petals round (x, y), and the flower's eye. */
function flower(
  picture: Picture,
  random: () => number,
  [x, y]: [x: number, y: number],
  petals: number,
  size: number,
  tone: number,
  eye: number
) {
  const turn = random() * 6;

  for (let i = 0; i < petals; i++)
    picture.leaf(
      x,
      y,
      turn + (i / petals) * Math.PI * 2,
      size,
      (size * 4) / petals,
      tone * (0.88 + random() * 0.24),
      { point: 1.3, rib: 0.1, fold: 0.08 }
    );

  picture.line(x, y, x, y + 0.002, size * SIZE * 0.5, eye);
}

/**
 * Daisies, salvia, catmint and the like: stalks fanning from one foot, thin
 * leaves up them, and a flower on each. What isn't petal is a leaf's grey,
 * a sixth of theirs.
 */
const blooms: Draw = (picture, random) => {
  const stalks = 17;

  for (let i = 0; i < stalks; i++) {
    const lean = (((i * 0.618) % 1) - 0.5) * 0.92;
    const length = 0.52 + 0.4 * random();
    const x = 0.5 + Math.sin(lean) * length * 0.95;
    const y = Math.cos(lean) * length;
    picture.line(0.5 + lean * 0.12, 0, x, y, 1.8, 0.14);

    for (let j = 0; j < 7; j++) {
      const t = 0.08 + j * 0.11;

      picture.leaf(
        0.5 + lean * 0.12 + (x - 0.5 - lean * 0.12) * t,
        y * t,
        lean + (j % 2 ? 1 : -1) * (0.4 + random() * 0.5),
        0.13 + random() * 0.05,
        0.022,
        0.12 + random() * 0.1,
        { rib: 0.1 }
      );
    }

    flower(picture, random, [x, y], 7, 0.05, 1, 0.4);
  }
};

/** Hydrangea or agapanthus: florets packed in a ball, shaded to its rim. */
const flowerHead: Draw = (picture, random) => {
  const florets = 62;

  for (let i = florets; i > 0; i--) {
    const r = 0.41 * Math.sqrt(i / florets);
    const turn = i * 2.39996;

    flower(
      picture,
      random,
      [0.5 + Math.sin(turn) * r, 0.5 + Math.cos(turn) * r],
      4,
      0.075,
      1.1 - 0.75 * r + 0.25 * (random() - 0.5),
      0.5
    );
  }
};

/** 0..1 from whole numbers. */
function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h ^= Math.imul(seed, 144665);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);

  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise, -1..1, repeating every `px` across and `py` up. */
function ripple(x: number, y: number, px: number, py: number, seed: number) {
  const [xi, yi] = [Math.floor(x), Math.floor(y)];
  const [xf, yf] = [x - xi, y - yi];
  const ease = (t: number) => t * t * (3 - 2 * t);

  const at = (dx: number, dy: number) =>
    hash((xi + dx) % px, (yi + dy) % py, seed) * 2 - 1;

  const [u, v] = [ease(xf), ease(yf)];
  const low = at(0, 0) + (at(1, 0) - at(0, 0)) * u;
  const high = at(0, 1) + (at(1, 1) - at(0, 1)) * u;

  return low + (high - low) * v;
}

const poplar: Draw = (picture, random) =>
  branchlet(picture, random, {
    twigs: 6,
    each: 6,
    paired: false,
    long: 0.13,
    wide: 0.09,
    splay: [0.6, 1.25],
    leaf: { point: 0.7, teeth: 0.07 },
  });

const SPRAYS: Draw[] = [
  mahoe,
  pine,
  pohutukawa,
  kanuka,
  fern,
  norfolk,
  pine,
  kanuka,
  kanuka,
  poplar,
  frond(38, 0.07, 1.3),
  frond(30, 0.03, 1.22),
];

/**
 * A bark's shade at (u, v), both 0..1 and the picture repeating: `noise`
 * is periodic noise at a frequency each way.
 */
type Bark = (
  u: number,
  v: number,
  noise: (fu: number, fv: number, n: number) => number
) => number;

const BARKS: Bark[] = [
  // Māhoe: smooth and pale, blotched with lichen.
  (_u, _v, noise) =>
    1 + 0.3 * Math.sign(noise(5, 4, 0) + 0.1) * 0.5 + 0.25 * noise(12, 9, 1),
  // Pine: thick plates between deep furrows running up it.
  (_u, _v, noise) => {
    const furrow = Math.abs(noise(9, 2, 0) + 0.4 * noise(20, 5, 1));

    return 0.5 + 1.1 * Math.min(furrow * 2.4, 1) + 0.2 * noise(30, 12, 2);
  },
  // Pōhutukawa: grey and stringy, flaking in long strips.
  (_u, _v, noise) =>
    0.95 + 0.4 * noise(26, 2, 0) + 0.3 * Math.abs(noise(10, 3, 1)),
  // Kānuka: papery strips peeling away top to bottom.
  (_u, _v, noise) => 0.9 + 0.65 * noise(34, 1, 0) + 0.25 * noise(14, 3, 1),
  // A tree fern: the stubs of old fronds in a lattice, and matted roots.
  (u, v, noise) => {
    const row = v * 14;
    const across = u * 10 + (Math.floor(row) % 2) * 0.5;
    const [fu, fv] = [across - Math.floor(across) - 0.5, (row % 1) - 0.5];
    const stub = Math.max(1 - Math.hypot(fu, fv) * 2.4, 0);

    return 0.7 + 0.9 * stub + 0.3 * noise(40, 6, 0);
  },
  // A Norfolk Island pine: even, ringed where each whorl of branches was.
  (_u, v, noise) =>
    0.95 +
    0.25 * Math.sin(v * Math.PI * 2 * 10 + noise(3, 3, 0) * 2) +
    0.25 * noise(24, 10, 1),
  (_u, _v, noise) => 0.7 + Math.min(0.8, 2 * Math.abs(noise(12, 3, 1))),
  (_u, _v, noise) => 1 + 0.45 * noise(16, 2, 1) + 0.3 * noise(24, 5, 2),
  (_u, _v, noise) => 1 + 0.4 * noise(9, 6, 0) + 0.25 * noise(21, 7, 1),
  (_u, _v, noise) => 1 + 0.3 * noise(20, 2, 2) + 0.2 * noise(8, 4, 0),
  // A date palm: the cut ends of its old fronds, like a pineapple's scales.
  (u, v, noise) => {
    const row = v * 8;
    const across = u * 6 + (Math.floor(row) % 2) * 0.5;
    const [fu, fv] = [across - Math.floor(across) - 0.5, (row % 1) - 0.5];
    const scale = Math.max(1 - (Math.abs(fu) + Math.abs(fv)) * 1.5, 0);

    return 0.6 + 1.1 * scale + 0.25 * noise(24, 16, 0);
  },
  // A nīkau: smooth, with a thin dark ring where each frond was.
  (_u, v, noise) =>
    1.1 -
    0.5 *
      Math.max(Math.cos(v * Math.PI * 2 * 9 + noise(3, 2, 0) * 0.6), 0) ** 8 +
    0.15 * noise(18, 12, 1),
];

/** Mip levels of each layer the bake reads from (the scene's are the GPU's). */
const LEVELS = 6;

let drawn: Uint8Array[][] | null = null;

/**
 * Every layer, each as its mip levels: two bytes a texel, shade then cover,
 * rows from v = 0.
 */
function layers() {
  if (drawn) return drawn;

  const base: Uint8Array[] = [];

  SPRAYS.forEach((draw, kind) => {
    const picture = new Picture();

    draw(picture, seeded(kind * 977 + 5));
    base.push(picture.bytes(1));
  });

  BARKS.forEach((bark, kind) => {
    const out = new Uint8Array(SIZE * SIZE * 2);

    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const [u, v] = [(x + 0.5) / SIZE, (y + 0.5) / SIZE];

        const noise = (fu: number, fv: number, n: number) =>
          ripple(u * fu, v * fv, fu, fv, kind * 13 + n);

        const shade = Math.min(Math.max(bark(u, v, noise), 0.25), 1.9);
        out[(y * SIZE + x) * 2] = (shade / SHADE_SCALE) * 255 + 0.5;
        out[(y * SIZE + x) * 2 + 1] = 255;
      }
    }

    base.push(out);
  });

  for (const [draw, seed, bare] of [
    [straps, 4409, 1],
    [blooms, 5113, 0.2],
    [flowerHead, 5227, 0.8],
  ] as const) {
    const picture = new Picture();
    draw(picture, seeded(seed));
    base.push(picture.bytes(bare));
  }

  drawn = base.map((level0) => {
    const levels = [level0];

    for (let level = 1; level < LEVELS; level++) {
      const from = levels[level - 1];
      const width = SIZE >> (level - 1);
      const half = width >> 1;
      const to = new Uint8Array(half * half * 2);

      for (let y = 0; y < half; y++) {
        for (let x = 0; x < half; x++) {
          const a = (y * 2 * width + x * 2) * 2;
          const b = a + width * 2;

          for (let c = 0; c < 2; c++) {
            to[(y * half + x) * 2 + c] =
              (from[a + c] +
                from[a + 2 + c] +
                from[b + c] +
                from[b + 2 + c] +
                2) >>
              2;
          }
        }
      }

      levels.push(to);
    }

    return levels;
  });

  return drawn;
}

/** All the layers' first levels, one after another, for the scene's texture. */
export function foliageBytes() {
  const all = new Uint8Array(FOLIAGE_LAYERS * SIZE * SIZE * 2);

  layers().forEach((levels, layer) => {
    all.set(levels[0], layer * SIZE * SIZE * 2);
  });

  return all;
}

/**
 * A layer's shade (as a multiple) and cover (0..1) at (u, v), the nearest
 * texel of mip level `level`: how the bake reads what the scene samples.
 */
export function readFoliage(
  layer: number,
  u: number,
  v: number,
  level: number
): [number, number] {
  const levels = layers()[layer];
  const at = Math.min(Math.max(Math.round(level), 0), LEVELS - 1);
  const width = SIZE >> at;

  const wrap = (t: number) =>
    Math.min(Math.floor((t - Math.floor(t)) * width), width - 1);

  const i = (wrap(v) * width + wrap(u)) * 2;
  const data = levels[at];

  return [(data[i] / 255) * SHADE_SCALE, data[i + 1] / 255];
}
