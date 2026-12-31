import {
  HalfFloatType,
  NearestFilter,
  Vector2,
  type Node,
  type TextureNode,
} from "three/webgpu";
import {
  abs,
  ceil,
  float,
  Fn,
  If,
  int,
  ivec2,
  Loop,
  max,
  min,
  mix,
  perspectiveDepthToViewZ,
  rtt,
  smoothstep,
  sqrt,
  sign,
  screenCoordinate,
  screenSize,
  uniformArray,
  uv,
  vec2,
  vec4,
} from "three/tsl";
import { switchedOff } from "./stats";
import type { Keep } from "./owned";
import { blurMotion, type MotionBlur, motionStreaks } from "./frame/motionBlur";

/**
 * Lens blur taps, as three's dof node lays them out (Vogel's spiral, which
 * fills the disc evenly). One adaptive disc for blur, another only at soft
 * foreground boundaries. The highlight filter keeps its 15 fixed taps.
 */
const BLUR_TAPS = 64;
const GOLDEN_ANGLE = 2.39996323;

function spiral(i: number, r: number) {
  const angle = i * GOLDEN_ANGLE;

  return new Vector2(r * Math.cos(angle), r * Math.sin(angle));
}

// The centre already seeds the maximum. Keep the original 15 positions.
const bokehTaps = Array.from({ length: 15 }, (_, i) =>
  vec2(spiral((i + 1) * 5, Math.sqrt((i + 1) / 16)))
);

// The variable blur changes only the scale and how far along the spiral
// to read. Precompute the angle and the numerator of each radius.
const blurTaps = uniformArray<"vec2">(
  Array.from({ length: BLUR_TAPS }, (_, i) => spiral(i, Math.sqrt(i + 0.5)))
);

/**
 * The blur's taps go by the disc's area: all of them only at the largest
 * blur, and never fewer than this. Most of a frame is nearly sharp, its
 * disc a pixel or two across, where 64 taps read the same few texels: at the
 * overview this is most of what the depth of field cost (?off=doftaps for
 * all 64 everywhere).
 */
const FEWEST_TAPS = 5;

/**
 * Blurs under this, 0..1 of the largest, spread no highlights: the disc is
 * within a texel of the half-size blur, and it's mixed in at under a fifth.
 */
const NO_BOKEH = 0.09;

/** The authored sharp picture is gone at half the maximum blur radius. */
const FULL_BLUR = 0.5;

/** Four spokes, in half-resolution texels. Covers up to 2000px of height
 * before increasing the stride. */
const MAX_STEPS = 8;

type Scalar = Node<"float">;

type UV = Node<"vec2">;

interface Optics {
  radius: UV;
  near: Scalar;
  far: Scalar;
  blurAt: (viewZ: Scalar) => Scalar;
  reversed: boolean;
  /** The passes' size, of the canvas's each way (see lensSize). */
  size: number;
  /** The picture as the passes read it: all that's under one of their texels. */
  coarse: Node<"vec4">;
  motion: MotionBlur | null;
}

/** Uniform area, variable radius. Explicit LOD makes reads inside the loop
 * independent of derivatives across different pixels' loop bounds. */
function disc(
  image: TextureNode,
  size: UV,
  amount: Scalar,
  everyTap: boolean,
  collect: (sample: Node<"vec4">, index: Node<"int">, count: Scalar) => void
) {
  const count = int(
    everyTap
      ? float(BLUR_TAPS)
      : min(amount.mul(amount).mul(BLUR_TAPS).add(FEWEST_TAPS), BLUR_TAPS)
  ).toVar();

  const step = size
    .mul(amount)
    .div(sqrt(float(count)))
    .toVar();

  const sample = (i: Node<"int">) => {
    const tap = blurTaps.element(i);
    const at = uv().add(step.mul(tap));
    collect(image.sample(at).level(float(0)).toVar(), i, float(count));
  };

  const grouped = count.sub(count.mod(int(4))).toVar();

  Loop({ start: 0, end: grouped, type: "int", update: 4 }, ({ i }) => {
    for (let j = 0; j < 4; j++) sample(i.add(int(j)));
  });
  Loop({ start: grouped, end: count, type: "int" }, ({ i }) => {
    sample(i);
  });

  return float(count);
}

/** Allow a gradual change of focus along a surface. A sharp sliver or a
 * surface across the focal plane cannot contribute to this disc. */
function sameLayer(centre: Scalar, sample: Scalar) {
  const tolerance = max(abs(centre).mul(0.5), 0.0001);

  return smoothstep(0, tolerance, tolerance.sub(abs(centre.sub(sample))));
}

