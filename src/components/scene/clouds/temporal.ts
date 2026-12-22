import {
  Camera,
  HalfFloatType,
  Matrix4,
  Node,
  NodeFrame,
  NodeMaterial,
  NodeUpdateType,
  PerspectiveCamera,
  QuadMesh,
  RendererUtils,
  RenderTarget,
  Vector2,
} from "three/webgpu";
import {
  Fn,
  If,
  bool,
  float,
  getScreenPosition,
  getViewPosition,
  max,
  min,
  mix,
  normalize,
  passTexture,
  screenCoordinate,
  screenUV,
  texture,
  uniform,
  vec2,
  vec4,
} from "three/tsl";
import { switchedOff } from "../stats";
import { precompiling } from "../pipelines";

// Far off, the march's steps are hundreds of metres long, so how much cloud a
// pixel finds depends on just where its few samples land. As the view moves
// they slide through the cloud and distant cloud boils. Here the march starts
// at a new offset each frame, and each frame is blended into those before,
// followed across the screen as the camera turns: each pixel averages many
// offsets.

/** Weight of the newest frame. Lower is smoother, and slower to settle. */
const BLEND = 0.1;

// Marching every pixel every frame to keep a tenth of it is most of what the
// clouds cost. With `sub`, the march is half the size each way, and goes
// through one pixel of each 2×2 block of this history's a frame, each in
// turn: a pixel is marched every fourth frame and kept from the history in
// between. Where there's no history to keep (off screen last frame, or after
// a resize) it's the frame's coarse march, spread out.

/**
 * Weight of a pixel's own new march, a frame in four. Tried on the /clouds
 * bench against the march of every pixel: higher flickers, lower smears.
 */
const OWN_BLEND = 0.15;

/**
 * And of the coarse march around it, the three frames between: little, since
 * it's blurred, but it's what moves a pixel on between its own.
 */
const REST_BLEND = 0.04;

// A small cloud, or the thin edge of a big one, the march finds some frames
// and not others. On a frame none of the marches round a pixel find it, the
// bounds say there's no cloud, the history's thrown away, and the cloud's
// edge pops: the clamp turns a little noise into a lot. While the camera's
// still nothing's being uncovered, so then the history's only eased toward
// the bounds, and a miss costs a part of the cloud, not all of it.
// ?off=cloudhold

/**
 * How far a still camera's history is brought to the bounds each frame,
 * where it holds more cloud than they do: cloud that's really gone fades in
 * a few frames. Tried on the /clouds bench: 0.1 flickers a little less
 * still, and trails for a sixth of a second.
 */
const STILL_BOUND = 0.2;

/**
 * The camera's still while what it sees slides less than this a frame, in
 * the history's pixels, and moving, with the bounds in full, by MOVING: a
 * camera following a bus is still, one being dragged round isn't. Judged by
 * the camera, not pixel by pixel: orbiting, the cloud by the target hardly
 * slides, while nearer cloud sweeps across it.
 */
const STILL = 0.05;
const MOVING = 0.5;

/** Cloud nearer than this isn't drawn (the march's NEAR_FADE), m. */
const NEAREST_CLOUD = 600;

/**
 * And it's been still for this many frames before the history's eased in
 * full: first the bounds clear up what the move left.
 */
const SETTLE = 8;

/** The block's pixels in the order they're marched: far apart in turn. */
const ORDER = [
  [0, 0],
  [1, 1],
  [1, 0],
  [0, 1],
];

/**
 * The march's offsets step by the golden ratio, so any run of frames covers
 * the step evenly.
 */
const GOLDEN = 0.6180339887;

/** What's nearer than this reprojects as though it were this far, m. */
const NEAREST = 10;
const FARTHEST = 60000;

let rendererState: any;

type ResetReason = "cut" | "seek" | "resize" | "projection" | "first" | "rest";

/**
 * `map` at `uv`, between its pixels along a Catmull-Rom curve rather than
 * straight lines: the history is read between pixels every frame the view
 * moves, and each straight-line read blurs it a little more. Five reads, the
 * corners of the usual nine left out; `texel` is one of its pixels, in uv.
 */
