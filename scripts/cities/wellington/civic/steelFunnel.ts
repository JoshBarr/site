import type {
  ModelBuilder,
  Vec,
} from "../../../../src/components/scene/models/builder";

const SIDES = 24;

/**
 * One of Queens Wharf's old steel funnels, on a stump of concrete: by the
 * corner of Foxglove, and in the lane by Shed 5. `at` takes places about its
 * middle and heights over the ground.
 */
export function steelFunnel(
  b: ModelBuilder,
  at: (x: number, z: number, y: number) => Vec
) {
  const ring = (radius: number, y: number) =>
    Array.from({ length: SIDES }, (_, i) => {
      const turn = (i / SIDES) * Math.PI * 2;

      return at(Math.cos(turn) * radius, Math.sin(turn) * radius, y);
    });

  b.use(0x6e6e6e);
  b.loft([ring(1.05, -0.5), ring(1, 0.14)]);
  b.use(0x8c8c8c);
  b.loft([ring(0.76, 0.1), ring(0.76, 1.9)]);
  b.use(0x484848);
  b.loft([ring(0.84, 1.86), ring(1.22, 3.85)], { caps: false });
  b.loft([ring(1.22, 3.85), ring(1.17, 3.85)], { caps: false });
  b.use(0x3a3a3a);

  // Its inside, looked down into.
  const [rim, far, well] = [ring(1.17, 3.85), ring(2.4, 3.4), ring(1, 3)];

  rim.forEach((p, i) => {
    const j = (i + 1) % SIDES;
    b.quad(far[i], p, rim[j], well[j], well[i]);
  });
  b.polygon(at(0, 0, 1), well);
}
