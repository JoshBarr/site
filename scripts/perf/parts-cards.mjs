// Compare the two tiers against quads, keeping the same shader and page.
// Use a stationary camera so the settled draw list stays put.
// PORT=3000 CYCLES=2 PHASE=1800 EXTRA=scripts/perf/parts-cards.mjs ONLY='cards|nothing' \
//   node scripts/perf/cost.mjs 'cam=1764300,5443800,420,1764600,5444200,305&t=2026-11-10T00:00:00Z&cloud=0&rain=0&vis=30000&wind=8,340&freeze&treecards=both'
//
// Belmont, Chrome WebGPU, 13 December 2026. Switching back to quads saved
// 0.50 ± 0.09 ms for hexagons, 0.78 ± 0.07 for triangles and 1.30 ± 0.12
// for both together. Control −0.09 ms. The triangle's clip stays in all
// three comparisons. The default quad shader omits it.
export function prepare() {
  const C = globalThis.__cost;
  C.scene.traverse(({ geometry }) => {
    if (
      geometry?.attributes.corner &&
      geometry.indirect &&
      geometry.index.count === 21
    ) {
      C.cards = geometry;
    }
  });

  if (
    !C.cards ||
    new URLSearchParams(location.search).get("treecards") !== "both"
  ) {
    throw new Error("Use ?treecards=both with pooled WebGPU trees");
  }

  return "Hexagons and triangles";
}

function replaceWithQuads(counts) {
  return `
    const {indirect, indirectOffset} = C.cards;
    const data = indirect.array;
    const saved = data.slice();
    for (const offset of indirectOffset) {
      const at = offset / 4;
      if (${JSON.stringify(counts)}.includes(data[at])) {
        data[at] = 6;
        data[at+2] = 0;
      }
    }
    indirect.needsUpdate = true;
    return () => {
      data.set(saved);
      indirect.needsUpdate = true;
    };
  `;
}

export default {
  "cards without hexagons": replaceWithQuads([12]),
  "cards without triangles": replaceWithQuads([3]),
  "cards all quads": replaceWithQuads([12, 3]),
};
