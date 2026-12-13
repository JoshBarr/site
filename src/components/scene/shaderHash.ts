/** TSL's `hash`, as the GPU works it: PCG of the seed cut to a whole number. */
export function shaderHash(seed: number) {
  const state = (Math.imul(seed >>> 0, 747_796_405) + 2_891_336_453) >>> 0;

  const word =
    Math.imul((state >>> ((state >>> 28) + 4)) ^ state, 277_803_737) >>> 0;

  return Math.fround(((word >>> 22) ^ word) >>> 0) * 2 ** -32;
}
