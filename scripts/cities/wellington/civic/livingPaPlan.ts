import { axes } from "./axes";
import type { Elevation, Span } from "./elevation";
import type { Opening as Room } from "./glass";
import { patch } from "./officeFronts";
import type { Place } from "./plan";

// How the Living Pā (livingPa.ts) is set out: `u` is metres along Kelburn
// Parade, down the hill, and `v` metres from the marae towards the street.

/** The top of the walls, over the floor that's level with the marae. */
export const TOP = 12.6;

/** The windows of the two upper floors, and of the ground floor. */
export const UPPER: Span = [9, 11.3];
export const LOWER: Span = [4.87, 7.1];
export const GROUND_HEAD = 3.2;

export const EAST = 15;
export const WEST = -1.7;
export const SOUTH = -20.5;

/** Where the south west corner's cut off, for the road behind. */
export const CUT: readonly [Place, Place] = [
  [-10.7, WEST],
  [SOUTH, 7.7],
];

export const NORTH: readonly [Place, Place, Place] = [
  [36, EAST],
  [37.25, 2],
  [36.9, WEST],
];

export const TIMBER = 0x5e5e5e;
export const BATTENS = 0x545454;
export const DARK_TIMBER = 0x4c4c4c;
export const JOINT = 0x484848;
export const PANEL = 0x4c4c4c;
export const DARK = 0x3c3c3c;
export const STEEL = 0xb8b8b8;
export const CONCRETE = 0xa0a0a0;
export const DECKING = 0x767676;

export const { place, at, side, block, outline } = axes(23.8, [7, 6]);

/** Joints between boards, too fine to have any depth. */
export function boards(
  wall: Elevation,
  span: Span,
  height: Span,
  v: number,
  every = 0.6
) {
  wall.b.use(JOINT);
  wall.row(span, height, v + 0.012, every, 0.035);
}

/** Slats over a window that's there to be opened. */
export function louvre(wall: Elevation, span: Span, [low, high]: Span) {
  wall.b.use(DARK, 0x1c1c1c);
  patch(wall, span, [low, high], -0.1);
  wall.b.use(0x828282, 0x101010);
  const slats = Math.round((high - low) / 0.27);

  for (let i = 0; i < slats; i++) {
    const y = low + ((high - low) * (i + 0.25)) / slats;
    patch(wall, [span[0] + 0.05, span[1] - 0.05], [y, y + 0.13], -0.02);
  }
}

/** Panes that fill `spans` of a wall, each about `wide`. */
export const panes = (
  spans: readonly Span[],
  [low, high]: Span,
  wide: number
): Room["panes"] =>
  spans.flatMap(([l, r]) => {
    const count = Math.max(1, Math.round((r - l) / wide));

    return Array.from(
      { length: count },
      (_, i): [number, number, number, number] => [
        l + ((r - l) * i) / count,
        l + ((r - l) * (i + 1)) / count,
        low,
        high,
      ]
    );
  });

/** The room behind some panes of a wall, which stands `v` m out from it. */
export function room(
  wall: Elevation,
  found: Room["panes"],
  floor: number,
  roof: number,
  deep: number,
  v = 0
): Room {
  const [x, z] = wall.place(0, v);
  const [far, on] = wall.place(1, v);

  return {
    at: [x, z],
    right: [far - x, on - z],
    width: wall.length,
    foot: floor,
    roof: [roof, roof],
    deep,
    panes: found,
    doors: [],
  };
}
