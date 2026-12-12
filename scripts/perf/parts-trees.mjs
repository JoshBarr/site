// The trees' parts for the cost table, each switched off by itself:
//
//   EXTRA=scripts/perf/parts-trees.mjs ONLY="^t:|^trees$|nothing" \
//     node scripts/perf/cost.mjs "<view query>"
//
// The models close by (trees/nearSpecies.ts) and the impostors past them
// (the tiles' shared mesh, and its twin in the near shadow map).

const hide = (pick) =>
  `const list = []; C.scene.traverse((o) => { if (${pick}) list.push(o); }); if (!list.length) return null; const was = list.map((o) => [o, o.visible]); for (const [o] of was) Object.defineProperty(o, "visible", { get: () => false, set: () => {}, configurable: true }); return () => { for (const [o, v] of was) { delete o.visible; o.visible = v; } };`;

export default {
  "t: stems": omit(true),
  "t: leaves": omit(false),
  "t: near models": hide(`o.name === "near trees"`),
  "t: impostors": hide(
    `o.isMesh && o.geometry?.attributes?.corner && o.geometry?.attributes?.tree`
  ),
};

// The leafy models store stems first. Keep the complementary range in
// both the camera and the shadow draw, restoring each mesh between spells.
function omit(stems) {
  return `
    const saved = [];
    C.scene.getObjectByName("near trees")?.traverse(({geometry: g}) => {
      if (!g?.attributes.skin) return;
      const split = g.index.array.findIndex(i => g.attributes.skin.getZ(i) < 6);
      if (split <= 0) return;
      saved.push([g, g.drawRange.start, g.drawRange.count]);
      ${stems ? "g.setDrawRange(split, g.index.count - split)" : "g.setDrawRange(0, split)"};
    });
    if (!saved.length) return null;
    return () => saved.forEach(([g, start, count]) => g.setDrawRange(start, count));
  `;
}
