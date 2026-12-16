import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  Color,
  CustomBlending,
  DepthTexture,
  DoubleSide,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  NearestFilter,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Plane,
  Quaternion,
  RenderTarget,
  Vector2,
  Vector3,
  Vector4,
  WebGPUCoordinateSystem,
} from "three/webgpu";
import {
  Break,
  Fn,
  If,
  Loop,
  cameraPosition,
  cameraProjectionMatrix,
  cameraWorldMatrix,
  dot,
  float,
  normalize,
  positionGeometry,
  reflector,
  texture,
  uniform,
  varying,
  vec2,
  vec4,
} from "three/tsl";
import {
  KEPT_MIRROR_LAYER,
  REFLECTION_LAYER,
  seaLevel,
  sunDirection,
  sunIntensity,
} from "../environment";
import { switchedOff } from "../stats";
import { stagger } from "../stagger";
import { watchView } from "../frame/viewHistory";
import { createStillView } from "../stillView";

/**
 * What the sea mirrors is the sky, which costs nothing to draw, and the land and the
 * buildings, which stand still and cost the mirror all it costs. So the land
 * and buildings are drawn into a picture of their own that's kept, with its
 * depth, for a second: a wider one than the screen, so there's some to turn
 * into. Each frame the mirror is the sky, drawn new, and that picture laid
 * over it from where the camera is now: each of the mirror's pixels finds
 * what its ray meets in the kept picture by the picture's depth, so a hill
 * moves over the sky behind it as the camera does. What can't be right is
 * what the kept picture never saw: land that was behind other land, and
 * what's turned in from past its edge. So it's drawn again sooner when the
 * camera's gone far enough for those to show. ?off=mirrorkeep is the mirror
 * drawn whole every frame, as it was, and ?mirrorkeep=2 keeps the picture
 * two seconds.
 */
const params =
  typeof location === "undefined"
    ? new URLSearchParams()
    : new URLSearchParams(location.search);

const numberOf = (name: string, otherwise: number) => {
  const value = Number(params.get(name));

  return params.get(name) && Number.isFinite(value) ? value : otherwise;
};

/** The kept picture's good for this long, s. 0: no kept picture. */
export const MIRROR_KEEP =
  typeof location === "undefined" ||
  (!params.has("mirrorkeep") && switchedOff("mirrorkeep"))
    ? 0
    : Math.max(numberOf("mirrorkeep", 1), 0.05);

/** How much wider and taller than the mirror the kept picture is. */
export const MIRROR_WIDE = MIRROR_KEEP
  ? Math.max(numberOf("mirrorwide", 1.3), 1)
  : 1;

/**
 * Its pixels to the mirror's, each way: it's read between its pixels, which
 * softens it, and a few more make that up.
 */
const FINER = numberOf("mirrorfine", 1.25);

/**
 * Drawn again once the camera's gone this far from where it was drawn, of
 * the camera's height over the sea: the nearest the mirror can show is that
 * far off, so what was hidden then is out by no more than this, in radians.
 */
const MOVED = numberOf("mirrormove", 0.05);

/** And no sooner than this many frames after the last, however it moves. */
const WAIT = Math.max(Math.floor(numberOf("mirrorwait", 4)), 1);

/** The view's kept inside this much of the picture, of its half width. */
const COVERED = 0.98;

/** The sun's turned this far, radians, or its light changed by this share. */
const SUN_TURNED = (0.05 * Math.PI) / 180;
const SUN_CHANGED = 0.01;

/** The sea's risen or fallen this far, m. */
const TIDE = 0.05;

/**
 * With the camera still the mirror itself is drawn this often, in frames:
 * between, it's the sky as it was a few frames ago, which only its cloud's
 * drift could tell, and the waves that break the mirror up are new every
 * frame regardless. The pass, however little's in it, is a quarter to half
 * a millisecond of a frame on an M1. ?off=stillmirror draws it every frame.
 */
const MIRROR_HELD = switchedOff("stillmirror") ? 1 : 4;

/** Which of those frames is its turn (see ../stillView.ts). */
const MIRROR_TURN = 2;

/** Why the kept picture's drawn again without waiting its turn. */
const URGENT = new Set(["size", "lens", "cut", "seek"]);

