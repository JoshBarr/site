// Measure the main groups together, since individual switch timings overlap.
// The scene and sky textures stay available to the lens and final composite.
// Use parts-post.mjs separately to split up the work left with both held.
//
//   ORBIT=15 SWING=7.5 PHASE=2000 CYCLES=2 EXTRA=scripts/perf/parts-frame.mjs \
//     ONLY='^group:|nothing' node scripts/perf/cost.mjs \
//     'shot=harbour&t=2026-11-10T00:00:00Z&cloud=50&rain=0&wind=8,340'

// cost.mjs runs each switch in the page with C = globalThis.__cost.
const scene = ["scenePass", "waves", "ao"];
const sky = ["clouds", "history", "soft", "volume", "sunMap"];

const hold = (parts) => `
  const restore = [];
  for (const name of ${JSON.stringify(parts)}) {
    const pass = name === "waves" ? C.sea?.simulation : C[name];
    if (!pass) continue;

    if (name === "ao") {
      const on = pass.on;
      pass.on = false;
      restore.push(() => { pass.on = on; });
      continue;
    }

    const key = ["waves", "volume", "sunMap"].includes(name) ? "update" : "updateBefore";
    const original = pass[key];
    if (typeof original !== "function") throw Error("Missing " + name + "." + key);
    const own = Object.hasOwn(pass, key);
    pass[key] = () => true;
    restore.push(() => {
      if (own) pass[key] = original;
      else delete pass[key];
    });
  }
  return () => restore.forEach(undo => undo());
`;

export default {
  "group: scene": hold(scene),
  "group: sky": hold(sky),
  "group: both": hold([...scene, ...sky]),
};
