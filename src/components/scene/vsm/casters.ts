import {
  RedFormat,
  RendererUtils,
  RenderTarget,
  type Scene,
  type WebGPURenderer,
} from "three/webgpu";
import {
  Fn,
  If,
  atomicMax,
  atomicStore,
  float,
  floatBitsToUint,
  floor,
  mod,
  positionWorld,
  screenCoordinate,
  shadow,
  storage,
  uint,
  uniform,
  vec2,
  vec4,
} from "three/tsl";
import { lightsFor } from "../environment";
import {
  WORLD,
  SPLIT,
  CAPACITY,
  INNER,
  LEVELS,
  PAGE,
  REACH,
  SIDE,
} from "./pages";
import { atlasFor } from "./receiver";

// Preserve Three's instancing, deformation, cutouts and shadow callbacks.
// The attachment sets the raster grid only. All depth lives in the same
// storage buffer as the indirect building draws.
export function createCasters(renderer: WebGPURenderer) {
  const { nearShadowLight: light } = lightsFor(renderer);
  const { table, depth, grid, basis } = atlasFor(renderer);
  const size = SIDE * INNER;

  const target = new RenderTarget(size, size, {
    format: RedFormat,
    depthBuffer: false,
  });

  const pool = storage(depth, "uint", depth.count).toAtomic();

  const cards = WORLD
    ? uniform(0).onObjectUpdate(({ object }) =>
        object?.userData.worldTree ? 1 : 0
      )
    : uniform(0);

  const node = shadow(light, light.shadow);
  const material = node.getShadowMaterial();
  material.colorWrite = material.depthWrite = material.depthTest = false;
  material.outputNode = Fn(() => {
    const pixel = floor(
      vec2(screenCoordinate.x, float(size).sub(screenCoordinate.y))
    );

    const local = floor(pixel.div(INNER));
    const cell = WORLD ? local.add(grid.xy.div(grid.z).round()) : local;
    const wrapped = WORLD ? mod(cell, vec2(SIDE)) : cell;

    const tag = table.element(
      uint(
        wrapped.y
          .mul(SIDE)
          .add(wrapped.x)
          .add(LEVELS * SIDE * SIDE)
      )
    );

    // Split snapshots include cards. World snapshots hold buildings only,
    // so both restored and newly drawn pages need their trees added.
    const ready = tag.w.greaterThan(SPLIT ? cards : float(0));
    If(
      WORLD ? ready.and(tag.x.equal(cell.x)).and(tag.y.equal(cell.y)) : ready,
      () => {
        const xy = mod(pixel, vec2(INNER)).add(1);

        const index = uint(tag.z)
          .mul(uint(PAGE * PAGE))
          .add(uint(xy.y.mul(PAGE).add(xy.x)));

        const z = basis
          .mul(vec4(positionWorld, 1))
          .z.div(2 * REACH)
          .add(0.5);

        atomicMax(pool.element(index), floatBitsToUint(z));

        const mark = () => {
          atomicStore(
            pool.element(uint(tag.z).add(uint(CAPACITY * PAGE * PAGE))),
            uint(1)
          );
        };

        if (SPLIT) If(cards.equal(0), mark);
        else mark();
      }
    );

    return vec4(0);
  })();

  const camera = light.shadow.camera;
  const centre = grid.value.clone();

  // SAFETY: @types/three gives the shadow callback a Group instead of
  // the renderer's geometry group. Three passes it through unchanged.
  const renderObject = node.getShadowRenderObjectFunction(
    renderer,
    light.shadow
  ) as any;

  return {
    fit(transform: Float32Array) {
      centre.copy(light.target.position).applyMatrix4(basis.value);
      const width = camera.right - camera.left;
      centre.set(
        centre.x + camera.left,
        centre.y + camera.bottom,
        width / SIDE
      );

      if (WORLD) {
        // Align the rasterisation footprint with whole light-space pages.
        centre.x = Math.round(centre.x / centre.z) * centre.z;
        centre.y = Math.round(centre.y / centre.z) * centre.z;
      }

      transform[43] = Number(
        WORLD ? centre.z !== grid.value.z : !grid.value.equals(centre)
      );
      grid.value.copy(centre).toArray(transform, 40);
    },
    render(scene: Scene, staticCards = false) {
      if (!WORLD) cards.value = Number(staticCards);
      // SAFETY: The combined helper's declarations omit the scene
      // argument in this release. The two individual helpers are typed.
      const state = {} as RendererUtils.RendererAndSceneState;
      RendererUtils.resetRendererState(renderer, state);
      RendererUtils.resetSceneState(scene, state);
      const auto = scene.matrixWorldAutoUpdate;

      try {
        scene.matrixWorldAutoUpdate = false;
        scene.overrideMaterial = material;
        renderer.setRenderObjectFunction(
          SPLIT && !WORLD
            ? (...args) => {
                const source = args[4];

                if (Boolean(source.userData.staticTreeShadow) === staticCards)
                  renderObject(...args);
              }
            : renderObject
        );
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        light.shadow.needsUpdate = false;
      } finally {
        scene.matrixWorldAutoUpdate = auto;
        RendererUtils.restoreSceneState(scene, state);
        RendererUtils.restoreRendererState(renderer, state);
      }
    },
    dispose() {
      node.disposeShadowMaterial();
      target.dispose();
    },
  };
}