/** Steps toward what each ray meets: two find it where the depth's smooth. */
const STEPS = 3;

declare global {
  /** Set by the measuring scripts: keep the picture, whatever the camera does. */
  var __mirrorHold: boolean | undefined;

  /** Read by the measuring scripts: kept pictures drawn, of frames, and why. */
  var __mirrorKept:
    | { drawn: number; frames: number; why: Record<string, number> }
    | undefined;
}

const position = new Vector3();
const forward = new Vector3();
const up = new Vector3();
const turn = new Quaternion();
const plane = new Plane();
const clip = new Vector4();
const corner = new Vector4();
const size = new Vector2();
const colour = new Color();
const ray = new Vector3();
const UP = new Vector3(0, 1, 0);

/** The edges of the view, to ask whether the kept picture still covers it. */
const EDGES = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [-1, 0],
  [1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
];

/**
 * `camera` as the sea at `level` mirrors it, seeing `wide` times as far to
 * each side, and nothing below the water: three's reflector's own camera
 * (ReflectorNode.updateBefore), widened.
 */
export function placeMirror(
  eye: Camera,
  camera: Camera,
  level: number,
  wide: number
) {
  eye.coordinateSystem = camera.coordinateSystem;
  camera.getWorldPosition(position);
  camera.getWorldQuaternion(turn);
  forward.set(0, 0, -1).applyQuaternion(turn).add(position);
  up.set(0, 1, 0).applyQuaternion(turn);

  eye.position.set(position.x, 2 * level - position.y, position.z);
  eye.up.set(up.x, -up.y, up.z);
  eye.lookAt(forward.x, 2 * level - forward.y, forward.z);
  eye.updateMatrixWorld();
  eye.matrixWorldInverse.copy(eye.matrixWorld).invert();

  const e = eye.projectionMatrix.copy(camera.projectionMatrix).elements;

  e[0] /= wide;
  e[5] /= wide;
  // Mirrored left to right, as the picture is.
  e[8] /= -wide;
  e[9] /= wide;
  e[12] *= -1;

  // The near plane laid along the water (Lengyel's oblique frustum).
  plane.setFromNormalAndCoplanarPoint(UP, position.set(0, level, 0));
  plane.applyMatrix4(eye.matrixWorldInverse);
  clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);

  corner.set(
    (Math.sign(clip.x) + e[8]) / e[0],
    (Math.sign(clip.y) + e[9]) / e[5],
    -1,
    (1 + e[10]) / e[14]
  );

  clip.multiplyScalar(1 / clip.dot(corner));

  e[2] = clip.x;
  e[6] = clip.y;
  e[10] =
    camera.coordinateSystem === WebGPUCoordinateSystem ? clip.z : clip.z + 1;
  e[14] = clip.w;

  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
}

/**
 * Keeps the land and buildings of `mirror` in a picture of their own, and
 * has the mirror draw the sky and that picture. Returns the sheet that lays
 * the picture into the mirror, to go in the scene. WebGPU only: the depths
 * are WebGPU's, 0 to 1.
 */
