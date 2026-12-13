// Baseline is the ordinary quad shader. A positive delta saves GPU time.
// PORT=3000 CYCLES=3 PHASE=1800 EXTRA=scripts/perf/parts-fits.mjs ONLY='fit:|nothing' \
//   node scripts/perf/cost.mjs 'cam=1764300,5443800,420,1764600,5444200,305&t=2026-11-10T00:00:00Z&cloud=0&rain=0&vis=30000&wind=8,340&freeze'
//
// Chrome WebGPU, 13 December 2026. The Belmont deltas for rect, trapezoid
// and fitted were +0.10, −0.15 and −0.02 ms, within noise (control −0.07).
// Median isolated draw times at 2130 × 1032, including the empty pass,
// were 1.75, 1.75, 1.79 and 1.74 ms for original, rect, trapezoid and fitted.
// All four were 0.94 ms at Mt Victoria. Keep the original as the default.
//
// To inspect a fit directly, add ?treecards=rect, trapezoid or fitted.
// Regenerate the table with npx jiti scripts/trees/fitCards.ts.
export async function prepare() {
  const C = globalThis.__cost;
  C.scene.traverse((mesh) => {
    if (
      mesh.geometry?.attributes.corner &&
      mesh.geometry.indirect &&
      !mesh.castShadow
    )
      C.cardMesh = mesh;
  });

  if (
    !C.cardMesh ||
    !C.fitCard ||
    new URLSearchParams(location.search).has("treecards")
  )
    throw new Error("Use pooled trees without a treecards override");
  const original = C.cardMesh.material;
  C.fits = {};

  for (const fit of ["rect", "trapezoid", "fitted"]) {
    C.fits[fit] = C.fitCard(fit);
    C.cardMesh.material = C.fits[fit];

    for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame);
  }

  C.cardMesh.material = original;

  return "Original quads";
}

function useFit(fit) {
  return `const original=C.cardMesh.material;
    C.cardMesh.material=C.fits["${fit}"];
    return () => { C.cardMesh.material=original; };`;
}

export default {
  "fit: rectangle": useFit("rect"),
  "fit: trapezoid": useFit("trapezoid"),
  "fit: asymmetric": useFit("fitted"),
};
