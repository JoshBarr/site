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
  sin,
  smoothstep,
  vec2,
} from "three/tsl";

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

// A 95 mm wave with a wider raised lap every eight flutes. Filter
// separately so the sheet edges survive after the flutes disappear.
export function ironSlope(along: Scalar, pixel: Scalar) {
  const pitch = 0.095;

  const wave = sin(along.mul((2 * Math.PI) / pitch)).mul(
    float(1).sub(smoothstep(0.14 * pitch, 0.44 * pitch, pixel))
  );

  const seam = joint(along, 8 * pitch, 0.075, pixel);

  return wave.mul(0.4).sub(seam.slope.mul(0.36));
}
