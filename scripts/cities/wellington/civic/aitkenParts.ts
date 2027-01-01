import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";
import { sheet, sides } from "./bowenParts";
import type { Elevation, Span } from "./elevation";
import { patch } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, type PaneBuilder, straight } from "./shapes";
import { roll } from "./weathered";

// What the offices round Parliament share: glass hung on the whole of a wall
// at once, with rooms behind it that are lit or not by the room, and thin fins
// by the hundred.

export const OFFICE: Look = { tone: 0.05, day: 0.72, night: 0.24, mesh: 0 };
export const CLEAR: Look = { tone: 0.04, day: 0.42, night: 0.08, mesh: 0 };

const LAMP = 0x808080;

export const grey = (k: number) =>
  Math.round(255 * Math.min(Math.max(k, 0), 1)) * 0x010101;

interface Hung {
  /** How far out the panes are, over what's painted behind them. */
  v?: number;
  /** Panes across, and in each room. */
  panes: number;
  room?: number;
  /** The share of rooms that are lit, and how bright those are. */
  lit?: number;
  glow?: number;
  behind?: number;
  /** The share of each storey, at its foot, that's a wall behind the glass. */
  wall?: number;
  look?: Look;
  seed?: number;
}

/** The rooms behind a wall of glass, `v` m out, in `storeys` equal ones. */
export function rooms(
  wall: Elevation,
  [l, r]: Span,
  [low, high]: Span,
  storeys: number,
  {
    v = 0.04,
    panes,
    room = 3,
    lit = 0.4,
    glow = 0xa0,
    behind = 0x3a,
    wall: under = 0,
    seed = l * 11 + low * 17,
  }: Omit<Hung, "look">
) {
  const { b } = wall;
  const rise = (high - low) / storeys;
  const wide = (r - l) / panes;

  for (let k = 0; k < storeys; k++) {
    const foot = low + k * rise;
    const sill = foot + rise * under;

    // Rooms in the same state are one patch, so a dark floor's only that.
    let from = 0;

    const state = (i: number) => {
      const chance = roll(Math.round(seed * 100) + k * 977 + i * 31);

      return chance < lit
        ? Math.round(glow * (0.62 + 0.38 * roll(k * 53 + i * 7 + 900)))
        : 0x0c;
    };

    const count = Math.ceil(panes / room);

    for (let i = 1; i <= count; i++) {
      if (i < count && state(i) === state(from)) continue;
      b.use(behind * 0x010101, state(from) * 0x010101);
      patch(
        wall,
        [l + from * room * wide, Math.min(r, l + i * room * wide)],
        [sill, foot + rise],
        v
      );
      from = i;
    }

    if (!under) continue;
    b.use(Math.round(behind * 0.9) * 0x010101);
    patch(wall, [l, r], [foot, sill], v);
  }
}

/** Glass over a whole wall, `storeys` equal ones from `low` to `high`. */
export function hung(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  storeys: number,
  { v = 0.09, look = OFFICE, ...inside }: Hung
) {
  const { panes } = inside;
  const rise = (high - low) / storeys;
  rooms(wall, [l, r], [low, high], storeys, { ...inside, v: v - 0.05 });

  const stations = straight(wall.place(l, v), wall.place(r, v), panes);

  for (let i = 0; i < panes; i++)
    glass.bay(stations[i], stations[i + 1], {
      bay: i,
      off: 0,
      foot: [low, low],
      head: [high, high],
      sill: low,
      rise,
      lookAt: look,
    });
}

/** A thin upright: its front and two sides, for so many that its ends don't tell. */
export function fin(
  wall: Elevation,
  u: number,
  [low, high]: Span,
  { wide = 0.08, v = 0.18, back = 0 } = {}
) {
  if (high - low < 0.2) return;
  wall.block([u - wide / 2, u + wide / 2], [low, high], v, back, "upright");
}

/** Glass at the street with a room behind it that shares one back wall. */
export function lobby(
  wall: Elevation,
  glass: PaneBuilder,
  [l, r]: Span,
  [low, high]: Span,
  { pane = 1.6, look = CLEAR, rise = 0, v = 0 } = {}
) {
  const panes = Math.max(1, Math.round((r - l) / pane));
  const stations = straight(wall.place(l, v), wall.place(r, v), panes);

  for (let i = 0; i < panes; i++)
    glass.bay(stations[i], stations[i + 1], {
      bay: i,
      off: 0,
      foot: [low, low],
      head: [high, high],
      sill: low,
      rise,
      lookAt: look,
    });
}

/** What's behind a lobby's glass: a floor, a ceiling and a core with lamps. */
export function room(
  b: ModelBuilder,
  outline: readonly Place[],
  core: readonly Place[],
  [low, high]: Span,
  lit = 1
) {
  b.use(0x5c5c5c, grey(0.24 * lit));
  sheet(b, outline, low, "up");
  b.use(0x9c9c9c, grey(0.44 * lit));
  sheet(b, outline, high, "down");
  b.use(0x868686, grey(0.42 * lit));
  sides(b, core, [low, high]);
}

/** Lamps let into a soffit, `every` m along a line. */
export function lamps(
  b: ModelBuilder,
  [ax, az]: Place,
  [bx, bz]: Place,
  y: number | ((t: number) => number),
  every = 3,
  half = 0.12
) {
  const count = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / every));

  b.use(LAMP, 0xffffff);

  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const at = y instanceof Function ? y(t) : y;
    const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];

    b.quad(
      [x, at + 1, z],
      [x - half, at - 0.02, z - half],
      [x + half, at - 0.02, z - half],
      [x + half, at - 0.02, z + half],
      [x - half, at - 0.02, z + half]
    );
  }
}

/** A round column with no ends. */
export function column(
  b: ModelBuilder,
  [x, z]: Place,
  [low, high]: Span,
  radius: number,
  around = 10
) {
  const ring = (y: number) =>
    Array.from({ length: around }, (_, i): Vec => {
      const angle = ((i + 0.5) / around) * Math.PI * 2;

      return [x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius];
    });

  b.loft([ring(low), ring(high)], { caps: false });
}