/** Search across the largest possible disc, even at an in-focus pixel.
 * The four adjacent colours also supply the far layer at a sharp edge. */
function neighbourhood(image: TextureNode, radius: UV, centre: Scalar) {
  const near = max(centre.negate(), 0);
  const largest = near.toVar();
  const smallest = near.toVar();
  const distant = vec4(0).toVar();

  // Both targets have the same texel grid. Offset directly from the
  // fragment centre and clamp at the frame edge, as the sampler does.
  const edge = screenSize.sub(1);

  const neighbour = (offset: UV) =>
    image.load(ivec2(screenCoordinate.xy.add(offset).clamp(vec2(0), edge)));

  const axes = [vec2(1, 0), vec2(-1, 0), vec2(0, 1), vec2(0, -1)];

  function include(coc: Scalar) {
    const reach = max(coc.negate(), 0);
    largest.assign(max(largest, reach));
    smallest.assign(min(smallest, reach));
  }

  for (const axis of axes) {
    const sample = neighbour(axis);
    const weight = smoothstep(NO_BOKEH, FULL_BLUR, sample.a);
    distant.addAssign(vec4(sample.rgb, 1).mul(weight));
    include(sample.a);
  }

  // Walking in texels keeps thin wires from falling between samples
  // on high-DPI displays. The bound is uniform across the viewport.
  const extent = radius.y.mul(screenSize.y);
  const stride = max(1, extent.div(MAX_STEPS));
  const limit = int(min(MAX_STEPS, ceil(extent))).add(1);

  Loop({ start: 2, end: limit, type: "int" }, ({ i }) => {
    const offset = float(i).mul(stride);

    for (const axis of axes) {
      include(neighbour(axis.mul(offset)).a);
    }
  });

  return { near, largest, smallest, distant };
}

/** Gather the two sides separately only where the foreground radius changes.
 * Each incoming sample must reach us with its own circle of confusion. */
function foreground(
  image: TextureNode,
  radius: UV,
  centre: Scalar,
  base: Node<"vec3">,
  everyTap: boolean
) {
  const { near, largest, smallest, distant } = neighbourhood(
    image,
    radius,
    centre
  );

  const range = largest.sub(smallest);

  // A sharp post gets its own colour at full resolution. Extend the far
  // layer under it by one texel so filtering at its sides cannot pull the
  // post's colour into the background.
  const sharp = smoothstep(0, NO_BOKEH, abs(centre)).oneMinus();
  const extend = sharp.mul(min(1, distant.a));
  const far = distant.rgb.div(max(distant.a, 0.0001));
  const result = vec4(mix(base, far, extend), 0).toVar();

  If(range.greaterThan(NO_BOKEH), () => {
    const front = vec4(0).toVar();
    const back = vec4(0).toVar();

    const count = disc(image, radius, largest, everyTap, (sample, i, total) => {
      const source = max(sample.a.negate(), 0);
      const portion = smoothstep(smallest, largest, source);
      const d2 = float(i).add(0.5).div(total).mul(largest.mul(largest));
      const covers = source.mul(source).greaterThanEqual(d2);
      const colour = vec4(sample.rgb, 1);

      front.addAssign(colour.mul(covers.select(portion, 0)));
      back.addAssign(colour.mul(portion.oneMinus()));
    });

    // On the near side, uncover some of the background. On the far side,
    // admit foreground colour in proportion to the area that reached us.
    const here = smoothstep(smallest, largest, near);
    const coverage = front.a.div(count);
    const behind = back.rgb.div(max(back.a, 0.0001));
    const ahead = front.rgb.div(max(front.a, 0.0001));
    const fill = back.a.greaterThan(0).select(behind, base);
    const layer = mix(ahead, base, here);
    const spread = smoothstep(NO_BOKEH, FULL_BLUR, range);
    const incoming = coverage.mul(here.oneMinus()).mul(spread);

    // Resolve the edge before filtering up to full size. With less than
    // an eighth of the aperture covered, fade back to the sharp input.
    // Divide out that final blend here so coverage is applied only once.
    const resolved = max(smoothstep(0, 0.125, coverage).mul(spread), incoming);
    const local = min(1, abs(centre).div(FULL_BLUR));
    const weight = max(resolved, local);
    const over = incoming.div(max(weight, 0.0001));
    const through = here.mul(coverage.oneMinus()).mul(spread);

    result.assign(vec4(mix(mix(base, fill, through), layer, over), resolved));
  });

  return result;
}

/** Three half-size passes. Preserve the side of focus until the last
 * pass, then use alpha for the minimum blend at a foreground edge.
 * `through` is a sharp picture as the lens has it. */
