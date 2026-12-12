// Isolate the work after the scene and clouds. Use the dry daytime harbour
// with the normal lens and no overlays or travel effects.
//
// EXTRA=scripts/perf/parts-post.mjs ONLY='^post:|nothing' node scripts/perf/cost.mjs 'shot=harbour&t=2026-11-10T00:00:00Z&cloud=50&rain=0&wind=8,340'
//
// Runs in the page. Retain the last scene and sky textures as inputs.
// Keep submitting the canvas pass even when its draw is skipped, so the
// browser still has a new frame to present.
export function prepare() {
  const C = globalThis.__cost;
  const r = C.renderer;

  for (const pass of [C.scenePass, C.clouds, C.history, C.soft]) {
    if (pass) pass.updateBefore = () => {};
  }

  if (C.sea?.simulation) C.sea.simulation.update = () => {};

  if (C.ao) C.ao.on = false;

  if (C.sunMap) C.sunMap.update = () => {};

  if (C.volume) C.volume.update = () => true;

  const render = r.render;
  const draw = r.backend.draw;
  const { width, height } = r.domElement;

  r.render = function (object, ...args) {
    const target = this.getRenderTarget();

    if (C.skipPost === "canvas" && object.name !== "Render Pipeline") return;

    if (object.isQuadMesh && target) {
      // Each RTT renders its input inside its own render call. Holding
      // the blur also holds the input, and holding bokeh holds all three.
      if (object.name === `${C.skipPost} [ RTT ]`) return;

      if (
        C.skipPost === "depth" &&
        target.width === width &&
        target.height === height
      )
        return;
    }

    return render.call(this, object, ...args);
  };

  // Skipping renderer.render for this quad would also skip its nested passes.
  r.backend.draw = function (renderObject, ...args) {
    if (
      (C.skipPost === "final" || C.skipPost === "canvas") &&
      renderObject.object.name === "Render Pipeline"
    )
      return;

    return draw.call(this, renderObject, ...args);
  };

  return `Scene and sky held at ${width} × ${height}`;
}

const skip = (part) =>
  `C.skipPost = "${part}"; return () => { delete C.skipPost; };`;

export default {
  "post: lens": skip("Lens bokeh"),
  "post: input": skip("Lens input"),
  "post: input + blur": skip("Lens blur"),
  "post: final": skip("final"),
  "post: depth": skip("depth"),
  "post: canvas only": skip("canvas"),
};