export function keepMirror(
  mirror: ReturnType<typeof reflector>,
  camera: Camera,
  resolutionScale: number
) {
  const node = mirror.reflector;

  const picture = new RenderTarget(1, 1, {
    type: HalfFloatType,
    depthTexture: new DepthTexture(1, 1),
  });

  picture.texture.minFilter = picture.texture.magFilter = LinearFilter;
  picture.texture.generateMipmaps = false;
  picture.depthTexture!.minFilter = NearestFilter;
  picture.depthTexture!.magFilter = NearestFilter;

  // The kept picture's camera sees what the mirror's did; the mirror's now
  // sees only the sheet.
  const eye = camera.clone();
  eye.layers.set(REFLECTION_LAYER);
  node.getVirtualCamera(camera).layers.set(KEPT_MIRROR_LAYER);

  /** The world into the kept picture, and back out of it. */
  const into = uniform(new Matrix4());
  const outOf = uniform(new Matrix4());

  // SAFETY: a mat4 node's element(i) is its column i, which three's types
  // leave off UniformNode.
  const lens = cameraProjectionMatrix as any;

  // The way each of the mirror's pixels looks, by the mirror camera's own
  // lens (its x and y rows: the reflector rewrites the row its depth is in,
  // and leaves the inverse stale).
  const along = varying(
    cameraWorldMatrix.mul(
      vec4(
        positionGeometry.x
          .add(lens.element(2).x)
          .sub(lens.element(3).x)
          .div(lens.element(0).x),
        positionGeometry.y
          .add(lens.element(2).y)
          .sub(lens.element(3).y)
          .div(lens.element(1).y),
        -1,
        0
      )
    ).xyz
  );

  const way = normalize(along);

  const pictureAt = (at: any) =>
    vec2(at.x.mul(0.5).add(0.5), at.y.mul(-0.5).add(0.5));

  // Where the ray's headed is where it is in the picture if what it meets
  // is far off; then what's there says how far, which says where along the
  // ray to look, and so on.
  const far = into.mul(vec4(way, 0));

  const at = Fn(() => {
    const point = far.xy.div(far.w).clamp(-1, 1).toVar();

    Loop(STEPS, () => {
      const depth = texture(picture.depthTexture!, pictureAt(point)).level(
        float(0)
      ).r;

      // Sky or a hit behind the eye leaves the point unchanged. Every
      // remaining step would fetch the same depth and give the same answer.
      If(depth.greaterThanEqual(1), () => {
        Break();
      });

      const there = outOf.mul(vec4(point, depth, 1));
      const reach = dot(there.xyz.div(there.w).sub(cameraPosition), way);
      const met = into.mul(vec4(cameraPosition.add(way.mul(reach)), 1));

      If(met.w.greaterThan(0).not(), () => {
        Break();
      });
      point.assign(met.xy.div(met.w).clamp(-1, 1));
    });

    return point;
  })();

  const kept = texture(picture.texture, pictureAt(at));

  // Over the mirror's sky as it's kept: the land whole, the buildings'
  // lights added, both already times their cover.
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
  });

  material.fog = false;
  material.vertexNode = vec4(positionGeometry.xy, 0, 1);
  material.colorNode = kept.rgb;
  material.opacityNode = kept.a.saturate();

  // One triangle over the whole of it.
  const geometry = new BufferGeometry();

  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );

  const sheet = new Mesh(geometry, material);
  sheet.name = "kept mirror";
  sheet.frustumCulled = false;
  sheet.layers.set(KEPT_MIRROR_LAYER);

  /** As the kept picture was drawn. */
  const then = {
    at: -Infinity,
    frame: -Infinity,
    position: new Vector3(),
    view: new Matrix4(),
    lens: [0, 0],
    sun: new Vector3(),
    light: 0,
    level: 0,
    width: 0,
    height: 0,
  };

  let frames = 0;

  const tally: NonNullable<typeof globalThis.__mirrorKept> = {
    drawn: 0,
    frames: 0,
    why: {},
  };

  globalThis.__mirrorKept = tally;

  /** Why the kept picture won't do for this camera any more, if it won't. */
  const outgrown = (main: Camera, width: number, height: number) => {
    if (width !== then.width || height !== then.height) return "size";

    const e = main.projectionMatrix.elements;

    if (e[0] !== then.lens[0] || e[5] !== then.lens[1]) return "lens";

    if (Math.abs(seaLevel.value - then.level) > TIDE) return "tide";

    if (
      sunDirection.value.distanceTo(then.sun) > SUN_TURNED ||
      Math.abs(sunIntensity.value - then.light) >
        SUN_CHANGED * Math.max(then.light, 1e-3)
    ) {
      return "sun";
    }

    main.getWorldPosition(position);

    const over = Math.max(Math.abs(position.y - then.level), 5);

    if (position.distanceTo(then.position) > MOVED * over) return "moved";

    // The view's edges, the way they look now, in the lens it was drawn by.
    main.getWorldQuaternion(turn);

    for (const [x, y] of EDGES) {
      ray
        .set((x + e[8]) / e[0], (y + e[9]) / e[5], -1)
        .applyQuaternion(turn)
        .transformDirection(then.view);

      if (ray.z >= 0) return "turned";

      const reach = COVERED * MIRROR_WIDE * -ray.z;

      if (
        Math.abs(ray.x * then.lens[0]) > reach ||
        Math.abs(ray.y * then.lens[1]) > reach
      ) {
        return "turned";
      }
    }

    return null;
  };

  const draw = node.updateBefore.bind(node);
  const still = createStillView(camera, MIRROR_HELD, MIRROR_TURN);
  const view = watchView(camera);

  node.updateBefore = (frame) => {
    const { renderer, scene, camera: main, object, material: drawing } = frame;

    if (!renderer || !scene || !main) return draw(frame);

    frames++;
    tally.frames = frames;

    renderer.getDrawingBufferSize(size);

    const width = Math.round(size.x * resolutionScale * MIRROR_WIDE * FINER);
    const height = Math.round(size.y * resolutionScale * MIRROR_WIDE * FINER);
    const now = performance.now() / 1000;

    // `__mirrorHold` keeps the picture whatever the camera does, to check
    // it against a new one (.cache/shots/trees-octahedral/keep-test.mjs).
    const held = globalThis.__mirrorHold && then.width > 0;

    const wanted = held
      ? null
      : (view.change() ??
        (now - then.at >= MIRROR_KEEP
          ? "age"
          : frames - then.frame >= WAIT
            ? outgrown(main, width, height)
            : null));

    // Drawn when it's its turn among the frame's occasional work
    // (../stagger.ts), a frame on at the soonest: the picture's wider than
    // the view, and waits WAIT frames as it is. At once where there's no
    // picture yet or it's the wrong size or shape.
    const atOnce = then.width === 0 || (wanted !== null && URGENT.has(wanted));

    const why = wanted && (atOnce || stagger.ask("picture")) ? wanted : null;

    if (why) {
      tally.why[why] = (tally.why[why] ?? 0) + 1;

      picture.setSize(width, height);
      placeMirror(eye, main, seaLevel.value, MIRROR_WIDE);
      into.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      outOf.value.copy(into.value).invert();

      then.at = now;
      then.frame = frames;
      main.getWorldPosition(then.position);
      then.view.copy(main.matrixWorldInverse);
      then.lens[0] = main.projectionMatrix.elements[0];
      then.lens[1] = main.projectionMatrix.elements[5];
      then.sun.copy(sunDirection.value);
      then.light = sunIntensity.value;
      then.level = seaLevel.value;
      then.width = width;
      then.height = height;
      tally.drawn++;

      // No sky in it: where there's no land it's clear, to show the mirror's.
      const target = renderer.getRenderTarget();
      const mrt = renderer.getMRT();
      const autoClear = renderer.autoClear;
      const alpha = renderer.getClearAlpha();
      const sky = scene.backgroundNode;

      renderer.getClearColor(colour);
      renderer.setMRT(null);
      renderer.setRenderTarget(picture);
      renderer.autoClear = true;
      renderer.setClearColor(0x000000, 0);
      scene.backgroundNode = null;

      renderer.render(scene, eye);
      view.accept();

      scene.backgroundNode = sky;
      renderer.setClearColor(colour, alpha);
      renderer.autoClear = autoClear;
      renderer.setRenderTarget(target);
      renderer.setMRT(mrt);

      // Drawing it left the frame as its own.
      frame.renderer = renderer;
      frame.scene = scene;
      frame.camera = main;
      frame.object = object;
      frame.material = drawing;
    }

    // The mirror as it was, while the camera's still and its land is.
    if (!why && still.stands(width, height)) return;

    still.made(width, height);
    draw(frame);

    // three keys every draw's shader by the scene's lights and fog, worked
    // out once a render call and kept by the calls' count (NodeManager's
    // getCacheKey). The mirror's a render call inside the scene's: what it
    // keeps is by the mirror camera's lights, and the rest of the scene's
    // pass, all that's drawn after the sea, then takes that for its own.
    // Drawn every frame that's always so, and nothing's the wiser; drawn
    // some frames and not others, the trails and lights after the sea have
    // one key one frame and another the next, and three builds each of them
    // a new pipeline every time (and leaves them out until it's built). So
    // the count's moved on: the scene's pass works its key out again, the
    // same as it had before the sea.
    // SAFETY: three's types have the count read-only; three itself counts
    // it up the same way, at each render call.
    (renderer.info as { calls: number }).calls++;
  };

  return {
    sheet,
    dispose() {
      picture.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