function sharp(map, uv, texel) {
  const position = uv.div(texel);
  const first = position.sub(0.5).floor().add(0.5);
  const f = position.sub(first);

  const w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5));
  const w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1);
  const w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5));
  const w3 = f.mul(f).mul(f.mul(0.5).sub(0.5));
  const w12 = w1.add(w2);

  const before = first.sub(1).mul(texel);
  const between = first.add(w2.div(w12)).mul(texel);
  const after = first.add(2).mul(texel);

  const taps: [any, any][] = [
    [vec2(between.x, before.y), w12.x.mul(w0.y)],
    [vec2(before.x, between.y), w0.x.mul(w12.y)],
    [between, w12.x.mul(w12.y)],
    [vec2(after.x, between.y), w3.x.mul(w12.y)],
    [vec2(between.x, after.y), w12.x.mul(w3.y)],
  ];

  let sum: any = vec4(0);
  let weights: any = float(0);

  for (const [at, weight] of taps) {
    sum = sum.add(map.sample(at).mul(weight));
    weights = weights.add(weight);
  }

  return sum.div(weights);
}

const moved = new Matrix4();

/**
 * How far what `camera` sees has slid since the frame before, in pixels of
 * a view `height` of them tall: by its turn, by its move, seen against
 * cloud as near as any's drawn, and by its zoom. `wasWorld` and
 * `wasProjection` are its world and projection matrices then.
 */
export function slideOf(
  camera: Camera,
  wasWorld: Matrix4,
  wasProjection: Matrix4,
  height: number
) {
  const was = wasProjection.elements;
  const now = camera.projectionMatrix.elements;

  // Where the camera was, in the view it has now.
  const { elements: m } = moved.multiplyMatrices(
    camera.matrixWorldInverse,
    wasWorld
  );

  const turned = Math.acos(
    Math.min(Math.max((m[0] + m[5] + m[10] - 1) / 2, -1), 1)
  );

  const shifted = Math.hypot(m[12], m[13], m[14]) / NEAREST_CLOUD;
  const zoomed = Math.abs(now[5] / (was[5] || now[5]) - 1);

  // A pixel, in radians, at the middle of the view.
  const pixel = 2 / (now[5] * height);

  return (turned + shifted + zoomed) / pixel;
}

class CloudHistoryNode extends Node {
  private current = new RenderTarget(1, 1, {
    depthBuffer: false,
    type: HalfFloatType,
  });

  private previous = new RenderTarget(1, 1, {
    depthBuffer: false,
    type: HalfFloatType,
  });

  // SAFETY: passTexture only asks its node to build and update before it's
  // read, which any Node does; it's typed for PassNode alone.
  private output = passTexture(this as any, this.current.texture);
  private history = texture(this.previous.texture);
  private material = new NodeMaterial();
  private quad = new QuadMesh(this.material);

  private previousView = uniform(new Matrix4());
  private previousProjection = uniform(new Matrix4());
  /** One pixel of the march, in uv. */
  private texel = uniform(new Vector2());
  /** 1 until a complete coarse frame covers every pixel again. */
  private reset = uniform(1);
  private stationary = uniform(0);
  /** 0..1, how still the camera's been (see STILL). */
  private still = uniform(0);
  private previousWorld = new Matrix4();
  private size = new Vector2();
  private frame = 0;
  private asleep = false;
  // Reuse both the settled colour and the display blur for one draw.
  // Unlike resting under a clear sky, this keeps valid feedback and phase.
  held = false;

  canHold() {
    return (
      !this.held &&
      !this.asleep &&
      !this.reset.value &&
      this.still.value >= 1 &&
      this.camera.matrixWorld.equals(this.previousWorld) &&
      this.camera.projectionMatrix.equals(this.previousProjection.value)
    );
  }

  /** Inspect the last reset and completed fresh resolves with ?cost. */
  lastReset: ResetReason = "first";
  resetCount = 0;

  /** Run before the march so both shaders see the same subpixel. */
  invalidate(reason: ResetReason) {
    this.held = false;
    this.lastReset = reason;
    this.reset.value = 1;
    this.stationary.value = this.still.value = 0;
    this.frame = 0;
    this.jitter.value = 0;
    this.sub?.value.set(...ORDER[0]);
  }

