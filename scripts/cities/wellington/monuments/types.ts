import type { Civic } from "../civic/types";

/**
 * A memorial, sculpture or other landmark modelled by hand that stands on open
 * ground. `site`'s height is the drawn ground's there, before it's exaggerated,
 * and `gone` is where the council's survey has a lump of its own for it.
 */
export interface Monument extends Pick<
  Civic,
  "id" | "name" | "site" | "gone" | "create"
> {
  /** Trees and scrub the lidar made of it are left out this far round it, m. */
  clear?: number;
  /** It's on a skyline, so it's drawn from anywhere. */
  far?: boolean;
}
