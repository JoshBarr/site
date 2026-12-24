import type { Node } from "three/webgpu";
import {
  Fn,
  If,
  abs,
  float,
  floor,
  fract,
  hash,
  max,
  mix,
  positionWorld,
  select,
  sin,
  smoothstep,
  vec2,
} from "three/tsl";

import { filteredNoise } from "../traffic/sealNoise";
import { CLADDING } from "./seed";

// Dimensions and the projected pixel widths below are in metres.
type Scalar = Node<"float">;

// A recessed joint. Use the same smooth profile for the depth and
// its signed slope. As the groove shrinks below a pixel its depth fades
// and its sides flatten, so we don't get alternating bright/dark specks.
function joint(at: Scalar, spacing: number, width: number, pixel: Scalar) {
  const centre = fract(at.div(spacing).add(0.5)).sub(0.5).mul(spacing);
  const blur = max(width, pixel);
  const t = centre.div(blur).clamp(-1, 1);
  const scale = float(width).div(blur);

  const visible = float(1).sub(
    smoothstep(spacing * 0.28, spacing * 0.55, pixel)
  );

  const depth = float(1)
    .sub(smoothstep(0, 1, abs(t)))
    .mul(scale)
    .mul(visible);

  const slope = t
    .mul(-4)
    .mul(float(1).sub(abs(t)))
    .mul(scale)
    .mul(scale)
    .mul(visible);

  return { depth, slope };
}

// The two tangent components of the normal, along the wall and up.
// Where two joints meet, the horizontal bed runs through the vertical.
export function cladding(
  seed: Scalar,
  kind: Scalar,
  along: Scalar,
  up: Scalar,
  dx: Scalar,
  dy: Scalar
) {
  return Fn(() => {
    const relief = vec2(0).toVar();
    If(kind.equal(CLADDING.panels), () => {
      const vertical = joint(along, 2.4, 0.032, dx);
      const horizontal = joint(up, 1.7, 0.028, dy);
      relief.assign(
        vec2(
          vertical.slope.mul(0.48).mul(float(1).sub(horizontal.depth)),
          horizontal.slope.mul(0.48)
        )
      );
    })
      .ElseIf(kind.equal(CLADDING.boards), () => {
        // Each board leans back towards its top. The projecting lip
        // turns down sharply and shades the top of the next board.
        const lap = joint(up, 0.16, 0.024, dy);

        const lean = float(1)
          .sub(smoothstep(0.04, 0.08, dy))
          .mul(0.09);

        relief.assign(
          vec2(0, lean.sub(lap.depth.mul(0.64)).add(lap.slope.mul(0.14)))
        );
      })
      .ElseIf(kind.equal(CLADDING.brick), () => {
        const course = floor(up.div(0.086));
        const stagger = course.mul(0.12);
        const bed = joint(up, 0.086, 0.016, dy);
        const head = joint(along.add(stagger), 0.24, 0.016, dx);
        const row = float(1).sub(smoothstep(0.024, 0.05, dy));

        // Slight differences in how each brick sits in the bed. Fade
        // this tilt with the mortar so individual bricks never shimmer.
        const brick = floor(along.add(stagger).div(0.24));

        const tilt = hash(brick.add(course.mul(257)).add(seed.mul(41)).add(1e6))
          .sub(0.5)
          .mul(0.075)
          .mul(row)
          .mul(float(1).sub(smoothstep(0.05, 0.12, dx)));

        relief.assign(
          vec2(
            head.slope.mul(row).mul(0.33).mul(float(1).sub(bed.depth)),
            bed.slope.mul(0.33).add(tilt)
          )
        );
      })
      .Else(() => {
        // Monolithic plaster stays smooth between narrow control joints.
        const gap = joint(along, 5.4, 0.02, dx);
        relief.assign(vec2(gap.slope.mul(0.29), 0));
      });

    return relief;
  })();
}

const PITCH = 0.095;
const SHEET = 8 * PITCH;

// A 95 mm wave with a wider raised lap every eight flutes. Filter
// separately so the sheet edges survive after the flutes disappear.
export function ironSlope(along: Scalar, pixel: Scalar) {
  const wave = sin(along.mul((2 * Math.PI) / PITCH)).mul(
    float(1).sub(smoothstep(0.14 * PITCH, 0.44 * PITCH, pixel))
  );

  const seam = joint(along, SHEET, 0.075, pixel);

  return wave.mul(0.4).sub(seam.slope.mul(0.36));
}

// Fractional change in diffuse grey. Anchor the paint to world height so
// the marks stay put as a wall switches from mapped to recessed windows.
export function weathering(
  seed: Scalar,
  along: Scalar,
  aboveGround: Scalar,
  dx: Scalar,
  dy: Scalar,
  wall: Node<"bool">,
  pitched: Node<"bool">,
  iron: Node<"bool">
) {
  const vertical = vec2(along, positionWorld.y).toVar();
  const plane = select(wall, vertical, positionWorld.xz);
  const patch = filteredNoise(plane.mul(0.6), max(dx, dy).mul(0.6)).toVar();
  const wear = patch.x.mul(0.17).toVar();

  // Broad fading crosses the seams. Rain streaks follow the pitch,
  // leaving flat roofs with just the broad patches.
  If(wall.or(pitched), () => {
    const streak = filteredNoise(
      vertical.mul(vec2(11, 2.6)),
      max(dx.mul(11), dy.mul(2.6))
    ).toVar();

    wear.addAssign(streak.x.mul(0.11));

    If(wall, () => {
      // Splash rises unevenly from the local ground, including on hills.
      const height = aboveGround.add(patch.y.mul(0.23)).add(streak.y.mul(0.1));
      const damp = float(1).sub(smoothstep(0, 0.95, height));
      wear.subAssign(damp.mul(0.4));
    }).ElseIf(iron, () => {
      // Adjacent sheets age differently. Lose the step before it aliases.
      const sheet = floor(along.div(SHEET)).add(seed.mul(37)).add(1e6);
      const visible = float(1).sub(smoothstep(0.14, 0.36, dx));
      wear.addAssign(hash(sheet).sub(0.5).mul(0.19).mul(visible));
    });
  });

  return wear.mul(mix(0.55, 1.15, hash(seed.add(4153))));
}