  /**
   * Set while there's nothing for the march to draw (./clearSky.ts): the
   * history's kept as it stands, not drawn. The frame it's drawn again
   * takes the march's as it finds it, as a first frame does: where the
   * camera was when it last drew is long gone.
   */
  set resting(clear: boolean) {
    if (clear && !this.asleep) this.invalidate("rest");
    this.asleep = clear;
  }

  get resting() {
    return this.asleep;
  }

  constructor(
    private march: any,
    distance: any,
    private camera: Camera,
    private jitter: any,
    private sub: any = null
  ) {
    super("vec4");
    this.updateBeforeType = NodeUpdateType.FRAME;

    const cameraPosition = uniform(camera.position);
    const cameraWorld = uniform(camera.matrixWorld);
    const projectionInverse = uniform(camera.projectionMatrixInverse);

    const held = !switchedOff("cloudhold");

    this.material.name = "CloudHistory";
    this.material.fragmentNode = Fn(() => {
      // The march's pixel this one's in, and whether it's the one of its
      // block marched this frame. Marching every pixel, it always is.
      const pixel = screenCoordinate.xy.floor();
      const block = sub ? pixel.div(2).floor() : pixel;
      const centre = block.add(0.5).mul(this.texel);

      const own = sub ? pixel.sub(block.mul(2)).equal(sub).all() : bool(true);

      // The march as it stands here: this pixel's own, or between those
      // around it, which each went through their block's pixel `sub`.
      const around = sub
        ? screenUV.sub(sub.sub(0.5).mul(this.texel).mul(0.5))
        : screenUV;

      const marched = march.sample(centre).toVar();
      const fresh = sub ? own.select(marched, march.sample(around)) : marched;

      const resolved = fresh.toVar();

      If(this.reset.equal(0), () => {
        // Kept within what the neighbourhood shows now, so cloud that's moved
        // or been uncovered doesn't leave a ghost.
        const low3 = marched.toVar();
        const high3 = marched.toVar();

        for (const [x, y] of [
          [-1, -1],
          [0, -1],
          [1, -1],
          [-1, 0],
          [1, 0],
          [-1, 1],
          [0, 1],
          [1, 1],
        ]) {
          const beside = centre.add(vec2(x, y).mul(this.texel));
          const tap = march.sample(beside);
          low3.assign(min(low3, tap));
          high3.assign(max(high3, tap));
        }

        const history = vec4(0).toVar();

        const weight = (
          sub ? own.select(float(OWN_BLEND), float(REST_BLEND)) : float(BLEND)
        ).toVar();

        // The exact same ray projects to this texel's centre at every
        // distance. At the centre Catmull-Rom has just one nonzero tap.
        If(this.stationary.greaterThan(0), () => {
          history.assign(this.history.sample(screenUV));
        }).Else(() => {
          const nearest = distance.sample(sub ? centre : around).r.toVar();

          // Nearest of the four adjacent blocks as well, to avoid smearing edges.
          if (sub) {
            for (const [x, y] of [
              [0, -1],
              [-1, 0],
              [1, 0],
              [0, 1],
            ]) {
              const beside = centre.add(vec2(x, y).mul(this.texel));
              nearest.assign(min(nearest, distance.sample(beside).r));
            }
          }

          // Where this pixel's cloud was last frame: along its ray, as far off
          // as the march found it. As the camera moves, near and far cloud slide
          // across the screen at different rates, so a guess at the distance
          // smears it.
          const view = getViewPosition(screenUV, float(0.5), projectionInverse);
          const direction = normalize(cameraWorld.mul(vec4(view, 0)).xyz);
          const far = nearest.clamp(NEAREST, FARTHEST);
          const point = cameraPosition.add(direction.mul(far));

          const before = getScreenPosition(
            this.previousView.mul(vec4(point, 1)).xyz,
            this.previousProjection
          );

          // Read along a curve: a quarter march renews a pixel too seldom to
          // undo the blur of reading the history between pixels as it moves.
          history.assign(
            sub
              ? sharp(this.history, before, this.texel.mul(0.5))
              : this.history.sample(before)
          );

          const onScreen = before
            .greaterThanEqual(vec2(0))
            .all()
            .and(before.lessThanEqual(vec2(1)).all());

          weight.assign(onScreen.select(weight, float(1)));
        });

        const kept = history;
        const bounded = kept.clamp(low3, high3);
        let past: any = bounded;

        if (held) {
          // The history holds more cloud than any of the marches around it
          // found this frame, and the scene's not in front of where it'd be.
          const missed = kept.a
            .lessThan(low3.a)
            .and(distance.sample(centre).g.greaterThan(0.5));

          past = mix(
            kept,
            bounded,
            missed.select(mix(1, STILL_BOUND, this.still), 1)
          );
        }

        resolved.assign(mix(past, fresh, weight));
      });

      return resolved;
    })();
  }

