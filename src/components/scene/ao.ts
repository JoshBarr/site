import {
  HalfFloatType,
  LinearFilter,
  Matrix4,
  MeshBasicNodeMaterial,
  PerspectiveCamera,
  QuadMesh,
  RGFormat,
  RenderTarget,
  Vector2,
  WebGPURenderer,
} from "three/webgpu";
import {
  Fn,
  If,
  abs,
  cos,
  cross,
  dot,
  float,
  floor,
  ivec2,
  max,
  min,
  mix,
  normalize,
  perspectiveDepthToViewZ,
  screenCoordinate,
  select,
  sin,
  smoothstep,
  sqrt,
  texture,
  textureLoad,
  uniform,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import { exposeForCost } from "./cost";
import { LAST_DEPTH_DRAWN, lastDepthFor } from "./lastDepth";
import { perRenderer, rendererNode } from "./rendererResources";
import { precompiling } from "./pipelines";
import { addSwitch, switchedOff } from "./stats";

// Ambient occlusion on the buildings: the sky's light is dimmer between
// them, in the creases where blocks meet and under what overhangs. It's an
// extra: the frame-rate governor (./governor.ts) has it left out before it
// draws the scene any smaller, and brought back last, and it fades as it
// goes and comes. Where it's out, the walls have the plain darkening toward
// the street that stood in for it before (./buildings/material.ts), which
// is also all there is without the last frame's depth to read (the WebGL
// fallback, ?off=lastdepth) or under ?off=ao. Under ?stats the Inspector's
// Parameters tab has a switch for it (./stats.tsx).
//
// How much of the sky each point is shut off from by what's around it,
// worked out on screen from the scene's depth as the last frame left it
// (./lastDepth.ts): at each pixel of a picture half the scene's size, a
// spiral of points around it is asked how far above the surface's own plane
// each stands. That's noisy, a different turn of the spiral for each of
// every 4×4 pixels, so a second pass averages each pixel with those around
// it that are at its depth. The buildings then find their own point in that
// picture, as the sea finds its floor, and dim the sky's light by it: the
// sun's isn't touched, nor the windows'.
//
//   ?ao=2        that many times as strong (a power of what's read)
//   ?aoradius=12 the reach, m (AO_RADIUS)
//   ?aodark=6    how dark a corner comes out (DARKNESS)
//   ?aoshow      the buildings drawn as what they read, white for open sky

const asked =
  typeof location === "undefined"
    ? new URLSearchParams()
    : new URLSearchParams(location.search);

/** Whether the buildings are built to read it: there's the depth it reads. */
export const AO = LAST_DEPTH_DRAWN && !switchedOff("ao");

/** The buildings drawn as what they read (?aoshow). */
export const AO_SHOWN = AO && asked.has("aoshow");

/** How far round a point is looked at for what shuts off its sky, m. */
const AO_RADIUS = 20;

/**
 * That reach is never less than this many of the scene's pixels, at a half
 * size picture (far off
 * it grows with the distance, so a street seen from across the harbour is
 * still dark between its buildings), nor more (close up, points too far
 * apart on screen are each new to the GPU's texture cache).
 */
const PIXELS = [10, 96];

/**
 * Nothing's worked out past here, m, and it fades over the last of it: the
 * depth's too coarse for it (about d² / (near × 2²⁴) m).
 */
const REACH = 8000;

/** Points asked at each pixel. */
const POINTS = 12;

/** Turns of the spiral they're on. */
const TURNS = 3.3;

/**
 * A point counts as shutting off sky from this far above the surface's own
 * plane, as the sine of the angle it's seen at: under it is the depth's
 * coarseness and the surface's own curve.
 */
const BIAS = 0.12;

/** A wall's foot, with open ground before it, is about this dark. */
const DARKNESS = Number(asked.get("aodark")) || 4;

/** As far off as a pixel's kept as being, m. */
const FARTHEST = 60000;

/** Depth past this is the sky. */
const SKY = 0.99999;

/**
 * It comes and goes over this long, s, at the governor's word. Shorter than
 * the governor waits before it counts frames again (its SETTLE), so the
 * passes have stopped by then.
 */
const FADE = 0.4;

/**
 * The blur and the buildings count a pixel as the same surface within this
 * many pixels' width of its depth, a pixel off: a roof seen at a slant runs
 * that deep from one pixel to the next.
 */
const SLOPE = 5;

/** The spiral, out from the middle: [across, down] of the reach. */
const SPIRAL = Array.from({ length: POINTS }, (_, i) => {
  const out = (i + 0.5) / POINTS;
  const turn = out * TURNS * 2 * Math.PI;

  return [Math.cos(turn) * out, Math.sin(turn) * out] as const;
});

/**
 * How far round the spiral's turned at each of 4×4 pixels, of a whole turn
 * (the order a 4×4 dither goes in), so the sixteen together ask sixteen
 * times the points and the blur, which takes in each of the sixteen
 * equally, has them all. `x` and `y` are whole.
 */
function turned(x, y) {
  // A 2×2 dither's order from a bit of each: 0 2 / 3 1.
  const two = (a, b) => abs(a.sub(b)).mul(2).add(b);
  const low = two(x.mod(2), y.mod(2));
  const high = two(floor(x.div(2)).mod(2), floor(y.div(2)).mod(2));

  return low.mul(4).add(high).div(16);
}

// Each corner of the 5×5 blur is a 2×2 gather. WebGPU returns bottom
// left, bottom right, top right, top left. Rotate the lanes so the first
// is always the outer corner and the third is closest to the centre.
const CORNERS = [
  [-1, -1, "wxyz"],
  [2, -1, "zwxy"],
  [-1, 2, "xyzw"],
  [2, 2, "yzwx"],
] as const;

const options = {
  type: HalfFloatType,
  format: RGFormat,
  depthBuffer: false,
  minFilter: LinearFilter,
  magFilter: LinearFilter,
  generateMipmaps: false,
};

const ambientOcclusion = { on: true };

if (AO) addSwitch("building AO", ambientOcclusion);

export const aoFor = perRenderer(
  (renderer) => {
    const lastDepth = lastDepthFor(renderer);
    // The sea can advance its depth while a busy frame keeps the last
    // occlusion map. Project buildings through the eye that made the map.
    const into = uniform(new Matrix4());
    // Red holds the sky seen (0..1) and green holds depth in metres.
    // LinearFilter makes Three bind a sampler for gather. Both gather and
    // textureLoad read individual texels regardless of the filtering mode.
    const raw = new RenderTarget(1, 1, options);
    const blurred = new RenderTarget(1, 1, options);

    /** The half-size pictures' size, pixels. */
    const size = uniform(new Vector2(1, 1));

    /**
     * The scene's pixels to one of theirs, each way: 2, or 3 on a canvas of
     * two pixels to a CSS one, where they're as fine on the screen as at 1.5
     * and it's blurred besides.
     */
    const stride = uniform(2);

    /** 1 / the projection's scale across and up: a pixel's tangent. */
    const lens = uniform(new Vector2(1, 1));

    /**
     * How much of it shows, 0..1: 0 while there's no picture to read (none yet,
     * switched off, or no time for it), and the buildings then read nothing.
     * Their street shade is what's left of it (./buildings/material.ts).
     */
    const aoShown = uniform(0);

    const radius = uniform(Number(asked.get("aoradius")) || AO_RADIUS);
    const strength = Number(asked.get("ao")) || 1;

    /** How far off, along the last frame's camera's axis, m. */
    const metres = (depth) =>
      perspectiveDepthToViewZ(depth, lastDepth.near, lastDepth.far).negate();

    /** The width of one of the half-size picture's pixels `far` m off, m. */
    const pixelWidth = (far) => far.mul(lens.y).mul(2).div(size.y);

    /** The pass that works it out, and the one that blurs it. */
    function createPasses() {
      const edge = lastDepth.size.sub(1);

      /** The depth at one of the scene's pixels. */
      const depthAt = (pixel) =>
        textureLoad(lastDepth.map, ivec2(pixel.clamp(vec2(0), edge))).r;

      /**
       * Where a pixel's surface is, m from the camera: across, down and away.
       */
      const pointAt = (pixel, depth) => {
        const at = pixel.add(0.5).div(lastDepth.size).mul(2).sub(1);

        return vec3(at.mul(lens), 1).mul(metres(depth));
      };

      const worked = new MeshBasicNodeMaterial();

      worked.fragmentNode = Fn(() => {
        // The scene's pixel at this one's top left.
        const pixel = floor(screenCoordinate.xy).mul(stride).toVar();
        const depth = depthAt(pixel).toVar();
        // No further than half a float holds: the sky's at the far plane.
        const far = min(metres(depth), FARTHEST).toVar();
        const seen = float(1).toVar();

        If(depth.lessThan(SKY).and(far.lessThan(REACH)), () => {
          const here = pointAt(pixel, depth).toVar();

          // The surface's slope to the pixel either side, whichever's nearer
          // its depth: the other may be past an edge.
          const slope = (x: number, y: number) => {
            const step = vec2(x, y);
            const on = pixel.add(step);
            const back = pixel.sub(step);
            const a = pointAt(on, depthAt(on)).sub(here);
            const b = here.sub(pointAt(back, depthAt(back)));

            return select(abs(a.z).lessThan(abs(b.z)), a, b);
          };

          // Facing the camera.
          const facing = normalize(cross(slope(1, 0), slope(0, 1))).toVar();

          facing.assign(
            select(dot(facing, here).greaterThan(0), facing.negate(), facing)
          );

          // The reach on screen, in the scene's pixels, and what that is in
          // metres once it's held between its ends.
          const perMetre = lastDepth.size.y.div(lens.y.mul(2)).div(far);

          const pixels = radius
            .mul(perMetre)
            .clamp(stride.mul(PIXELS[0] / 2), stride.mul(PIXELS[1] / 2))
            .toVar();

          const reach = pixels.div(perMetre).toVar();

          const turn = turned(
            floor(screenCoordinate.x),
            floor(screenCoordinate.y)
          ).mul(2 * Math.PI);

          const c = cos(turn).toVar();
          const s = sin(turn).toVar();
          const shut = float(0).toVar();

          for (const [x, y] of SPIRAL) {
            const offset = vec2(c.mul(x).sub(s.mul(y)), s.mul(x).add(c.mul(y)));
            const at = floor(pixel.add(offset.mul(pixels)).add(0.5));
            const to = pointAt(at, depthAt(at)).sub(here).toVar();
            const apart = dot(to, to).toVar();

            // How far above the surface's plane it's seen, and less the
            // further off it is: nothing past the reach.
            const above = dot(to, facing).div(sqrt(apart).add(1e-4));
            const near = max(apart.div(reach.mul(reach)).oneMinus(), 0);

            shut.addAssign(max(above.sub(BIAS), 0).mul(near));
          }

          seen.assign(
            mix(
              max(shut.mul(DARKNESS / POINTS).oneMinus(), 0),
              1,
              smoothstep(REACH * 0.6, REACH, far)
            )
          );
        });

        return vec4(seen, far, 0, 1);
      })();

      const smoothed = new MeshBasicNodeMaterial();

      smoothed.fragmentNode = Fn(() => {
        const pixel = floor(screenCoordinate.xy);
        const last = size.sub(1);
        const centre = textureLoad(raw.texture, ivec2(pixel)).rg.toVar();
        const far = centre.y;
        const slack = pixelWidth(far).mul(SLOPE).toVar();
        const visibility = float(1).toVar();

        // Even the outer ring rejects differences of two slack widths.
        // At 8 km half-float depths round to multiples of 4 m. Retain
        // the blur for an extra spacing around the raw visibility cutoff.
        If(far.sub(slack.mul(2)).lessThan(REACH + 4), () => {
          // The same [1, 2, 2, 2, 1] weights along each axis. Reject depth
          // differences twice as slowly on the outer ring as on the inner.
          const sum = centre.x.mul(4).toVar();
          const weight = float(4).toVar();
          const inverse = float(1).div(slack).toVar();
          const map = texture(raw.texture, pixel.div(size));

          for (const [x, y, order] of CORNERS) {
            const corner = map.offset(ivec2(x, y));
            const light = corner.gather(0)[order];
            const depth = corner.gather(1)[order];
            const difference = abs(depth.sub(far)).mul(inverse);

            const same = max(
              difference.mul(vec4(0.5, 0.5, 1, 0.5)).oneMinus(),
              0
            );

            const w = same.mul(vec4(1, 2, 4, 2));

            sum.addAssign(dot(light, w));
            weight.addAssign(dot(w, vec4(1)));
          }

          // The remaining eight neighbours lie on the centre row and column.
          for (const d of [-2, -1, 1, 2]) {
            for (const [x, y] of [
              [d, 0],
              [0, d],
            ]) {
              const read = textureLoad(
                raw.texture,
                ivec2(pixel.add(vec2(x, y)).clamp(vec2(0), last))
              );

              const steps = Math.abs(d);
              const difference = abs(read.g.sub(far)).mul(inverse).div(steps);
              const w = max(difference.oneMinus(), 0).mul(4 / steps);

              sum.addAssign(read.r.mul(w));
              weight.addAssign(w);
            }
          }

          visibility.assign(sum.div(weight));
        });

        return vec4(visibility, far, 0, 1);
      })();

      return {
        work: new QuadMesh(worked),
        smooth: new QuadMesh(smoothed),
        dispose() {
          worked.dispose();
          smoothed.dispose();
        },
      };
    }

    let passes: ReturnType<typeof createPasses> | null = null;
    let draws = 0;

    /**
     * The share of the sky's light that reaches `position` (world) past what's
     * around it, 0..1, as the last frame saw it: 1 where that frame didn't see
     * the point at all.
     */
    function skySeenAt(position) {
      return Fn(() => {
        const was = into.mul(vec4(position, 1));
        const at = was.xy.div(was.w);
        const uv = vec2(at.x.mul(0.5).add(0.5), at.y.mul(-0.5).add(0.5));

        // The four half-size pixels round the point: each stands at the top
        // left of its own of the scene's.
        const among = uv.mul(lastDepth.size).sub(0.5).div(stride);
        const corner = floor(among);
        const within = among.sub(corner);
        const here = was.w;
        const slack = pixelWidth(here).mul(SLOPE);
        const seen = float(1).toVar();

        // Nothing's read while there's no picture, so switched off it costs
        // the buildings a branch.
        If(lastDepth.valid.greaterThan(0).and(aoShown.greaterThan(0)), () => {
          // Gather at the shared corner of the four texels. Clamp-to-edge
          // handles the picture boundary. Reorder WebGPU's lanes into rows
          // (top left, top right, bottom left, bottom right).
          const map = texture(blurred.texture, corner.add(1).div(size));
          const light = map.gather(0).wzxy;
          const depth = map.gather(1).wzxy;

          // Bilinear weights, reduced for surfaces at a different depth.
          // Retain a small contribution even when no depth matches.
          const across = vec2(within.x.oneMinus(), within.x);
          const down = vec2(within.y.oneMinus(), within.y);
          const same = max(abs(depth.sub(here)).div(slack).oneMinus(), 0);
          const weights = across.xyxy.mul(down.xxyy).mul(same.add(1e-3));
          const sum = dot(light, weights);
          const weight = dot(vec4(1), weights);

          const onScreen = here
            .greaterThan(0)
            .and(abs(at.x).lessThan(1))
            .and(abs(at.y).lessThan(1));

          seen.assign(
            mix(1, select(onScreen, sum.div(max(weight, 1e-6)), 1), aoShown)
          );
        });

        return strength === 1 ? seen : seen.pow(strength);
      })();
    }

    /**
     * Works it out from the depth just kept (keepLastDepth), as `camera` drew
     * it: called once the frame's drawn, for the next to read. `delta` is the
     * time since the last frame, s, and `afforded` whether there's time in the
     * frame for it (the governor's extras): it fades out when there isn't, and
     * the passes stop once it's gone.
     */
    function update(
      camera: PerspectiveCamera,
      delta: number,
      afforded: boolean
    ) {
      if (!AO || !renderer.hasInitialized()) return;

      // The switch is at once: the cost table times the frame either side.
      if (!ambientOcclusion.on) {
        aoShown.value = 0;

        return;
      }

      if (precompiling(renderer)) return;

      const step = delta / FADE;

      if (!afforded) {
        aoShown.value = Math.max(aoShown.value - step, 0);

        if (aoShown.value === 0) return;
      }

      const { x: width, y: height } = lastDepth.size.value;

      // Nothing kept yet.
      if (!lastDepth.valid.value || width < 2 || height < 2) {
        aoShown.value = 0;

        return;
      }

      const every = Math.max(2, Math.round(renderer.getPixelRatio() * 1.5));
      const w = Math.ceil(width / every);
      const h = Math.ceil(height / every);

      if (raw.width !== w || raw.height !== h) {
        raw.setSize(w, h);
        blurred.setSize(w, h);
      }

      size.value.set(w, h);
      stride.value = every;
      into.value.copy(lastDepth.into.value);

      lens.value.set(
        1 / camera.projectionMatrix.elements[0],
        1 / camera.projectionMatrix.elements[5]
      );

      passes ??= createPasses();

      const drawingTo = renderer.getRenderTarget();

      try {
        renderer.setRenderTarget(raw);
        passes.work.render(renderer);
        renderer.setRenderTarget(blurred);
        passes.smooth.render(renderer);
        draws++;
      } finally {
        renderer.setRenderTarget(drawingTo);
      }

      // Coming in only once there's this picture for the next frame to read.
      if (afforded) aoShown.value = Math.min(aoShown.value + step, 1);
    }

    const ao = {
      raw,
      blurred,
      // Lower bound on the distance to a building that samples this map.
      nearest: 0,
      aoShown,
      skySeenAt,
      update,
      get on() {
        return ambientOcclusion.on;
      },
      set on(value: boolean) {
        ambientOcclusion.on = value;
      },
      get shown() {
        return aoShown.value;
      },
      get draws() {
        return draws;
      },
      dispose() {
        raw.dispose();
        blurred.dispose();
        passes?.dispose();
      },
    };

    if (AO) exposeForCost({ ao });

    return ao;
  },
  (ao) => ao.dispose()
);

export const aoShown = rendererNode((renderer) => aoFor(renderer).aoShown);

export function skySeenAt(position) {
  return rendererNode((renderer) => aoFor(renderer).skySeenAt(position));
}

export function updateAO(
  renderer: WebGPURenderer,
  camera: PerspectiveCamera,
  delta: number,
  afforded: boolean
) {
  if (AO) aoFor(renderer).update(camera, delta, afforded);
}
