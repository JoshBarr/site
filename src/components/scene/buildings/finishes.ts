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
        const lap = joint(up, 0.16, 0.017, dy);

        const lean = float(1)
          .sub(smoothstep(0.04, 0.08, dy))
          .mul(0.09);

        relief.assign(
          vec2(0, lean.sub(lap.depth.mul(0.42)).add(lap.slope.mul(0.12)))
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

/** Share of an eave's fascia that shows under its gutter. */
const BELOW_GUTTER = 0.36;

/**
 * An eave's edge: how its light turns, up and down it, and its grey's share.
 * A level one has a gutter along the top, round underneath, which shades the
 * board below it. One up a gable has a capping. `edge` is 0 at the foot of the
 * board to 1 at its top, and `size` how much of that a pixel covers.
 */
export function eaveEdge(edge: Scalar, size: Scalar, level: Node<"bool">) {
  const near = float(1).sub(smoothstep(0.25, 0.7, size));
  // Its lip's a line of sun on a wall in shade: a dotted one, too thin.
  const wide = float(1).sub(smoothstep(0.06, 0.24, size));
  const soft = size.max(0.03);
  const up = edge.sub(BELOW_GUTTER).div(1 - BELOW_GUTTER);

  const gutter = smoothstep(
    float(BELOW_GUTTER).sub(soft),
    float(BELOW_GUTTER).add(soft),
    edge
  );

  // Its lip stands up at the top and catches the sky.
  const lip = smoothstep(float(0.88).sub(soft), float(0.88).add(soft), up);
  const round = mix(float(-1.1), 0.25, up.clamp(0, 1).sqrt());
  const shadow = mix(0.62, 0.4, edge.div(BELOW_GUTTER).clamp(0, 1));
  const cap = smoothstep(float(0.72).sub(soft), float(0.72).add(soft), edge);

  return {
    tilt: select(level, gutter.mul(mix(round, 0.7, lip)), cap.mul(0.3))
      .mul(near)
      .mul(wide),
    shade: mix(
      float(0.88),
      select(level, mix(shadow, 1, gutter), mix(0.86, 1, cap)),
      near
    ),
  };
}

/** Under a soffit: `edge` 1 at the wall, where least light gets in. */
export const soffitShade = (edge: Scalar) =>
  mix(0.82, 0.42, edge.mul(edge.oneMinus().mul(0.4).add(0.6)));

/** A house stands on a concrete base this high, m. */
const BASE = 0.26;

/** Share of a wall that's its base, `aboveGround` m up. */
export const baseOf = (aboveGround: Scalar, dy: Scalar) =>
  float(1).sub(
    smoothstep(
      float(BASE).sub(dy.max(0.01)),
      float(BASE).add(dy.max(0.01)),
      aboveGround
    )
  );

/** A ridge's capping: `edge` 0 at its lip, where it shades the roof, to 1. */
export const capShade = (edge: Scalar, pixel: Scalar) =>
  mix(
    mix(0.5, 1.06, smoothstep(0, pixel.div(0.15).max(0.22), edge)),
    1,
    smoothstep(0.02, 0.07, pixel)
  );

/** A roof tile, m: how much of it shows down the slope, and across. */
const COURSE = 0.33;
const TILE = 0.3;

/**
 * Concrete tiles: each course steps down on to the one below it and shades
 * its top, and each tile rolls up to the lap with the next. `up` is m up the
 * slope. The tilt is along the roof, then up it; the shade's its grey's share.
 */
export function roofTiles(along: Scalar, up: Scalar, dx: Scalar, dy: Scalar) {
  const step = joint(up, COURSE, 0.035, dy);
  const course = floor(up.div(COURSE).add(0.5));
  const tile = floor(along.div(TILE).add(0.5));

  const roll = sin(along.mul((2 * Math.PI) / TILE)).mul(
    float(1).sub(smoothstep(0.14 * TILE, 0.44 * TILE, dx))
  );

  const mottled = hash(tile.add(course.mul(311)).add(2e6))
    .sub(0.5)
    .mul(0.12)
    .mul(float(1).sub(smoothstep(0.1, 0.28, max(dx, dy))));

  return {
    tilt: vec2(roll.mul(0.26), step.slope.mul(0.12).sub(step.depth.mul(0.55))),
    shade: float(1).sub(step.depth.mul(0.42)).add(mottled),
  };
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
