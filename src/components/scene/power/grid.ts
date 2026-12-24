/**
 * Transpower's kinds of structure: steel towers carrying two circuits,
 * three or one (D, T, S), single poles carrying two or one (DP, SP), a pi
 * pole (PI: two poles and a beam), and a line's termination at a
 * substation's gantry (X).
 */
export type StructureType = "D" | "T" | "S" | "DP" | "SP" | "PI" | "X";

/**
 * Where a structure stands, how tall the lidar found it (0 for a
 * termination, which wasn't measured), and the greatest design voltage of
 * the lines on it, kV. The HVDC link is the 350.
 */
export type Structure = [
  easting: number,
  northing: number,
  ground: number,
  height: number,
  type: StructureType,
  kv: number,
];

/**
 * Two structures, by their place in STRUCTURES, with conductors strung
 * between them; and where the ground comes nearest the wires: how far
 * along (`at`, 0..1), and how far it rises there over the line between the
 * structures' feet, m.
 */
export type Span = [a: number, b: number, at: number, rise: number];

/** Floats to a wire in `wires`: from (xyz), to (xyz), sag, gauge. */
export const WIRE_STRIDE = 8;
