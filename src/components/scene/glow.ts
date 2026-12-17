import { type Node, type Renderer, type TextureNode } from "three/webgpu";
import type { Keep } from "./owned";
import { perRenderer } from "./rendererResources";
import {
  Fn,
  int,
  luminance,
  max,
  rtt,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { switchedOff } from "./stats";
import { bloom } from "three/addons/tsl/display/BloomNode.js";

// Lights glow at night: a bloom on what's brighter than any lit surface gets
// after dark. Off by day, when sun glints on the water would bloom too.
// Kept faint and tight: city lights seen across a harbour are crisp points
// with only a hint of halo.

/** Linear luminance a light must pass to glow; only what's over it does. */
const THRESHOLD = 1;

/**
 * The bloom's blur levels add up to about 2.2 times this of what goes in
 * (three with all five), whatever the radius.
 */
const STRENGTH = 0.12;

/**
 * Of three's five blur levels, each half the size of the last, the ones
 * drawn. A level is two passes, and a pass costs about a tenth of a
 * millisecond on an M1 however small it is: the two widest, a quarter of the
 * glow spread over hundreds of pixels, made no difference to see at this
 * strength (?off=bloomlevels for all five, ?off=bloom for no glow).
 */
const LEVELS = 3;

/** 0..1: how far the glow spreads. */
const RADIUS = 0.15;

/** A uniform, so it changes through dusk without rebuilding the pass. */
const strengthFor = perRenderer(() => uniform(0));

/** How strongly lights glow, 0..1. */
export function setNightGlow(renderer: Renderer, night: number) {
  strengthFor(renderer).value = STRENGTH * night;
}

// Only the excess over the threshold glows. Evaluate before reducing
// resolution so an isolated bright window survives the first blur.
function bright(input: Node<"vec4">, threshold: Node<"float"> | number) {
  const v = luminance(input.rgb);

  return vec4(input.rgb.mul(max(v.sub(threshold), 0).div(max(v, 1e-4))), 1);
}

/** Pair adjacent texels into one bilinear read per axis. The destination
 * centre lies between the two middle source pixels at an exact 2:1 step. */
function kernel(radius: number, sigma: number) {
  const gaussian = (x: number) => Math.exp(-0.5 * (x / sigma) ** 2);
  const taps: { offset: number; weight: number }[] = [];
  let total = 0;

  for (let i = 0; i < radius; i += 2) {
    const first = gaussian(i + 0.5);
    const second = gaussian(i + 1.5);
    const weight = first + second;
    const offset = i + 0.5 + second / weight;
    taps.push({ offset, weight }, { offset: -offset, weight });
    total += 2 * weight;
  }

  return taps.map(({ offset, weight }) => ({ offset, weight: weight / total }));
}

// Three's successive widths are 2, 10/3 and 14/3 texels. Here each
// filter also downsamples, so its output grid is one step coarser.
const filters = [kernel(4, 2), kernel(6, 10 / 3), kernel(8, 14 / 3)];

function pyramid(renderer: Renderer, color: Node<"vec4">, keep: Keep) {
  function layer(name: string, node: Node<"vec4">, resolutionScale: number) {
    const target = keep(
      rtt(node, null, null, { resolutionScale, depthBuffer: false })
    );

    target.name = name;

    return target;
  }

  function reduce(input: TextureNode, level: number) {
    const taps = filters[level];

    const blur = Fn(() => {
      // SAFETY: textureDimensions on a 2D render target returns two
      // integers. Three types textureSize as a generic Node.
      const size = input.size(int(0)) as Node<"uvec2">;
      const texel = vec2(size).reciprocal().toVar();
      const sum = vec3(0).toVar();

      for (const y of taps) {
        for (const x of taps) {
          const at = uv().add(texel.mul(vec2(x.offset, y.offset)));
          sum.addAssign(input.sample(at).rgb.mul(x.weight * y.weight));
        }
      }

      return vec4(sum, 1);
    });

    return layer(`cityGlow${level}`, blur(), 0.25 / 2 ** level);
  }

  const highlights = layer("cityHighlights", bright(color, THRESHOLD), 0.5);
  const inner = reduce(highlights, 0);
  const middle = reduce(inner, 1);
  const outer = reduce(middle, 2);

  // Match the reference's level weights and the small attenuation of its
  // truncated Gaussians. Keep a single lookup in the lens and final pass.
  const glow = inner.rgb
    .mul(0.87)
    .add(middle.rgb.mul(0.725))
    .add(outer.rgb.mul(0.584));

  return layer("nightGlow", vec4(glow.mul(strengthFor(renderer)), 1), 0.25);
}

/** Add to linear HDR at the strength setNightGlow gives. No passes by day. */
export function nightGlow(
  renderer: Renderer,
  color,
  night: boolean,
  keep: Keep
) {
  if (!night || switchedOff("bloom")) return null;

  if (!switchedOff("glowpyramid") && !switchedOff("bloomlevels"))
    return pyramid(renderer, color, keep);

  const node = keep(bloom(color, strengthFor(renderer), RADIUS, THRESHOLD));

  if (!switchedOff("bloomlevels")) {
    // SAFETY: BloomNode blurs and sizes its levels up to _nMips
    // (BloomNode.js, updateBefore), which its types leave out. A three
    // that's dropped it ignores this and draws all five.
    (node as typeof node & { _nMips: number })._nMips = LEVELS;

    // The rest are never drawn: nothing of them in the sum.
    for (const tint of node.bloomTintColors.slice(LEVELS)) tint.setScalar(0);
  }

  node.highPassFn = ({ input, threshold }) => bright(input, threshold);

  return node;
}
