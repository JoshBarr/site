import type { BufferGeometry } from "three/webgpu";

/**
 * A public building with something modelled by hand: all of it, in place of
 * the council's block, or what photos show that the block lacks.
 */
export interface Civic {
  id: string;
  name: string;
  /** Its OpenStreetMap way, as in ../../../buildings/fronts/public.json. */
  osm: number;
  /** Its middle and the council's ground there: NZTM, and m above the sea. */
  site: readonly [east: number, north: number, height: number];
  /**
   * It's the whole building, which the city's tiles leave out
   * (../../../buildings/modelled.mjs). Or only its glass is: the panes and
   * rooms the bake makes from its photos (glass.ts) are left out.
   */
  instead?: "building" | "glass";
  /**
   * The council has it in one block with other buildings, which stay: of that
   * block, only what `gone` says is left out.
   */
  joined?: boolean;
  /**
   * Parts of the council's block that aren't there in life, such as hoardings
   * from the year it was surveyed: outlines, x and z as create()'s, and how
   * high they go. The tiles leave out whatever's wholly inside one, and with
   * `dark` the lights they have there at night too. With `cut`, walls that go
   * on past it are cut through at its edge: it has to be convex.
   */
  gone?: readonly {
    outline: readonly (readonly [x: number, z: number])[];
    high: number;
    dark?: boolean;
    cut?: boolean;
  }[];
  /** About its middle, in metres: x is east, y up from there, and z south. */
  create: () => { solid: BufferGeometry; glass?: BufferGeometry };
}