export function lensPasses(
  depth: TextureNode,
  { radius, near, far, blurAt, reversed, size, coarse, motion }: Optics,
  keep: Keep
) {
  const signed = !switchedOff("signeddof");
  const everyTap = switchedOff("doftaps");

  const depthAt = (at: UV) => depth.sample(at).r;

  const blurOf = (z: Scalar) => {
    const coc = blurAt(perspectiveDepthToViewZ(z, near, far));
    const amount = smoothstep(0, 1, abs(coc));

    return signed ? sign(coc).mul(amount) : amount;
  };

  const halfSize = {
    type: HalfFloatType,
    resolutionScale: size,
    depthBuffer: false,
  };

  // Linear interpolation of opposite signs would invent a sharp surface.
  const discrete = signed
    ? { ...halfSize, minFilter: NearestFilter, magFilter: NearestFilter }
    : halfSize;

  const input = Fn(() => {
    // Keep narrow foreground objects even when a 2x2 footprint straddles
    // the edge. Offsets are in the half-size pass's own texels.
    const offset = screenSize.reciprocal().mul(0.25);
    const other = offset.mul(vec2(1, -1));

    const closer = reversed ? max : min;

    const closest = closer(
      closer(depthAt(uv().sub(offset)), depthAt(uv().add(offset))),
      closer(depthAt(uv().sub(other)), depthAt(uv().add(other)))
    );

    return vec4(coarse.rgb, blurOf(closest));
  });

  const half = keep(rtt(signed ? input() : coarse, null, null, discrete));

  // Both signed passes sample a same-size, nearest-filtered texture at
  // texel centres. A disc inside half a texel can only read its centre.
  // Use the actual target dimensions for odd-sized buffers and leave a
  // small margin for UV roundoff near the texel boundary.
  const texels = max(radius.x.mul(screenSize.x), radius.y.mul(screenSize.y));

  const reachesNeighbour = (amount: Scalar) =>
    amount.mul(texels).greaterThanEqual(0.499);

  const blur = Fn(() => {
    const centre = half.sample(uv());
    const coc = signed ? centre.a : blurOf(depthAt(uv()));
    const mean = centre.rgb.toVar();

    const gather = () => {
      const sum = vec4(0).toVar();

      disc(half, radius, abs(coc), everyTap, (tap) => {
        const w = signed ? sameLayer(coc, tap.a) : float(1);

        sum.addAssign(vec4(tap.rgb, 1).mul(w));
      });

      const average = sum.rgb.div(max(sum.a, 0.0001));
      mean.assign(sum.a.greaterThan(0).select(average, centre.rgb));
    };

    if (signed && !everyTap) If(reachesNeighbour(abs(coc)), gather);
    else gather();

    return vec4(mean, coc);
  });

  const blurred = keep(rtt(blur(), null, null, discrete));

  const highlights = Fn(() => {
    const at = uv();
    const centre = blurred.sample(at);
    const brightest = centre.rgb.toVar();
    const amount = abs(centre.a);

    const spread = amount.greaterThan(everyTap ? -1 : NO_BOKEH);
    If(
      signed && !everyTap ? spread.and(reachesNeighbour(amount)) : spread,
      () => {
        const step = radius.mul(amount).toVar();

        for (const tap of bokehTaps) {
          const sample = blurred.sample(at.add(step.mul(tap))).level(float(0));

          const light = signed
            ? mix(centre.rgb, sample.rgb, sameLayer(centre.a, sample.a))
            : sample.rgb;

          brightest.assign(max(brightest, light));
        }
      }
    );

    return signed
      ? foreground(blurred, radius, centre.a, brightest, everyTap)
      : vec4(brightest, amount);
  });

  const bokeh = keep(rtt(highlights(), null, null, halfSize));
  half.name = "Lens input";
  blurred.name = "Lens blur";
  bokeh.name = "Lens bokeh";

  const streaks =
    motion && keep(motionStreaks(motion, depthAt(uv()), bokeh, size));

  const through = (color: Node<"vec4">): Node<"vec4"> => {
    const soft = bokeh.sample(uv());
    const z = depthAt(uv());

    // Read local focus at the output resolution so a sharp mast never
    // inherits the blur radius of the bright sky next to it.
    const amount = signed
      ? max(soft.a, abs(blurOf(z)).div(FULL_BLUR))
      : soft.a.div(FULL_BLUR);

    const sharp = mix(color.rgb, soft.rgb, amount);

    const picture = vec4(amount.greaterThanEqual(1).select(soft.rgb, sharp), 1);

    return motion && streaks
      ? blurMotion(motion, picture, z, streaks)
      : picture;
  };

  return { through, bokeh };
}
