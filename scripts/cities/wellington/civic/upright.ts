import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import type { Elevation } from "./elevation";
import { sign } from "./letters";

// Letters that go up or down a wall, not along it.

/** Turns letters set flat on their side, from a `foot` on the wall. */
class Turned extends ModelBuilder {
  constructor(
    private readonly onto: Elevation,
    private readonly foot: readonly [u: number, y: number],
    private readonly way: 1 | -1,
    private readonly out: number
  ) {
    super();
  }

  override slab(points: Vec[]) {
    const [u, y] = this.foot;

    this.onto.face(
      points.map(([x, h]) => [u - h * this.way, y + x * this.way, this.out]),
      [0, 0, 1]
    );
  }
}

/**
 * Letters from `foot`, `out` from the wall: to be read going up it, with their
 * tops to the left, or with a `way` of -1 going down it.
 */
export function upright(
  wall: Elevation,
  text: string,
  foot: readonly [u: number, y: number],
  {
    size,
    weight,
    way = 1,
    out = 0.03,
  }: { size: number; weight: number; way?: 1 | -1; out?: number }
) {
  const letters = new Turned(wall, foot, way, out);
  letters.use(0x808080);
  sign(letters, text, [0, 0, 0], [1, 0], { size, weight });
}
