// The full-screen work for meter.mjs: each pass after the scene's left out
// (what it last drew stays in its texture), and the scene's pass emptied.
const skipDraw = (rule) => `
  const r = C.renderer, b = r.backend, own = Object.hasOwn(b, "draw"), was = b.draw;
  b.draw = function (o, ...rest) {
    if (${rule}) return;
    return was.call(this, o, ...rest);
  };
  return () => { if (own) b.draw = was; else delete b.draw; };
`;

const skipPass = (rule) => `
  const r = C.renderer, own = Object.hasOwn(r, "render"), was = r.render;
  r.render = function (object, ...rest) {
    const target = this.getRenderTarget();
    if (object.isQuadMesh && target && (${rule})) return;
    return was.call(this, object, ...rest);
  };
  return () => { if (own) r.render = was; else delete r.render; };
`;

const empty = `
  const found = C.scene.children.filter((o) => !o.isLight).map((o) => [o, o.visible]);
  for (const [o] of found) Object.defineProperty(o, "visible", { configurable: true, get: () => false, set() {} });
  return () => { for (const [o, v] of found) { delete o.visible; o.visible = v; } };
`;

const held = `
  const s = C.scenePass, own = Object.hasOwn(s, "updateBefore"), was = s.updateBefore;
  s.updateBefore = () => true;
  return () => { if (own) s.updateBefore = was; else delete s.updateBefore; };
`;

export default {
  "(nothing)": "return () => {};",
  "scene pass held": held,
  "scene pass empty": empty,
  "final draw": skipDraw('o.object.name === "Render Pipeline"'),
  "lens, all three": skipPass('object.name === "Lens bokeh [ RTT ]"'),
  "lens input": skipPass('object.name === "Lens input [ RTT ]"'),
  "depth draw": skipPass(
    "target.width === C.scenePass.renderTarget.width && target.height === C.scenePass.renderTarget.height"
  ),
  "building AO":
    "const a = C.ao; if (!a?.on) return null; a.on = false; return () => { a.on = true; };",
  bloom:
    "const g = C.glow; if (!g) return null; const own = Object.hasOwn(g, 'updateBefore'), was = g.updateBefore; g.updateBefore = () => true; return () => { if (own) g.updateBefore = was; else delete g.updateBefore; };",
};
