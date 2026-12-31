import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet } from "./axes";
import { course, moved } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import type { Look, PaneBuilder } from "./shapes";
import { wire } from "./teAroParts";
import { roll } from "./weathered";

// What the old shops round the corner of Cuba and Ghuznee Streets share:
// fronts that stand a little way out from the council's block, so there's
// room for their windows to be set back, and verandahs that turn corners.

/** How far the fronts stand out from the block's walls. */
export const PROUD = 0.28;

const CLEAR: Look = { tone: 0.03, day: 0.5, night: 0.1, mesh: 0 };

/** The fronts along a line of the block's walls, each from its left end. */
export function fronts(
  b: ModelBuilder,
  line: readonly Place[],
  out: number = PROUD
) {
  const face = moved(line, out);

  return face.slice(1).map((end, i) => new Elevation(b, face[i], end));
}

/** What's over the footpath along some walls, for the tiles to leave out. */
export const footway = (line: readonly Place[], out: number): Place[] => [
  ...line,
  ...moved(line, out).reverse(),
];

/** The edge of a verandah round a corner, which it cuts `cut` m short of. */
export function edgeOf(
  line: readonly Place[],
  out: number,
  cut: number
): Place[] {
  const [start, corner, end] = moved(line, out);

  const toward = ([x, z]: Place): Place => {
    const [dx, dz] = [x - corner[0], z - corner[1]];
    const k = cut / Math.hypot(dx, dz);

    return [corner[0] + dx * k, corner[1] + dz * k];
  };

  return cut ? [start, toward(start), toward(end), end] : [start, corner, end];
}

const raise = ([x, z]: Place, y: number): Vec => [x, y, z];

/**
 * A flat roof or floor between a corner's walls and an edge from edgeOf():
 * `near` is how high it is at the walls, and `far` at its edge.
 */
export function span(
  b: ModelBuilder,
  [start, corner, end]: readonly Place[],
  edge: readonly Place[],
  [near, far]: Span,
  up = true
) {
  const last = edge.length - 1;

  const flat = (...points: Vec[]) => sheet(b, points, up);

  flat(
    raise(start, near),
    raise(corner, near),
    raise(edge[1], far),
    raise(edge[0], far)
  );
  flat(
    raise(corner, near),
    raise(end, near),
    raise(edge[last], far),
    raise(edge[last - 1], far)
  );

  if (last > 2)
    flat(raise(corner, near), raise(edge[1], far), raise(edge[2], far));
}

/** A board along a verandah's edge, and back along its two ends. */
export function fascia(
  b: ModelBuilder,
  [start, , end]: readonly Place[],
  edge: readonly Place[],
  [low, high]: Span,
  thick = 0.06
) {
  const outline: Span[] = [
    [-thick, low],
    [0, low],
    [0, high],
    [-thick, high],
    [-thick, low],
  ];

  course(b, [start, ...edge, end], outline, { caps: false });
}

/** Upright iron bars between two rails, seen from the street. */
export function bars(
  wall: Elevation,
  along: Span,
  [low, high]: Span,
  v: number,
  { every = 0.14, wide = 0.024, rail = 0.05 } = {}
) {
  wall.row(along, [low, high], v, every, wide);

  if (rail)
    for (const y of [low, high])
      wall.block(along, around(y, rail / 2), v + rail / 2, v - rail / 2);
}

/** A strut from the wall down to a verandah's edge. */
export const strut = (
  wall: Elevation,
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  radius = 0.035
) => wire(wall.b, wall.at(from), wall.at(to), radius);

interface ShopWindow {
  /** The glass's own plane, out from the wall's face. */
  v?: number;
  frame?: number;
  /** Sheets of glass across it. */
  across?: number;
  thick?: number;
  /** What shows through it: things on shelves, or tables under lamps. */
  show?: "goods" | "tables" | "nothing";
  glow?: number;
  seed: number;
}

/** A shop's glass, with what shows through it drawn flat behind. */
export function shopWindow(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  {
    v = -0.13,
    frame = 0x4a4a4a,
    across = Math.max(1, Math.round((hole.u[1] - hole.u[0]) / 1.5)),
    thick = 0.05,
    show = "goods",
    glow = 0x70,
    seed,
  }: ShopWindow
) {
  const { b } = wall;
  const [l, r] = hole.u;
  const [low, high] = hole.y;
  const near = v - 0.046;
  const chance = (n: number) => roll(seed * 131 + n * 17);

  wall.glaze(glass, hole, {
    v,
    across,
    lit: 1,
    glow,
    seed,
    behind: 0x3e,
    look: CLEAR,
  });

  if (show === "tables") {
    // A pale counter along the back, tables in front of it, and round lamps.
    b.use(0x5c5c5c, 0x585858);
    patch(wall, [l, r], [low + 0.55, low + 0.95], near);
    const places = Math.max(1, Math.round((r - l) / 1.15));

    for (let i = 0; i < places; i++) {
      const u = l + ((r - l) * (i + 0.3 + 0.4 * chance(i))) / places;
      const top = low + 0.42 + 0.12 * chance(i + 40);
      b.use(0x404040, 0x0a0a0a);
      patch(wall, around(u, 0.34), [top, top + 0.05], near + 0.004);
      patch(wall, around(u, 0.025), [low, top], near + 0.004);
      patch(wall, around(u + 0.52, 0.02), [low, top + 0.22], near + 0.004);

      if (i % 2) continue;
      b.use(0x808080, 0xe0e0e0);
      wall.disc(u, high - 0.3 - 0.2 * chance(i + 80), 0.15, near + 0.006, {
        sides: 7,
      });
    }
  }

  if (show === "goods")
    for (const share of [0, 0.46]) {
      const shelf = low + (high - low) * share;
      b.use(0x4a4a4a, 0x141414);
      patch(wall, [l, r], [shelf, shelf + 0.05], near);

      for (let u = l + 0.1, i = 0; u < r - 0.3; i++) {
        const [p, q, s] = [1, 2, 3].map((n) =>
          chance(i * 7 + n * 101 + share * 990)
        );

        const wide = 0.14 + 0.24 * p;
        b.use(p > 0.5 ? 0x707070 : 0x525252, q > 0.6 ? 0x3c3c3c : 0x1c1c1c);
        patch(
          wall,
          [u, u + wide],
          [shelf + 0.05, shelf + 0.2 + (high - low) * 0.26 * s],
          near + 0.003
        );
        u += wide + 0.12 + 0.4 * q;
      }
    }

  b.use(frame);
  const out = v + 0.03;
  patch(wall, [l, r], [low, low + thick * 1.4], out);
  patch(wall, [l, r], [high - thick, high], out);

  for (let i = 0; i <= across; i++)
    patch(
      wall,
      i === 0
        ? [l, l + thick]
        : i === across
          ? [r - thick, r]
          : around(l + ((r - l) * i) / across, thick / 2),
      [low, high],
      out
    );
}