  getTextureNode() {
    return this.output;
  }

  updateBefore({ renderer }: NodeFrame): undefined {
    if (!renderer || this.resting || this.held) return;

    const { width, height } = this.march.value.image;

    if (width !== this.size.x || height !== this.size.y) {
      // Each of a quarter march's pixels is four of the history's.
      const scale = this.sub ? 2 : 1;

      this.size.set(width, height);
      this.current.setSize(width * scale, height * scale);
      this.previous.setSize(width * scale, height * scale);
      this.texel.value.set(1 / width, 1 / height);

      // If Three resized the march independently it has already drawn.
      // Keep its subpixel phase for this resolve.
      if (!this.reset.value) this.lastReset = "resize";
      this.reset.value = 1;
    }

    // The stillness score also accepts small movements. Those still
    // require reprojection, including subpixel pans and lens changes.
    this.stationary.value = Number(
      !this.reset.value &&
        this.camera instanceof PerspectiveCamera &&
        this.camera.matrixWorld.equals(this.previousWorld) &&
        this.camera.projectionMatrix.equals(this.previousProjection.value)
    );
    this.still.value = this.reset.value ? 0 : this.stillness();

    rendererState = RendererUtils.resetRendererState(renderer, rendererState);

    this.output.value = this.current.texture;
    this.history.value = this.previous.texture;
    renderer.setRenderTarget(this.current);
    this.quad.render(renderer);

    RendererUtils.restoreRendererState(renderer, rendererState);

    // A sweep can suppress nested draws. Present a real render if one
    // happened, but never promote this target to feedback during a sweep.
    if (precompiling(renderer)) return;

    [this.current, this.previous] = [this.previous, this.current];
    this.previousView.value.copy(this.camera.matrixWorldInverse);
    this.previousProjection.value.copy(this.camera.projectionMatrix);
    this.previousWorld.copy(this.camera.matrixWorld);

    if (this.reset.value) this.resetCount++;
    this.reset.value = 0;
    this.jitter.value = (this.jitter.value + GOLDEN) % 1;

    // The march has drawn this frame's already; the next frame's pixel.
    if (this.sub) {
      this.frame = (this.frame + 1) % ORDER.length;
      this.sub.value.set(...ORDER[this.frame]);
    }
  }

  /**
   * How still the camera is, 0..1, by how far its view's slid since the
   * last frame: falls at once, rises over SETTLE frames.
   */
  private stillness() {
    const slid = slideOf(
      this.camera,
      this.previousWorld,
      this.previousProjection.value,
      this.current.height
    );

    // Smoothstep, down from 1.
    const x = Math.min(Math.max((slid - STILL) / (MOVING - STILL), 0), 1);
    const still = 1 - x * x * (3 - 2 * x);

    return Math.min(still, this.still.value + 1 / SETTLE);
  }

  setup(builder) {
    // So the march renders first.
    builder.getNodeProperties(this).march = this.march;

    return this.output;
  }

  dispose() {
    super.dispose();
    this.current.dispose();
    this.previous.dispose();
    this.material.dispose();
  }
}

/**
 * The clouds' march, `march` (an rtt node), accumulated over frames: read it
 * through getTextureNode(). `distance` is the march's second output: in r how
 * far off each pixel's cloud is, in g whether there's room for any before the
 * scene. Advances `offset` (a uniform, 0..1 of a step)
 * for the march to start at. With `sub` (a vec2 uniform), the march is taken
 * to be half this history's size each way and to go through one pixel of
 * each 2×2 block a frame, which it sets `sub` to.
 */
export function cloudHistory(
  march,
  distance,
  camera: Camera,
  offset,
  sub: any = null
) {
  return new CloudHistoryNode(march, distance, camera, offset, sub);
}
