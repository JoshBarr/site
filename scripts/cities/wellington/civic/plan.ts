import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";

// Walls, roofs and lamps laid out on plan, for the public buildings modelled
// by hand: x is east and z south, in metres from a building's middle.

export type Place = readonly [x: number, z: number];

/** How high something is over a place: the same all over, or by where. */
type Height = number | ((x: number, z: number) => number);

const heightAt = (y: Height, [x, z]: Place) =>
  y instanceof Function ? y(x, z) : y;

export const sub = (p: Place, q: Place): Place => [p[0] - q[0], p[1] - q[1]];

export const along = (p: Place, d: Place, k: number): Place => [
  p[0] + d[0] * k,
  p[1] + d[1] * k,
];

export const unit = ([x, z]: Place): Place => {
  const length = Math.hypot(x, z);

  return [x / length, z / length];
};

/** A flat shape at the heights `y` gives its corners, seen from above or below. */
export function flat(b: ModelBuilder, corners: Place[], y: Height, up = true) {
  const points = corners.map(([x, z]): Vec => [x, heightAt(y, [x, z]), z]);

  const share = (k: 0 | 1 | 2) =>
    points.reduce((sum, p) => sum + p[k] / points.length, 0);

  b.polygon([share(0), share(1) + (up ? -20 : 20), share(2)], points);
}

/** An upright face from `p` to `q`, looking away from `inside`. */
export function wall(
  b: ModelBuilder,
  p: Place,
  q: Place,
  low: Height,
  high: Height,
  inside: Place
) {
  b.quad(
    [inside[0], (heightAt(low, p) + heightAt(high, p)) / 2, inside[1]],
    [p[0], heightAt(low, p), p[1]],
    [q[0], heightAt(low, q), q[1]],
    [q[0], heightAt(high, q), q[1]],
    [p[0], heightAt(high, p), p[1]]
  );
}

/** A lit bar from `p` to `q`, at the heights `y` gives. */
export function bar(
  b: ModelBuilder,
  p: Place,
  q: Place,
  y: Height,
  half: number
) {
  const d = unit(sub(q, p));

  b.loft(
    [p, q].map((place): Vec[] => {
      const [x, z] = place;
      const top = heightAt(y, place);

      return [
        [x - d[1] * half, top, z + d[0] * half],
        [x + d[1] * half, top, z - d[0] * half],
        [x + d[1] * half, top - 0.07, z - d[0] * half],
        [x - d[1] * half, top - 0.07, z + d[0] * half],
      ];
    })
  );
}
