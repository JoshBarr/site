import { Color } from "three/webgpu";
import { BALLAST_TOP } from "../trains/network";

// A tunnel's inside, across: shared by the linings (geometry.ts) and what's
// seen of them through a portal (inside.ts).

export { BALLAST_TOP };

/** Steps across the arch. */
export const ARCH = 8;

/** Where across each arch's step falls, 0..1: closer together at the sides. */
export const ACROSS = Array.from(
  { length: ARCH + 1 },
  (_, k) => (1 - Math.cos((Math.PI * k) / ARCH)) / 2
);

/**
 * The arch rises this much of the way across, at most this much of the
 * bore's height: the rest of the way up is wall.
 */
export const RISE_ACROSS = 0.45;
export const RISE_UP = 0.4;

export const CONCRETE = new Color(0x7a7a7a);
export const SOFFIT = new Color(0x505050);
export const ASPHALT = new Color(0x464646);

/** The track, as it's laid outside (trains/geometry.ts). */
export const BALLAST = new Color(0x7e7e7e);
export const SLEEPERS = new Color(0x5e5e5e);
export const RAIL_HEAD = new Color(0xb4b4b4);
export const SLEEPER_HALF = 1.05;
export const HALF_GAUGE = 0.535;
export const RAIL_HALF = 0.06;

/** Lamps: this far apart along a bore, m, each this long and wide. */
export const LAMP_EVERY = 15;
export const LAMP_LENGTH = 1.6;
export const LAMP_WIDTH = 0.4;

/** Which steps of the arch the two rows of lamps hang from. */
export const LAMP_ROWS = [2, ARCH - 2];

/** How far out from the crown that is, of the way to the wall. */
export const LAMP_ROW = 1 - 2 * ACROSS[LAMP_ROWS[0]];
