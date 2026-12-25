import { smoothstep, uniform } from "three/tsl";

/** 1 while there are tufts standing in the grass (./tufts.ts), 0 otherwise. */
export const standing = uniform(0);

/**
 * How far the painted grass gives way to the thatch under real tufts, `away`
 * metres from the eye: this close they're thick enough to hide the ground,
 * and a blade painted on it is a few blurred texels.
 */
export const thatchAt = (away) => smoothstep(26, 7, away).mul(standing);
