import { Color } from "three/webgpu";
import {
  abs,
  ceil,
  clamp,
  float,
  floor,
  fract,
  fwidth,
  max,
  min,
  mix,
  round,
  select,
  smoothstep,
  step,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { LANE_M, wetness, wornSeal } from "./seal";

// A road's seal and the lines painted on it, drawn by the material from
// where each point of the surface is: shared by the highways and the
// tunnels' floors.

const ROAD = new Color(0x464646);
const LINES = new Color(0xc8c8c8);

/** Lane markings, m: half a line's width, and the dashes. */
const LINE_HALF = 0.075;
const DASH = 12;
const DASH_ON = 0.25;

/** Further than any line is, lanes. */
const NONE = 9;

/** How much of a line covers a point this far from its middle, m. */
const stroke = (distance: Node<"float">, blur: Node<"float">) =>
  smoothstep(blur.add(LINE_HALF), float(LINE_HALF).sub(blur), distance).mul(
    min(float(LINE_HALF * 2).div(blur), 1)
  );

/** Whether there's a dash `along` a line, m, or their mean from far off. */
const dashes = (along: Node<"float">) =>
  mix(
    step(fract(along.div(DASH)), DASH_ON),
    float(DASH_ON),
    clamp(
      fwidth(along)
        .div(DASH * DASH_ON)
        .sub(0.5),
      0,
      1
    )
  );

/**
 * The lines on the council's seal, 0 to 1, at a `lane`: across its road in
 * lanes from the first one's edge, along it in m, how many there are, and
 * which lines there are but the dashes between them: 1 along the first edge,
 * 2 along the last, 4 a solid middle. No lanes, no lines.
 */
export function laneLines(lane: Node<"vec4">) {
  const { x: across, y: along, z: lanes, w: lines } = lane;

  const has = (bit: number) =>
    fract(lines.add(0.25).div(2 * bit)).greaterThan(0.5);

  const inner = ceil(lanes.sub(0.3)).sub(1);
  const divider = clamp(round(across), 1, max(inner, 1));

  const between = select(
    inner.greaterThan(0.5),
    abs(across.sub(divider)),
    float(NONE)
  );

  const edge = min(
    select(has(1), abs(across), float(NONE)),
    select(has(2), abs(across.sub(lanes)), float(NONE))
  );

  const solid = edge
    .lessThan(between)
    .or(has(4).and(abs(divider.mul(2).sub(lanes)).lessThan(0.1)));

  const blur = fwidth(across).mul(LANE_M).add(1e-4);

  return stroke(min(between, edge).mul(LANE_M), blur)
    .mul(select(solid, float(1), dashes(along)))
    .mul(step(0.5, lanes));
}

/**
 * The colour of a road at `mark`: across it in lanes from the kerb edge,
 * along it in m, its lanes, and whether traffic comes the other way past
 * the last of them (or before the first). Lines at whole lanes from the kerb: solid at the
 * edges, dashed between lanes and down the middle of a two-way road. Out of
 * the rain: a tunnel's floor.
 */
export function roadColor(
  mark: Node<"vec4">,
  coverage: Node<"float"> | number = 1
) {
  return roadFinish(mark, coverage, float(0)).color;
}

/** A road's colour, how rough it is, and how wet: 0 dry to 1. */
export function roadFinish(
  mark: Node<"vec4">,
  coverage: Node<"float"> | number = 1,
  wet: Node<"float"> = wetness()
) {
  const worn = wornSeal(mark, wet);
  const across = mark.x;
  const along = mark.y;
  const lanes = mark.z;
  // During a taper the last edge is at a fractional lane. Compare it
  // with the nearest whole divider so the solid line follows the seal.
  // For ramp tapers w holds 2 plus the last dashed divider. The
  // widening includes the old shoulder, so it can exceed a whole lane.
  const ramp = mark.w.greaterThan(2.5);
  // Lanes counted from a two-way road's centre line, not its kerb: the
  // first line's the dashed one, and the last is solid.
  const fromCentre = mark.w.greaterThan(1.5).and(ramp.not());

  const last = select(
    ramp,
    min(round(mark.w.sub(2)), floor(lanes)),
    floor(lanes)
  );

  const divider = clamp(round(across), 0, last);

  const k = select(
    abs(across.sub(lanes)).lessThan(abs(across.sub(divider))),
    lanes,
    divider
  );

  const distance = abs(across.sub(k)).mul(LANE_M);
  const blur = fwidth(across).mul(LANE_M).add(1e-4);

  const cover = stroke(distance, blur);

  // On a ramp taper the old edge becomes a dashed divider as soon as
  // the seal widens. Keep the new outside line solid right to the fork.
  const between = k.greaterThan(0.5);

  const dashed = select(
    ramp,
    between.and(k.lessThan(lanes)),
    select(
      fromCentre,
      k.lessThan(lanes.sub(0.5)),
      between.and(k.lessThan(lanes.sub(0.5)).or(mark.w.greaterThan(0.5)))
    )
  );

  const line = cover
    .mul(select(dashed, dashes(along), float(1)))
    .mul(coverage)
    .mul(worn.y);

  const color = mix(
    vec3(ROAD.r, ROAD.g, ROAD.b).mul(worn.x),
    vec3(LINES.r, LINES.g, LINES.b),
    line
  );

  return { color, roughness: worn.z, wet: worn.w };
}
